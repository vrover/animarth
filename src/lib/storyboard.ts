export const layouts = ['hero', 'steps', 'diagram'] as const;
export const alternatePlannerModel = 'gemini-3.5-flash-lite';
export type Scene = {
  title: string;
  narration: string;
  visualDescription: string;
  layout: typeof layouts[number];
  labels: string[];
  sourceNumbers: number[];
};
export type Storyboard = {hook: string; scenes: Scene[]};
export type PlanStatus = {
  id: string;
  revisionId: string;
  model: string;
  state: 'queued' | 'running' | 'succeeded' | 'failed';
  storyboard?: Storyboard;
  message?: string;
};
