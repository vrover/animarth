'use client';
import Link from 'next/link';
import {useState} from 'react';
import {Button} from './ui';
type Summary = {id: string; title: string; language: string; currentRevisionNumber: number; lastActivityAt: string};
export function ProjectList({initial, cursor}: {initial: Summary[]; cursor: string | null}) {
  const [items, setItems] = useState(initial); const [next, setNext] = useState(cursor); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function more() {setBusy(true); setError(''); try {const response = await fetch(`/api/projects?cursor=${encodeURIComponent(next!)}`, {cache: 'no-store'}); const result = await response.json(); if (!response.ok) throw new Error(); setItems(old => [...new Map([...old, ...result.data].map((p: Summary) => [p.id, p])).values()]); setNext(result.meta.nextCursor);} catch {setError('Could not load projects. Please retry.');} finally {setBusy(false);}}
  return <><div className="project-grid">{items.map(p => <Link className="panel project-card" key={p.id} href={`/projects/${p.id}`}><div className="project-art" aria-hidden="true">Aa<span>▰ ▬</span></div><div className="project-card-body"><span className="badge">Brief saved</span><h2>{p.title}</h2><p>{p.language === 'hi-IN' ? 'Hindi' : 'English'} · v{p.currentRevisionNumber}</p><span className="helper">Open brief →</span></div></Link>)}</div>{error && <p role="alert">{error}</p>}{next && <Button variant="secondary" disabled={busy} onClick={() => void more()}>{busy ? 'Loading…' : 'Load more projects'}</Button>}</>;
}
