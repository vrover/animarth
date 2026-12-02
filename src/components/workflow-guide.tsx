'use client';

import {useRef} from 'react';
import {ArrowRight, X} from 'lucide-react';
import {Button} from './ui';

export const workflow = [
  {title: 'Brief', description: 'Describe your idea and choose Hindi or English before creating a project.'},
  {title: 'Storyboard', description: 'Review the script, scenes and visual direction before generating narration.'},
  {title: 'Preview', description: 'Listen, check captions and review your animated video.'},
  {title: 'Export', description: 'Approve your preview and download a portrait MP4.'},
  {title: 'Publish', description: 'Choose connected destinations and review settings before publishing.'},
];

export function WorkflowGuide() {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <Button variant="secondary" onClick={() => dialog.current?.showModal()}>Explore the workflow <ArrowRight size={16} aria-hidden="true" /></Button>
    <dialog ref={dialog} className="dialog" aria-labelledby="workflow-title" aria-describedby="workflow-description">
      <div className="dialog-heading"><h2 id="workflow-title">From idea to explainer</h2><Button variant="ghost" aria-label="Close workflow guide" onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></Button></div>
      <p id="workflow-description">Five steps, with you in control of the story.</p>
      <ol className="workflow-list">{workflow.map((step, index) => <li key={step.title}><span className="step-number" aria-hidden="true">{index + 1}</span><div><h3>{step.title}</h3><p>{step.description}</p></div></li>)}</ol>
      <p className="notice">This is a preview of the workspace. Project creation and video generation are not connected yet.</p>
      <Button onClick={() => dialog.current?.close()}>Got it</Button>
    </dialog>
  </>;
}
