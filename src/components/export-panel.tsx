'use client';

import {useEffect, useRef, useState} from 'react';
import type {ExportItem, ExportList, ExportReview} from '../lib/video-export';
import {Button} from './ui';

const stateLabel = {queued: 'Queued', rendering: 'Rendering', ready: 'Ready', failed: 'Failed'};
export function ExportPanel({projectId, visible, review, canPreview, onPreview,onExports,onPublish}: {
  onExports:(items:ExportItem[])=>void; onPublish:()=>void;
  projectId: string; visible: boolean; review: ExportReview | null; canPreview: boolean; onPreview: () => void;
}) {
  const [data, setData] = useState<ExportList>();
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const active = useRef(false);
  const pending = useRef<{body: string; key: string} | null>(null);
  const url = `/api/projects/${projectId}/exports`;

  useEffect(() => {

    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      try {
        const res = await fetch(url, {cache: 'no-store', signal: controller.signal});
        if (!res.ok) throw new Error();
        const list: ExportList = (await res.json()).data;
        if (controller.signal.aborted) return;
        setData(list);onExports(list.items.filter(item=>item.state==='ready'));
        setLoadError('');
        if (visible && list.items.some(item => item.state === 'queued' || item.state === 'rendering')) timer = setTimeout(read, 3000);
      } catch {
        if (!controller.signal.aborted) {
          setLoadError('Could not refresh exports. Retrying…');
          timer = setTimeout(read, 5000);
        }
      } finally {if (!controller.signal.aborted) setLoading(false);}
    }
    void read();
    return () => {controller.abort(); clearTimeout(timer);};
  }, [visible, url, refresh,onExports]);

  async function send(input: ExportReview | {resume: string}) {
    if (active.current) return;
    active.current = true;
    setBusy(true);
    setError('');
    const body = JSON.stringify(input);
    if (pending.current?.body !== body) pending.current = {body, key: crypto.randomUUID()};
    try {
      const res = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json',
        'Idempotency-Key': pending.current.key}, body});
      const payload = await res.json();
      if (res.status < 500) pending.current = null;
      if (!res.ok) throw new Error(payload.error?.message || 'Could not start export.');
      setRefresh(value => value + 1);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not start export.');
    } finally {active.current = false; setBusy(false);}
  }

  const running = data?.items.some(item => item.state === 'queued' || item.state === 'rendering');
  return <section id="stage-export" className="project-stage panel storyboard-panel" hidden={!visible} aria-labelledby="export-title">
    <div className="section-heading"><h2 id="export-title">Export</h2>
      {review && data?.renderer && <Button disabled={busy || running || Boolean(loadError)} onClick={() => void send(review)}>
        {busy ? 'Starting…' : 'Approve and export MP4'}
      </Button>}
    </div>
    <p className="helper">1080 × 1920 · 30 fps · H.264 / AAC · up to 60 seconds</p>
    {loading && <p role="status">Loading exports…</p>}
    {data && !data.renderer && <p>MP4 rendering is unavailable in this environment.</p>}
    {!review && <p>Review the animated preview for the current version before starting a new export.
      {canPreview && <Button variant="ghost" onClick={onPreview}>Go to Preview</Button>}</p>}
    {error && <p role="alert">{error}</p>}
    {loadError && <p role="status">{loadError}</p>}
    {data?.renderer && <p className="helper">You can close this page while the video renders.</p>}
    {data?.items.some(item=>item.state==='ready') && <Button variant="secondary" onClick={onPublish}>Continue to Publish</Button>}
    <h3>Export history</h3>
    {data && !data.items.length && <p>No exports yet.</p>}
    <div className="export-history">{data?.items.map(item => <ExportRow key={item.id} item={item} url={url}
      resume={data.renderer ? () => void send({resume: item.id}) : undefined} busy={busy}/>)}</div>
  </section>;
}

function ExportRow({item, url, resume, busy}: {item: ExportItem; url: string; resume?: () => void; busy: boolean}) {
  const running = item.state === 'queued' || item.state === 'rendering';
  return <article className="export-row">
    <div className="section-heading"><h4>Storyboard v{item.storyboardVersion}</h4><span>{stateLabel[item.state]}</span></div>
    <p className="helper"><time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
      {item.duration !== undefined && <> · {item.duration.toFixed(1)} seconds</>}</p>
    {running && <>
      <p role="status">{item.stage} · {item.percent}%</p>
      <progress max={100} value={item.percent} aria-label="Export progress"/>
    </>}
    {item.state === 'queued' && resume && <Button variant="secondary" disabled={busy} onClick={resume}>Resume queued export</Button>}
    {item.message && <p role="alert">{item.message}</p>}
    {item.state === 'ready' && <div className="export-files">
      <a className="button button--primary" href={`${url}/download?job=${item.id}&file=video`}>Download MP4</a>
      <a className="button button--secondary" href={`${url}/download?job=${item.id}&file=cover`}>Download cover</a>
    </div>}
  </article>;
}
