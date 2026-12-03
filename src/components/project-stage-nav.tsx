'use client';

export type ProjectStage = 'brief' | 'storyboard' | 'preview' | 'export' | 'publish';
const stages = [
  {id: 'brief', label: 'Brief'},
  {id: 'storyboard', label: 'Storyboard'},
  {id: 'preview', label: 'Preview'},
  {id: 'export', label: 'Export'},
  {id: 'publish', label: 'Publish'},
] as const;

export function stageFromHash(hash: string): ProjectStage {
  if (hash === '#storyboard' || hash === '#storyboard-title') return 'storyboard';
  if (hash === '#preview' || hash === '#project-preview') return 'preview';
  if (hash === '#export') return 'export';
  if (hash === '#publish') return 'publish';
  return 'brief';
}

export function ProjectStageNav({stage, hasProject, canPreview, canPublish, onChange}: {
  stage: ProjectStage; hasProject: boolean; canPreview: boolean; canPublish:boolean; onChange: (stage: ProjectStage) => void;
}) {
  return <nav className="pipeline-steps" aria-label="Video stages">
    {stages.map(({id, label}, index) => {
      const available = id === 'brief' || ((id === 'storyboard' || id === 'export') && hasProject) || (id === 'preview' && canPreview) || (id === 'publish' && canPublish);
      const reason = id === 'storyboard' || id === 'export' ? 'Save the brief first'
        : id === 'preview' ? 'Approve the storyboard first' : 'Complete an MP4 export first';
      return <button key={id} type="button" disabled={!available}
        aria-current={stage === id ? 'step' : undefined}
        aria-controls={available ? `stage-${id}` : undefined}
        title={!available ? reason : undefined}
        aria-label={available ? undefined : `${index + 1}. ${label}: ${reason}`}
        onClick={() => onChange(id)}>
        <span aria-hidden="true">{index + 1}</span>{label}
      </button>;
    })}
  </nav>;
}
