'use client';

import {useEffect, useRef, useState} from 'react';
import {validateCaptionTrack, type CaptionCue, type NarratedScene, type NarrationStatus} from '../lib/narration';
import type {StoryboardRevision} from '../lib/storyboard';
import type {ExportReview} from '../lib/video-export';
import {Button} from './ui';
import {AnimatedPreview} from './animated-preview';
import {ScenePicker} from './scene-picker';

export function NarrationReview({projectId, version, visible, canGenerate, olderNarration, onReview, onCaptionChange}: {
  projectId: string;
  version: StoryboardRevision;
  visible: boolean;
  canGenerate: boolean;
  olderNarration: boolean;
  onReview: (review: ExportReview) => void;
  onCaptionChange: () => void;
}) {
  const [job, setJob] = useState<NarrationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [pollError, setPollError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [seekRequest, setSeekRequest] = useState<{sceneId: string} | null>(null);
  const requestKey = useRef<string | null>(null);
  const inFlight = useRef(false);
  const url = `/api/projects/${projectId}/narration`;
  const pending = job?.state === 'queued' || job?.state === 'running';
  const jobId = pending ? job.id : undefined;
  const selectedSceneId = job?.scenes.some(scene => scene.id === activeSceneId) ? activeSceneId : job?.scenes[0]?.id;
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const res = await fetch(`${url}?version=${version.id}`, {cache: 'no-store', signal: controller.signal});
        if (!res.ok) throw new Error();
        const next: NarrationStatus | null = (await res.json()).data;
        if (controller.signal.aborted) return;
        setJob(current => {
          if (!next || !current || next.id !== current.id) return next;
          return {...next, scenes: next.scenes.map(scene =>
            current.scenes.find(existing => existing.id === scene.id && existing.captionVersion > scene.captionVersion) ?? scene)};
        });
        setPollError('');
        if (next?.state === 'queued' || next?.state === 'running') timer = setTimeout(read, 3000);
      } catch {
        if (controller.signal.aborted) return;
        setPollError('Could not load narration status. Retrying…');
        timer = setTimeout(read, 5000);
      } finally {if (!controller.signal.aborted) setLoading(false);}
    }
    void read();
    return () => {controller.abort(); clearTimeout(timer);};
  }, [jobId, url, version.id, refresh]);

  async function generate() {
    if (inFlight.current || !canGenerate) return;
    inFlight.current = true;
    setSubmitting(true);
    setActionError('');
    requestKey.current ??= crypto.randomUUID();
    try {
      const res = await fetch(url, {method: 'POST', headers: {
        'Content-Type': 'application/json', 'Idempotency-Key': requestKey.current,
      }, body: JSON.stringify({versionId: version.id})});
      const data = await res.json();
      if (res.status < 500) requestKey.current = null;
      if (!res.ok) throw new Error(data.error?.message || 'Could not start narration.');
      setJob(data.data);
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : 'Could not start narration.');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return <section className="narration-review" aria-labelledby="narration-title">
    <div className="section-heading">
      <h4 id="narration-title">Narration and captions</h4>
      {(!job || job.state === 'queued' || (job.state === 'failed' && job.retryable)) &&
        <Button onClick={() => void generate()} disabled={!canGenerate || loading || submitting || Boolean(pollError)}>
          {submitting ? 'Starting…' : job?.state === 'queued' ? 'Resume queued narration'
            : job?.state === 'failed' ? 'Retry narration' : 'Generate narration'}
        </Button>}
    </div>
    {!job && !loading && <p className="helper">Generate scene audio and synced captions for this approved version. Animarth checks your included ElevenLabs credits before synthesis.</p>}
    {loading && <p role="status">Loading narration…</p>}
    {actionError && <p role="alert">{actionError}</p>}
    {pollError && <p role="status">{pollError}</p>}
    {pending && <p role="status">{job.state === 'queued' ? 'Queued' : 'Generating narration'} · {job.scenes.length} of {job.totalScenes} scenes ready</p>}
    {job?.state === 'failed' && <p role="alert">{job.message}</p>}
    {job?.state === 'ready' && job.scenes.length !== job.totalScenes &&
      <p role="alert">Some scene audio is unavailable. Reload the project to check the stored narration.</p>}
    {olderNarration && !loading && job?.state !== 'ready' && <p role="status">The previous preview is outdated. Generate narration for this version to refresh it.</p>}
    {job?.state === 'ready' && job.scenes.length === job.totalScenes &&
      <AnimatedPreview key={job.id} version={version} job={job} baseUrl={url} visible={visible} stale={!canGenerate}
        seekRequest={seekRequest} onReview={onReview} onVisualChange={onCaptionChange}/>}
    {job && selectedSceneId && <>
      <p className="helper">Voice · {job.voice}</p>
      <ScenePicker id="narration-scenes" scenes={job.scenes.map(scene => ({
        id: scene.id, title: version.content.scenes.find(item => item.id === scene.id)?.title ?? 'Scene narration',
      }))} selected={selectedSceneId} onSelect={id => {setActiveSceneId(id); setSeekRequest({sceneId: id});}}/>
      <div id="narration-scenes-panel" role="tabpanel" aria-labelledby={`narration-scenes-tab-${selectedSceneId}`}>
        {job.scenes.map(scene => <div key={scene.id} className="project-stage" hidden={scene.id !== selectedSceneId}>
          <SceneAudio scene={scene} visible={visible && scene.id === selectedSceneId}
            title={version.content.scenes.find(item => item.id === scene.id)?.title ?? 'Scene narration'}
            src={`${url}/audio?version=${version.id}&job=${job.id}&scene=${scene.id}`}
            captionUrl={`${url}/captions`} versionId={version.id} jobId={job.id} disabled={!canGenerate}
            onReload={() => setRefresh(value => value + 1)}
            onSave={update => {
              onCaptionChange();
              setJob(current => current?.id === job.id ? {...current, scenes: current.scenes.map(entry =>
                entry.id === scene.id ? {...entry, ...update} : entry)} : current);
            }}/>
        </div>)}
      </div>
    </>}
  </section>;
}

