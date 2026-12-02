'use client';

import {useEffect, useRef, useState} from 'react';
import type {NarratedScene, NarrationStatus} from '../lib/narration';
import type {StoryboardRevision} from '../lib/storyboard';
import {Button} from './ui';

export function NarrationReview({projectId, version, canGenerate}: {
  projectId: string;
  version: StoryboardRevision;
  canGenerate: boolean;
}) {
  const [job, setJob] = useState<NarrationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [pollError, setPollError] = useState('');
  const requestKey = useRef<string | null>(null);
  const inFlight = useRef(false);
  const url = `/api/projects/${projectId}/narration`;
  const pending = job?.state === 'queued' || job?.state === 'running';
  const jobId = pending ? job.id : undefined;
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const res = await fetch(`${url}?version=${version.id}`, {cache: 'no-store', signal: controller.signal});
        if (!res.ok) throw new Error();
        const next: NarrationStatus | null = (await res.json()).data;
        if (controller.signal.aborted) return;
        setJob(next);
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
  }, [jobId, url, version.id]);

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
      <h3 id="narration-title">Narration and captions</h3>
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
    {job && job.scenes.length > 0 && <>
      <p className="helper">Voice · {job.voice}</p>
      {job.scenes.map(scene => <SceneAudio key={scene.id} scene={scene}
        title={version.content.scenes.find(item => item.id === scene.id)?.title ?? 'Scene narration'}
        src={`${url}/audio?version=${version.id}&job=${job.id}&scene=${scene.id}`}/>)}
    </>}
  </section>;
}

function SceneAudio({scene, title, src}: {scene: NarratedScene; title: string; src: string}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [time, setTime] = useState(0);
  const [error, setError] = useState(false);
  const current = scene.captions.find(cue => time >= cue.start && time < cue.end);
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
  </section>;
}
