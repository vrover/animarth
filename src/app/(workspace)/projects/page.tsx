import type {Metadata} from 'next';
import {ArrowRight, FileText, LayoutGrid, Play, Plus, Languages, RectangleVertical, AudioLines} from 'lucide-react';
import {Badge, Button, PageHeader} from '../../../components/ui';
import {WorkflowGuide} from '../../../components/workflow-guide';
import {requireOwner} from '../../../server/auth/access';
import Link from 'next/link';
import {getDatabase} from '../../../server/db/server';
import {ownerRepositories} from '../../../server/db/repositories';
import {encodeCursor} from '../../../server/project-http';
import {ProjectList} from '../../../components/project-list';

export const metadata: Metadata = {title: 'Projects'};

export default async function ProjectsPage() {
  const access = await requireOwner();
  const {db} = await getDatabase();
  const result = await ownerRepositories(db, access.owner._id).projects.list();
  return <>
    <PageHeader title="Projects" description="A home for your ideas. A starting point for your next story." action={<Link className="button button--primary" href="/projects/new"><Plus size={17} aria-hidden="true" /> New project</Link>} />
    {result.items.length > 0 ? <ProjectList initial={result.items.map(p => ({id: p._id, title: p.title, language: p.language, currentRevisionNumber: p.currentRevisionNumber, lastActivityAt: p.lastActivityAt.toISOString()}))} cursor={result.next ? encodeCursor(access.owner._id, result.next.lastActivityAt, result.next.id) : null}/> : <>
    <section className="panel welcome-panel">
      <Badge>Your creative workspace</Badge>
      <div className="idea-flow" aria-hidden="true"><span><FileText size={28}/></span><ArrowRight size={19}/><span className="flow-center"><LayoutGrid size={28}/></span><ArrowRight size={19}/><span><Play size={28}/></span></div>
      <h2>Turn an idea into a clear video.</h2>
      <p className="welcome-copy">Start with a topic, a few notes, or something worth explaining.<br className="desktop-break" /> Shape it into an animated story, with a voice to match.</p>
      <WorkflowGuide />
      <p id="creation-status" className="helper">Create a project to save your first idea.</p>
      <div className="format-notes"><span><Languages size={16} aria-hidden="true" />Hindi & English</span><span><RectangleVertical size={16} aria-hidden="true" />Portrait video</span><span><AudioLines size={16} aria-hidden="true" />Narrated explainers</span></div>
    </section>
    <section className="getting-started" aria-labelledby="starting-title"><div className="section-heading"><h2 id="starting-title">Good stories start with a simple idea</h2><span>Made for any subject</span></div>
      <div className="idea-grid">{[
        ['01', 'Explain a concept', 'Make the complex feel simple.', 'How do solar panels turn sunlight into electricity?'],
        ['02', 'Teach a process', 'Take it one step at a time.', 'Explain the water cycle in three clear steps.'],
        ['03', 'Share useful knowledge', 'Give your audience a useful takeaway.', 'Three everyday habits for safer passwords.'],
      ].map(([number, title, description, example]) => <article className="idea-card" key={number}><span className="idea-number">{number}</span><h3>{title}</h3><p>{description}</p><div className="example">{example}</div></article>)}</div>
    </section></>}
  </>;
}