type CaptionUpdate = {captions: CaptionCue[]; captionVersion: number};
function SceneAudio({scene, title, src, captionUrl, versionId, jobId, visible, disabled, onSave, onReload}: {
  scene: NarratedScene; title: string; src: string; captionUrl: string; versionId: string; jobId: string; visible: boolean; disabled: boolean;
  onSave: (update: CaptionUpdate) => void; onReload: () => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [time, setTime] = useState(0);
  const [error, setError] = useState(false);
  const current = scene.captions.find(cue => time >= cue.start && time < cue.end);
  useEffect(() => {if (!visible) audio.current?.pause();}, [visible]);
  return <section className="scene-audio">
    <h4>{title}</h4>
    <audio ref={audio} controls preload="none" src={src} aria-label={`Narration for ${title}`}
      onLoadedMetadata={() => setError(false)} onError={() => setError(true)}
      onTimeUpdate={event => setTime(event.currentTarget.currentTime)} onSeeked={event => setTime(event.currentTarget.currentTime)} />
    {error && <p role="alert">Could not load this audio. <Button variant="ghost" onClick={() => audio.current?.load()}>Reload audio</Button></p>}
    <p className="caption-preview" dir="auto">{current?.text || (scene.captions.length ? 'Captions appear during playback' : 'Caption timing could not be matched to this audio.')}</p>
    {scene.captions.length > 0 && <details>
      <summary>Caption timings</summary>
      <ol className="caption-times">{scene.captions.map(cue => <li key={cue.start}>
        <Button variant="ghost" onClick={() => {if (audio.current) audio.current.currentTime = cue.start;}}>
          {cue.start.toFixed(2)}s
        </Button><span dir="auto">{cue.text}</span>
      </li>)}</ol>
    </details>}
    {scene.captions.length > 0 && <CaptionEditor scene={scene} captionUrl={captionUrl} versionId={versionId}
      jobId={jobId} disabled={disabled} onSave={onSave} onReload={onReload}/>}
  </section>;
}

type CaptionDraft = {text: string; start: string; end: string};
function CaptionEditor({scene, captionUrl, versionId, jobId, disabled, onSave, onReload}: {
  scene: NarratedScene; captionUrl: string; versionId: string; jobId: string; disabled: boolean;
  onSave: (update: CaptionUpdate) => void; onReload: () => void;
}) {
  const [draft, setDraft] = useState<CaptionDraft[] | null>(null);
  const [baseline, setBaseline] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const pending = useRef<{body: string; key: string} | null>(null);
  const inFlight = useRef(false);
  const changedElsewhere = draft !== null && baseline !== scene.captionVersion;
  function begin() {
    setError('');
    setSaved(false);
    setBaseline(scene.captionVersion);
    setDraft(scene.captions.map(cue => ({text: cue.text, start: String(cue.start), end: String(cue.end)})));
  }
  function update(index: number, field: keyof CaptionDraft, value: string) {
    setDraft(current => current?.map((cue, i) => i === index ? {...cue, [field]: value} : cue) ?? null);
  }
  async function save() {
    if (!draft || disabled || changedElsewhere || inFlight.current) return;
    setError('');
    let cues;
    try {cues = validateCaptionTrack(draft.map(cue => ({
      text: cue.text, start: cue.start.trim() ? Number(cue.start) : NaN, end: cue.end.trim() ? Number(cue.end) : NaN,
    })), scene.spokenSeconds);}
    catch (reason) {setError((reason as Error).message); return;}
    inFlight.current = true;
    setBusy(true);
    const body = JSON.stringify({versionId, jobId, sceneId: scene.id, expectedVersion: baseline, cues});
    if (pending.current?.body !== body) pending.current = {body, key: crypto.randomUUID()};
    try {
      const res = await fetch(captionUrl, {method: 'POST', headers: {
        'Content-Type': 'application/json', 'Idempotency-Key': pending.current.key,
      }, body});
      const data = await res.json();
      if (res.status < 500) pending.current = null;
      if (!res.ok) throw new Error(data.error?.message || 'Could not save captions.');
      onSave(data.data);
      setDraft(null);
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save captions.');
    } finally {inFlight.current = false; setBusy(false);}
  }
  if (!draft) return <div className="caption-actions">
    <Button variant="ghost" disabled={disabled} onClick={begin}>Edit captions</Button>
    {saved && <span role="status">Captions saved</span>}
  </div>;
  return <div className="caption-editor">
    <p className="helper">Changes update the preview after saving. Times are in seconds within this scene.</p>
    {(error || changedElsewhere) && <p role="alert">{error || 'A newer caption edit is available.'}
      <Button variant="ghost" disabled={busy} onClick={() => {
        if (window.confirm('Discard these changes and reload saved captions?')) {setDraft(null); onReload();}
      }}>Reload captions</Button></p>}
    <fieldset className="brief-fields" disabled={busy || disabled || changedElsewhere}>
      {draft.map((cue, index) => <div className="caption-fields" key={index}>
        <label>Caption {index + 1}<input value={cue.text} maxLength={100} onChange={e => update(index, 'text', e.target.value)}/></label>
        <label>Start<input type="number" min={0} step="any" value={cue.start} onChange={e => update(index, 'start', e.target.value)}/></label>
        <label>End<input type="number" min={0} step="any" value={cue.end} onChange={e => update(index, 'end', e.target.value)}/></label>
      </div>)}
      <div className="caption-actions">
        <Button onClick={() => void save()} disabled={busy}>{busy ? 'Saving…' : 'Save captions'}</Button>
      </div>
    </fieldset>
    <Button variant="ghost" disabled={busy} onClick={() => setDraft(null)}>Cancel changes</Button>
  </div>;
}
