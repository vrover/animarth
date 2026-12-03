import type {SceneVisual} from './scene-visual';

export const layouts = ['hero', 'steps', 'diagram'] as const;
export const defaultPlannerModel = 'gemini-3.5-flash-lite';
export const alternatePlannerModel = 'gemini-3.8-flash';
export type PlannerModelOverride = typeof defaultPlannerModel | typeof alternatePlannerModel;
export type Scene = {
  title: string;
  narration: string;
  visualDescription: string;
  art?: import('./illustration').Illustration;
  visualPlan?: SceneVisual;
  shots?: import('./shots').Shot[];
  layout: typeof layouts[number];
  labels: string[];
  sourceNumbers: number[];
};
export type Storyboard = {hook: string; scenes: Scene[]};
export type EditableScene = Scene & {id: string; spokenOverride?: string};
export type EditableStoryboard = {hook: string; scenes: EditableScene[]};
export type StoryboardRevision = {
  id: string;
  number: number;
  briefRevisionId: string;
  hash: string;
  content: EditableStoryboard;
  approved: boolean;
  appliedProposalId?: string;
};
export type SceneTarget = {versionId: string; sceneId: string; direction: string};
export type PlanStatus = {
  id: string;
  revisionId: string;
  model: string;
  state: 'queued' | 'running' | 'succeeded' | 'failed';
  storyboard?: Storyboard;
  sceneTarget?: SceneTarget;
  proposal?: Scene;
  message?: string;
};
