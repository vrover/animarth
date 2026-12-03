'use client';

import {useEffect, useRef, useState, type ReactNode} from 'react';
import type {ProjectView} from '../lib/projects';
import {layouts, type EditableScene, type EditableStoryboard, type PlanStatus, type Scene, type SceneTarget, type StoryboardRevision} from '../lib/storyboard';
import {Badge, Button} from './ui';
import {NarrationReview} from './narration-review';
import {ExportPanel} from './export-panel';
import type {ExportReview} from '../lib/video-export';
import type {ProjectStage} from './project-stage-nav';
import {ScenePicker} from './scene-picker';
import {SceneVisualEditor, VisualPlanSummary} from './scene-visual-editor';

const layoutNames = {hero: 'Hero', steps: 'Steps', diagram: 'Diagram'};
type Action = Record<string, unknown>;

export function ScenePreview({scene}: {scene: Scene}) {
  return <>
    <p className="helper">Layout · {layoutNames[scene.layout]}</p>
    <h4>{scene.title}</h4>
    <p>{scene.narration}</p>
    <p><strong>Visual direction</strong><br/>{scene.visualDescription}</p>
    {scene.shots?.length ? <ol>{scene.shots.map((shot,i)=><li key={i}>Shot {i+1} · {shot.effect} · {shot.cue || 'Scene opening'}</li>)}</ol> : scene.visualPlan && <VisualPlanSummary plan={scene.visualPlan}/>}
    {scene.labels.length > 0 && <p className="helper">On screen · {scene.labels.join(' · ')}</p>}
    {scene.sourceNumbers.length > 0 && <p className="helper">Source notes · {scene.sourceNumbers.join(', ')}</p>}
  </>;
}

