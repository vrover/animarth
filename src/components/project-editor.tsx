'use client';
import Link from 'next/link';
import {useEffect, useRef, useState} from 'react';
import {useRouter} from 'next/navigation';
import {ArrowLeft, LockKeyhole, Plus, Save, Trash2} from 'lucide-react';
import {Button, Badge, PageHeader} from './ui';
import {validateBrief, type BriefInput, type ProjectView} from '../lib/projects';
import type {ExportItem} from '../lib/video-export';
import {PublishPanel} from './publish-panel';
import {StoryboardPlanner} from './storyboard-planner';
import {ProjectStageNav, stageFromHash, type ProjectStage} from './project-stage-nav';

const empty: BriefInput = {title: '', brief: {topic: '', audience: '', takeaway: '', language: 'hi-IN', targetSeconds: 45}, sources: []};
const inputFrom = (p: ProjectView): BriefInput => ({title: p.content.title, brief: p.content.brief, sources: p.content.sources.map(({title, text, url}) => ({title, text, ...(url ? {url} : {})}))});
type History = {id: string; number: number; title: string; createdAt: string};
export function ProjectEditor({initial}: {initial?: ProjectView}) {
  const router = useRouter();
  const [form, setForm] = useState<BriefInput>(initial ? inputFrom(initial) : empty);
  const [project, setProject] = useState(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial ? inputFrom(initial) : empty));
  const [status, setStatus] = useState(initial ? 'All changes saved' : 'Unsaved draft');
  const [busy, setBusy] = useState(false);
  const [storyboardDirty, setStoryboardDirty] = useState(false);
  const [stage, setStage] = useState<ProjectStage>('brief');
  const [readyExports,setReadyExports]=useState<ExportItem[]>([]);
  const [canPreview, setCanPreview] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [latest, setLatest] = useState<ProjectView>();
  const [history, setHistory] = useState<History[] | null>(null);
  const [historyError, setHistoryError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const inFlight = useRef(false);
  const pending = useRef<{key: string; body: string; snapshot: string} | null>(null);
  const current = useRef(form); current.current = form;
  const dirty = JSON.stringify(form) !== saved;
  const locked = Boolean(project);

  useEffect(() => {
    if (!initial) return;
    const restore = () => setStage(stageFromHash(window.location.hash));
    restore();
    window.addEventListener('popstate', restore);
    window.addEventListener('hashchange', restore);
    return () => {
      window.removeEventListener('popstate', restore);
      window.removeEventListener('hashchange', restore);
    };
  }, [initial]);

  function openStage(next: ProjectStage) {
    if (next !== stage) {
      window.history.pushState(null, '', next === 'brief' ? window.location.pathname + window.location.search : `#${next}`);
      setStage(next);
      window.scrollTo(0, 0);
    }
  }

  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (e: BeforeUnloadEvent) => {e.preventDefault();};
    const guardLink = (e: MouseEvent) => {const link = (e.target as Element).closest?.('a'); if (link && link.origin === location.origin && link.pathname !== location.pathname && !window.confirm('Your latest edits have not been saved. Leave this page?')) e.preventDefault();};
    window.addEventListener('beforeunload', warn); document.addEventListener('click', guardLink, true);
    return () => {window.removeEventListener('beforeunload', warn); document.removeEventListener('click', guardLink, true);};
  }, [dirty, busy]);

  async function save() {
    if (inFlight.current || conflict || storyboardDirty) return;
    let input: BriefInput;
    try {input = validateBrief(current.current);} catch (e) {setError((e as Error).message); setStatus('Not saved'); return;}
    const snapshot = JSON.stringify(current.current);
    // Keep an uncertain request intact until its response is resolved. Later edits save afterwards.
    if (!pending.current) pending.current = {key: crypto.randomUUID(), body: JSON.stringify(project ? {expectedRevisionId: project.currentRevisionId, changes: input} : input), snapshot};
    const action = pending.current;
    inFlight.current = true; setBusy(true); setError(''); setStatus('Saving…');
    try {
      const res = await fetch(project ? `/api/projects/${project.id}` : '/api/projects', {method: project ? 'PATCH' : 'POST', headers: {'Content-Type': 'application/json', 'Idempotency-Key': action.key}, body: action.body});
      const payload = await res.json();
      if (!res.ok) {
        if (res.status < 500) pending.current = null;
        if (payload.error?.code === 'REVISION_CONFLICT') setConflict(true);
        throw new Error(payload.error?.message || 'Save failed. Please retry.');
      }
      const next: ProjectView = project ? payload.data.project : payload.data;
      pending.current = null; setProject(next); setSaved(action.snapshot); setStatus('All changes saved'); setHistory(null); setShowHistory(false);
      if (JSON.stringify(current.current) === action.snapshot) {const normalized = inputFrom(next); setForm(normalized); setSaved(JSON.stringify(normalized));}
      if (!project) {
        // Freeze first creation while saving, then enter its canonical URL.
        router.replace(`/projects/${next.id}`); router.refresh();
      }
    } catch (e) {setError(e instanceof Error ? e.message : 'Save failed. Please retry.'); setStatus('Not saved');}
    finally {inFlight.current = false; setBusy(false);}
  }
  useEffect(() => {
    if (!project || !dirty || busy || conflict || error || storyboardDirty) return;
    const timer = window.setTimeout(() => {void save();}, 1000);
    return () => window.clearTimeout(timer);
  });
  async function inspectLatest() {
    try {const res = await fetch(`/api/projects/${project!.id}`, {cache: 'no-store'}); const data = await res.json(); if (!res.ok) throw new Error(data.error?.message); setLatest(data.data);} catch {setError('Could not load the latest draft. Your edits are preserved.');}
  }
  function resolveConflict(reapply: boolean) {
    if (!latest) return;
    setProject(latest); setSaved(JSON.stringify(inputFrom(latest)));
    if (!reapply) setForm(inputFrom(latest));
    setConflict(false); setLatest(undefined); setError(''); setStatus(reapply ? 'Unsaved changes' : 'All changes saved');
  }
  async function toggleHistory() {
    setShowHistory(!showHistory); if (showHistory || !project) return;
    setHistoryError('');
    try {const res = await fetch(`/api/projects/${project.id}/revisions`, {cache: 'no-store'}); const data = await res.json(); if (!res.ok) throw new Error(); setHistory(data.data);} catch {setHistoryError('Could not load history. Close and reopen to retry.');}
  }
  function update(value: BriefInput) {setForm(value); setStatus('Unsaved changes'); if (!pending.current && !conflict) setError('');}
  const brief = <K extends keyof BriefInput['brief']>(key: K, value: BriefInput['brief'][K]) => update({...form, brief: {...form.brief, [key]: value}});
  return <>
    <Link href="/projects" className="back-link"><ArrowLeft size={16}/> All projects</Link>
    {project && <header className="project-stage-heading"><h1 dir="auto">{project.title}</h1></header>}
    <div className="stage-nav">
      <ProjectStageNav stage={stage} hasProject={Boolean(project)} canPreview={canPreview} canPublish={readyExports.length>0} onChange={openStage}/>
    </div>
    <section id="stage-brief" className="project-stage" hidden={stage !== 'brief'} aria-label="Brief">
    <PageHeader title={project ? 'Brief' : 'Start with an idea'} description="Define what to explain and who it is for." action={<Button onClick={() => void save()} disabled={busy || conflict || storyboardDirty || (!!project && !dirty && !error)}><Save size={16}/>{busy ? 'Saving…' : project ? 'Save changes' : 'Save draft'}</Button>}/>
    <div className="editor-grid"><section className="panel brief-panel">
      <div className="section-heading"><h2>The idea</h2><span role="status" aria-live="polite">{status}{project ? ` · v${project.currentRevisionNumber}` : ''}</span></div>
      {error && <div className="draft-error" role="alert"><p>{error}</p>{!conflict && <Button variant="secondary" onClick={() => void save()} disabled={busy}>Retry save</Button>}{conflict && <Button variant="secondary" onClick={() => void inspectLatest()}>Review latest version</Button>}</div>}
      {latest && <section className="conflict-review"><h3>Latest saved draft · v{latest.currentRevisionNumber}</h3><pre>{JSON.stringify(inputFrom(latest), null, 2)}</pre><p>Your edits remain in the form below. Reapply them to create a new revision, or discard them and load this saved version.</p><div className="draft-actions"><Button onClick={() => resolveConflict(true)}>Reapply my edits</Button><Button variant="secondary" onClick={() => {if (confirm('Discard your unsaved edits and load the latest saved draft?')) resolveConflict(false);}}>Discard edits and load latest</Button></div></section>}
      {storyboardDirty && <p className="helper">Save your storyboard changes before editing the brief.</p>}
      <fieldset disabled={storyboardDirty || (!project && (busy || pending.current !== null))} className="brief-fields">
        <label>Project title <span className="helper">(optional)</span><input value={form.title} maxLength={120} onChange={e => update({...form, title: e.target.value})} placeholder="Give your idea a name" /></label>
        <label>What would you like to explain? <span aria-hidden="true">*</span><textarea required rows={4} maxLength={500} value={form.brief.topic} onChange={e => brief('topic', e.target.value)} placeholder="For example, explain how solar panels turn sunlight into electricity."/><span className="helper">{[...form.brief.topic].length}/500 characters</span></label>
        <div className="field-pair"><label>Video language<select disabled={locked || busy} value={form.brief.language} onChange={e => brief('language', e.target.value as BriefInput['brief']['language'])}><option value="hi-IN">Hindi · हिन्दी</option><option value="en-IN">English</option></select></label><label>Target duration<select value={form.brief.targetSeconds} onChange={e => brief('targetSeconds', Number(e.target.value))}>{[30,45,60].map(n => <option key={n} value={n}>{n} seconds</option>)}</select></label></div>
        <p className="language-note">{locked && <LockKeyhole size={14}/>} {locked ? 'Language is locked for this project. Create a new project to use another language.' : 'Choose now. Language is locked when you first save this project.'}</p>
        <label>Who is this for? <span className="helper">(optional)</span><input maxLength={300} value={form.brief.audience} onChange={e => brief('audience', e.target.value)} placeholder="Beginners, students, curious viewers…"/></label>
        <label>One key takeaway <span className="helper">(optional)</span><textarea rows={2} maxLength={500} value={form.brief.takeaway} onChange={e => brief('takeaway', e.target.value)} placeholder="What should viewers remember?"/></label>
        <div className="section-heading"><h2>Source notes</h2><span>Optional · up to 10</span></div><p className="helper">Add facts or references to guide the story. Links are saved as citations; their pages are not fetched.</p>
        {form.sources.map((source, index) => <section className="source-note" key={index} aria-label={`Source ${index + 1}`}><div className="section-heading"><h3>Source {index + 1}</h3><Button variant="ghost" aria-label={`Remove source ${index + 1}`} onClick={() => update({...form, sources: form.sources.filter((_, i) => i !== index)})}><Trash2 size={16}/></Button></div>{(['title', 'text', 'url'] as const).map(field => <label key={field}>{field === 'text' ? 'Notes' : field === 'url' ? 'HTTPS reference link (optional)' : 'Source title'}{field === 'text' ? <textarea rows={4} maxLength={5000} value={source.text} onChange={e => update({...form, sources: form.sources.map((s, i) => i === index ? {...s, text: e.target.value} : s)})}/> : <input value={source[field] ?? ''} maxLength={field === 'url' ? 2048 : 120} onChange={e => update({...form, sources: form.sources.map((s, i) => i === index ? {...s, [field]: e.target.value} : s)})}/>}</label>)}</section>)}
        <Button variant="secondary" disabled={form.sources.length >= 10} onClick={() => update({...form, sources: [...form.sources, {title: '', text: ''}]})}><Plus size={16}/>Add source notes</Button>
      </fieldset>
    </section><aside className="editor-aside"><section className="panel"><Badge>Animated explainer</Badge><h2>A clear story, one step at a time.</h2><p>Portrait motion graphics with narration and captions.</p><dl><dt>Language</dt><dd>{form.brief.language === 'hi-IN' ? 'Hindi' : 'English'}</dd><dt>Target duration</dt><dd>{form.brief.targetSeconds} seconds</dd><dt>Format</dt><dd>9:16 · 1080 × 1920</dd></dl>{project ? <Button variant="secondary" onClick={() => openStage('storyboard')}>Go to storyboard</Button> : <p className="helper">Save your brief to generate a storyboard.</p>}</section>{project && <section className="panel"><Button variant="secondary" onClick={() => void toggleHistory()} aria-expanded={showHistory}>Revision history</Button>{showHistory && <><p className="helper">Latest 50 saved revisions. Every saved change is retained.</p>{historyError ? <p role="alert">{historyError}</p> : history ? <ol className="revision-list">{history.map(r => <li key={r.id}><strong>v{r.number} · {r.title}</strong><time dateTime={r.createdAt}>{new Date(r.createdAt).toLocaleString()}</time></li>)}</ol> : <p role="status">Loading history…</p>}</>}</section>}</aside></div>
    </section>
    {project && <StoryboardPlanner project={project} stage={stage} canGenerate={!dirty && !busy && !conflict && !error}
      onExports={setReadyExports} onDirtyChange={setStoryboardDirty} onPreviewAvailability={setCanPreview} onStageChange={openStage}/>}
    {project && stage==='publish' && <PublishPanel projectId={project.id} title={project.title} exports={readyExports}/>}
  </>;
}
