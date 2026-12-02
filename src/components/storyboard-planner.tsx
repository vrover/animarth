'use client';

import {useEffect, useRef, useState} from 'react';
import type {ProjectView} from '../lib/projects';
import {alternatePlannerModel, type PlanStatus} from '../lib/storyboard';
import {Button} from './ui';

export function StoryboardPlanner({project, canGenerate}: {project: ProjectView; canGenerate: boolean}) {
  const [job, setJob] = useState<PlanStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pollError, setPollError] = useState('');
  const request = useRef<{id: string; revision: string; model?: typeof alternatePlannerModel} | null>(null);
  const inFlight = useRef(false);
  const url = `/api/projects/${project.id}/plan`;
  const pollKey = job?.state === 'queued' || job?.state === 'running' ? job.id : null;

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch(pollKey ? `${url}?job=${pollKey}` : url, {cache: 'no-store', signal: controller.signal});
        if (!res.ok) throw new Error();
        const data: PlanStatus | null = (await res.json()).data;
        if (stop) return;
        setJob(data);
        setPollError('');
        if (data?.state === 'queued' || data?.state === 'running') timer = setTimeout(load, 3000);
      } catch {
        if (stop) return;
        setPollError('Could not refresh storyboard progress. Retrying…');
        timer = setTimeout(load, 5000);
      } finally {if (!stop) setLoading(false);}
    }
    void load();
    return () => {stop = true; controller.abort(); clearTimeout(timer);};
  }, [pollKey, url]);

  async function start(model?: typeof alternatePlannerModel) {
    if (inFlight.current || !canGenerate) return;
    inFlight.current = true;
    setSubmitting(true);
    setError('');
    const revision = project.currentRevisionId;
    if (request.current?.revision !== revision || request.current.model !== model) {
      request.current = {revision, model, id: crypto.randomUUID()};
    }
    try {
      const res = await fetch(url, {
        method: 'POST', headers: {'Content-Type': 'application/json', 'Idempotency-Key': request.current.id},
        body: JSON.stringify({expectedRevisionId: revision, model}),
      });
      const payload = await res.json();
      if (res.status < 500) request.current = null;
      if (!res.ok) throw new Error(payload.error?.message || 'Could not start storyboard generation.');
      setJob(payload.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start generation. Try again.');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  const isCurrent = job?.revisionId === project.currentRevisionId;
  return <section className="panel storyboard-panel" aria-labelledby="storyboard-title">
    <div className="section-heading">
      <h2 id="storyboard-title">Storyboard</h2>
      {(!isCurrent || job?.state === 'failed' || job?.state === 'queued') &&
        <Button onClick={() => void start(isCurrent && job?.model === alternatePlannerModel ? alternatePlannerModel : undefined)}
          disabled={loading || submitting || !canGenerate || job?.state === 'running'}>
          {submitting ? 'Starting…' : job?.state === 'queued' ? 'Resume queued job' : job?.state === 'failed' && isCurrent ? 'Try again' : 'Generate storyboard'}
        </Button>}
    </div>
    {!canGenerate && <p className="helper">Save your latest brief changes before generating.</p>}
    {loading && <p role="status">Loading storyboard…</p>}
    {error && <p role="alert">{error}</p>}
    {pollError && <p role="status">{pollError}</p>}
    {job?.state === 'queued' && <p role="status">Queued. Generation will start in the background.</p>}
    {job?.state === 'running' && <p role="status">Gemini is writing your hook and scenes. You can leave this page and come back.</p>}
    {job?.state === 'failed' && <p role="alert">{job.message ?? 'Generation failed. Your brief is safe.'}</p>}
    {isCurrent && job?.state === 'failed' && job.model !== alternatePlannerModel &&
      <Button variant="secondary" onClick={() => void start(alternatePlannerModel)} disabled={submitting || !canGenerate}>
        Try Gemini 3.5 Flash-Lite
      </Button>}
    {isCurrent && job?.state === 'failed' && job.model === alternatePlannerModel &&
      <Button variant="secondary" onClick={() => void start()} disabled={submitting || !canGenerate}>
        Try default model
      </Button>}
    {job?.storyboard && <p className="helper">Generated with {job.model}</p>}
    {job?.storyboard && <>
      {!isCurrent && <p role="status">This storyboard uses an older saved brief. Generate again to use your latest changes.</p>}
      <p><strong>Hook</strong><br/>{job.storyboard.hook}</p>
      <ol className="storyboard-scenes">
        {job.storyboard.scenes.map((scene, index) => <li key={index}>
          <h3>{scene.title}</h3>
          <p>{scene.narration}</p>
          <p><strong>Visual · {scene.layout}</strong><br/>{scene.visualDescription}</p>
          {scene.labels.length > 0 && <p className="helper">On screen · {scene.labels.join(' · ')}</p>}
          {scene.sourceNumbers.length > 0 && <p className="helper">Source notes · {scene.sourceNumbers.join(', ')}</p>}
        </li>)}
      </ol>
    </>}
  </section>;
}