export function StoryboardEditor({project, stage, canEdit, generated, heading, original, onDirtyChange, onPreviewAvailability, onStageChange}: {
  project: ProjectView;
  stage: ProjectStage;
  canEdit: boolean;
  generated: PlanStatus | null;
  heading: ReactNode;
  original: ReactNode;
  onDirtyChange: (dirty: boolean) => void;
  onPreviewAvailability: (available: boolean) => void;
  onStageChange: (stage: ProjectStage) => void;
}) {
  const [saved, setSaved] = useState<StoryboardRevision | null>(null);
  const [exportReview, setExportReview] = useState<ExportReview | null>(null);
  const [olderNarration, setOlderNarration] = useState(false);
  const [draft, setDraft] = useState<EditableStoryboard | null>(null);
  const [proposal, setProposal] = useState<PlanStatus | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [direction, setDirection] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [proposalError, setProposalError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const request = useRef<{path: string; json: string; key: string} | null>(null);
  const active = useRef(false);
  const projectUrl = `/api/projects/${project.id}`;
  const editorUrl = `${projectUrl}/storyboard`;
  const planUrl = `${projectUrl}/plan`;
  const dirty = Boolean(saved && draft && JSON.stringify(saved.content) !== JSON.stringify(draft));
  const pending = proposal?.state === 'queued' || proposal?.state === 'running';
  const proposalIsCurrent = Boolean(proposal?.sceneTarget && proposal.sceneTarget.versionId === saved?.id);
  const approved = saved?.briefRevisionId === project.currentRevisionId && saved.approved;

  useEffect(() => {
    onPreviewAvailability(approved);
    return () => onPreviewAvailability(false);
  }, [approved, onPreviewAvailability]);

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {event.preventDefault();};
    const guard = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a');
      if (link && link.origin === location.origin && link.pathname !== location.pathname &&
          !window.confirm('Leave this page with unsaved storyboard edits?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('click', guard, true);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      document.removeEventListener('click', guard, true);
    };
  }, [dirty]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetch(editorUrl, {cache: 'no-store', signal: controller.signal})
      .then(async result => {
        if (!result.ok) throw new Error();
        const payload = await result.json();
        const value: StoryboardRevision | null = payload.data;
        if (controller.signal.aborted) return;
        if (value && value.briefRevisionId !== project.currentRevisionId) throw new Error();
        setSaved(value);
        setOlderNarration(payload.meta?.olderNarration === true);
        setDraft(value?.content ?? null);
        setSelected(null);
        setError('');
      })
      .catch(() => {if (!controller.signal.aborted) setError('Could not load the saved storyboard. Reload the storyboard to try again.');})
      .finally(() => {if (!controller.signal.aborted) setLoading(false);});
    return () => controller.abort();
  }, [editorUrl, project.currentRevisionId, reloadCount]);

  const proposalId = pending ? proposal.id : undefined;
  useEffect(() => {
    if (!saved) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const result = await fetch(`${planUrl}?scene=1${proposalId ? `&job=${proposalId}` : ''}`, {
          cache: 'no-store', signal: controller.signal,
        });
        if (!result.ok) throw new Error();
        const task: PlanStatus | null = (await result.json()).data;
        if (controller.signal.aborted) return;
        setProposal(task);
        setProposalError('');
        if (task?.state === 'queued' || task?.state === 'running') timer = setTimeout(poll, 3000);
      } catch {
        if (controller.signal.aborted) return;
        setProposalError('Could not refresh the scene proposal. Retrying…');
        timer = setTimeout(poll, 5000);
      }
    }
    void poll();
    return () => {controller.abort(); clearTimeout(timer);};
  }, [planUrl, proposalId, saved?.id]); // A saved revision can make a proposal stale.

  async function send<T>(path: string, payload: Action, onSuccess: (value: T, meta?: {olderNarration?: boolean}) => void) {
    if (active.current || !canEdit) return;
    active.current = true;
    setBusy(true);
    setError('');
    const json = JSON.stringify(payload);
    if (request.current?.path !== path || request.current.json !== json) {
      request.current = {path, json, key: crypto.randomUUID()};
    }
    try {
      const result = await fetch(path, {method: 'POST', headers: {
        'Content-Type': 'application/json', 'Idempotency-Key': request.current.key,
      }, body: json});
      const response = await result.json();
      if (result.status < 500) request.current = null;
      if (!result.ok) throw new Error(response.error?.message || 'The storyboard action failed.');
      onSuccess(response.data as T, response.meta);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'The storyboard action failed.');
    } finally {
      active.current = false;
      setBusy(false);
    }
  }
  function persist(action: Action) {
    return send<StoryboardRevision>(editorUrl, {briefRevisionId: project.currentRevisionId, action}, (value, meta) => {
      setSaved(value);
      setOlderNarration(meta?.olderNarration === true);
      setDraft(value.content);
    });
  }
  function regenerate(target: SceneTarget) {
    return send<PlanStatus>(planUrl, {expectedRevisionId: project.currentRevisionId, scene: target}, value => {
      setProposal(value);
      setSelected(null);
    });
  }
  function updateScene(id: string, change: Partial<EditableScene>) {
    setDraft(previous => previous && {...previous, scenes: previous.scenes.map(scene => scene.id === id ? {...scene, ...change} : scene)});
  }
  function move(index: number, offset: number) {
    if (!draft) return;
    const target = index + offset;
    if (target < 0 || target >= draft.scenes.length) return;
    const scenes = [...draft.scenes];
    [scenes[index], scenes[target]] = [scenes[target], scenes[index]];
    setDraft({...draft, scenes});
  }

  const working = saved?.briefRevisionId === project.currentRevisionId && draft;
  const current = generated?.state === 'succeeded' && generated.revisionId === project.currentRevisionId;
  const proposedScene = proposal?.sceneTarget && saved?.content.scenes.find(scene => scene.id === proposal.sceneTarget?.sceneId);

  const sceneIndex = working ? Math.max(0, working.scenes.findIndex(scene => scene.id === activeSceneId)) : 0;
  const scene = working ? working.scenes[sceneIndex] : null;

  return <>
  <section id="stage-storyboard" className="project-stage panel storyboard-panel" hidden={stage !== 'storyboard'} aria-labelledby="storyboard-title">
    {heading}
    {loading && <p role="status">Loading saved storyboard…</p>}
    {error && <div className="draft-error" role="alert">
      <p>{error}</p>
      <Button variant="secondary" disabled={busy} onClick={() => {
        if (!dirty || window.confirm('Discard unsaved storyboard edits and load the latest saved version?')) setReloadCount(n => n + 1);
      }}>Reload saved storyboard</Button>
    </div>}
    {!loading && (!saved || !working) && current && <Button disabled={busy || !canEdit}
      onClick={() => void persist({kind: 'open', jobId: generated.id})}>Open storyboard editor</Button>}
    {saved && working && <>
      <div className="storyboard-toolbar">
        <Badge>Version {saved.number}</Badge>
        <span role="status">{dirty ? 'Unsaved changes' : saved.approved ? 'Approved for narration' : 'Saved · awaiting approval'}</span>
        <Button disabled={busy || !dirty || !canEdit} onClick={() => void persist({kind: 'save', versionId: saved.id, content: {
          ...working, scenes: working.scenes.map(scene => ({...scene, labels: scene.labels.map(label => label.trim()).filter(Boolean)})),
        }})}>Save storyboard</Button>
        <Button variant="secondary" disabled={busy || dirty || saved.approved || !canEdit}
          onClick={() => void persist({kind: 'approve', versionId: saved.id, hash: saved.hash})}>Approve saved version</Button>
        {saved.approved && <Button variant="ghost" onClick={() => onStageChange('preview')}>Go to preview</Button>}
      </div>
      {dirty && <p className="helper">Save your edits before regenerating or approving. Approval applies to the saved version.</p>}
      {!canEdit && <p className="helper">Save the current brief before updating its storyboard.</p>}
      <fieldset className="brief-fields storyboard-fields" disabled={busy || !canEdit}>
        <label>Hook<textarea rows={2} maxLength={180} value={working.hook} onChange={e => setDraft({...working, hook: e.target.value})}/></label>
      </fieldset>
      {scene && <>
        <ScenePicker id="storyboard-scenes" scenes={working.scenes} selected={scene.id} onSelect={setActiveSceneId}/>
        <div id="storyboard-scenes-panel" className="active-scene" role="tabpanel" aria-labelledby={`storyboard-scenes-tab-${scene.id}`}>
          <fieldset key={scene.id} className="brief-fields storyboard-fields" disabled={busy || !canEdit}>
            <div className="storyboard-toolbar">
              <h3 dir="auto">{scene.title || `Scene ${sceneIndex + 1}`}</h3>
              <Button variant="ghost" disabled={sceneIndex === 0} onClick={() => {setActiveSceneId(scene.id); move(sceneIndex, -1);}}>Move earlier</Button>
              <Button variant="ghost" disabled={sceneIndex === working.scenes.length - 1}
                onClick={() => {setActiveSceneId(scene.id); move(sceneIndex, 1);}}>Move later</Button>
            </div>
            <SceneFields projectId={project.id} scene={scene} sources={project.content.sources} onUpdate={change => updateScene(scene.id, change)}/>
            <Button variant="secondary" disabled={dirty || pending} onClick={() => {
              setSelected(scene.id); setDirection('');
            }}>Regenerate this scene</Button>
            {selected === scene.id && <div className="scene-direction">
              <label>What should change? <span className="helper">(optional)</span>
                <textarea rows={2} maxLength={300} value={direction} onChange={e => setDirection(e.target.value)} />
              </label>
              <Button disabled={dirty || pending} onClick={() => void regenerate({versionId: saved.id, sceneId: scene.id, direction})}>Generate alternative</Button>
              <Button variant="ghost" onClick={() => setSelected(null)}>Cancel</Button>
            </div>}
          </fieldset>
        </div>
      </>}
      {proposalError && <p role="status">{proposalError}</p>}
      {pending && <p role="status">{proposal.state === 'queued' ? 'Scene regeneration queued.' : 'Gemini is regenerating the selected scene.'}
        {proposal.state === 'queued' && proposalIsCurrent && proposal.sceneTarget && <Button variant="ghost" disabled={busy || dirty || !canEdit}
          onClick={() => void regenerate(proposal.sceneTarget!)}>Resume queued request</Button>}</p>}
      {proposalIsCurrent && proposal?.state === 'failed' && <p role="alert">{proposal.message ?? 'Scene regeneration failed.'}</p>}
      {proposal?.proposal && proposal.id !== saved.appliedProposalId && <section className="proposal-review" aria-label="Scene proposal">
        <h3>Scene alternative</h3>
        {proposalIsCurrent && proposedScene ? <div className="proposal-comparison">
          <div><strong>Saved scene</strong><ScenePreview scene={proposedScene}/></div>
          <div><strong>Proposed scene</strong><ScenePreview scene={proposal.proposal}/></div>
        </div> : <p>This alternative belongs to an older version. Generate a new alternative to use it in the current version.</p>}
        {proposalIsCurrent && <Button disabled={dirty || busy || !canEdit} onClick={() => void persist({
          kind: 'apply', versionId: saved.id, jobId: proposal.id,
        })}>Apply alternative</Button>}
      </section>}
    </>}
    {original}
  </section>
    <section id="stage-preview" className="project-stage panel storyboard-panel project-preview" hidden={stage !== 'preview'} aria-labelledby="project-preview-title">
      <h2 id="project-preview-title">Preview</h2>
      {loading && <p role="status">Checking preview availability…</p>}
      {saved?.approved && working ? <NarrationReview key={saved.id} projectId={project.id} version={saved}
        visible={stage === 'preview'} canGenerate={!dirty && !busy && canEdit} olderNarration={olderNarration}
        onReview={review => {setExportReview(review); onStageChange('export');}}
        onCaptionChange={() => setExportReview(null)}/>
        : !loading && <><p>{error ? 'Reload the saved storyboard to check preview availability.'
          : olderNarration ? 'The previous preview is outdated. Approve the current storyboard to prepare a new one.'
          : saved ? 'Approve the saved storyboard, then generate narration to unlock playback.'
          : 'Generate a storyboard, open the editor, and approve a saved version to start preparing the preview.'}</p>
          <Button variant="secondary" onClick={() => onStageChange('storyboard')}>Go to storyboard</Button></>}
    </section>
    <ExportPanel projectId={project.id} visible={stage === 'export'} canPreview={approved} onPreview={() => onStageChange('preview')}
      review={approved && !dirty && canEdit && saved.id === exportReview?.versionId ? exportReview : null}/>
  </>;
}

function SceneFields({projectId,scene, sources, onUpdate}: {
  projectId:string;
  scene: EditableScene; sources: ProjectView['content']['sources']; onUpdate: (change: Partial<EditableScene>) => void;
}) {
  return <div className="scene-inputs">
    <label>Scene title<input value={scene.title} maxLength={60} onChange={e => onUpdate({title: e.target.value})}/></label>
    <label>Narration<textarea rows={3} value={scene.narration} maxLength={600} onChange={e => onUpdate({narration: e.target.value})}/></label>
    <details>
      <summary>Pronunciation override{scene.spokenOverride ? ' · set' : ''}</summary>
      <label>Spoken wording<textarea rows={3} maxLength={600} value={scene.spokenOverride ?? ''}
        placeholder={scene.narration} onChange={e => onUpdate({spokenOverride: e.target.value || undefined})}/>
        <span className="helper">Paste the full line with the pronunciation written as it should sound. Leaving this blank uses the narration above.</span>
      </label>
      {!scene.spokenOverride && <Button variant="ghost" onClick={() => onUpdate({spokenOverride: scene.narration})}>Copy narration to edit</Button>}
    </details>
    {!scene.shots?.length && <label>Layout<select value={scene.layout} onChange={e => onUpdate({layout: e.target.value as Scene['layout']})}>
      {layouts.map(layout => <option key={layout} value={layout}>{layoutNames[layout]}</option>)}
    </select></label>}
    <label>Visual direction<textarea rows={2} value={scene.visualDescription} maxLength={400}
      onChange={e => onUpdate({visualDescription: e.target.value})}/></label>
    <p className="helper">Regenerating this scene uses the direction above. Preview uses the visual plan below.</p>
    {scene.shots?.length ? <div><strong>Planned shots</strong><ol>{scene.shots.map((s,i)=><li key={i}><img className="shot-thumb" src={'/api/projects/'+projectId+'/visuals?image='+s.assetId} alt={'Shot '+(i+1)}/> {s.effect} · {s.cue || 'Scene opening'}</li>)}</ol><p className="helper">Adjust images and placements in Preview.</p></div> : null}
    {!scene.shots?.length && <SceneVisualEditor plan={scene.visualPlan} onChange={visualPlan => onUpdate({visualPlan})}/>}
    <fieldset className="scene-labels">
      <legend>On-screen labels</legend>
      {Array.from({length: 4}, (_, index) => <input key={index} aria-label={`On-screen label ${index + 1}`}
        maxLength={40} value={scene.labels[index] ?? ''} onChange={e => {
          const labels = Array.from({length: Math.max(scene.labels.length, index + 1)}, (_, i) => scene.labels[i] ?? '');
          labels[index] = e.target.value;
          while (labels.length && !labels.at(-1)) labels.pop();
          onUpdate({labels});
        }}/>)}
    </fieldset>
    {sources.length > 0 && <fieldset className="scene-sources">
      <legend>Source notes</legend>
      {sources.map((source, index) => <label key={source.sourceId}>
        <input type="checkbox" checked={scene.sourceNumbers.includes(index + 1)} onChange={e => onUpdate({
          sourceNumbers: e.target.checked ? [...scene.sourceNumbers, index + 1] : scene.sourceNumbers.filter(n => n !== index + 1),
        })}/>{source.title}
      </label>)}
    </fieldset>}
  </div>;
}
