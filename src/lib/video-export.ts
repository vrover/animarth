import type {NarrationStatus, CaptionCue} from './narration';
import type {EditableScene, StoryboardRevision} from './storyboard';

export const maxExportFrames = 1800;
export type ExportReview = {versionId: string; narrationJobId: string; captionVersions: number[]};
export type ExportInput = {
  scenes: Pick<EditableScene, 'id' | 'title' | 'layout' | 'labels' | 'visualPlan'>[];
  audio: {sceneId: string; assetId: string; captions: CaptionCue[]}[];
};
export type ExportItem = {
  id: string; storyboardVersion: number; state: 'queued' | 'rendering' | 'ready' | 'failed';
  stage: string; percent: number; createdAt: string; duration?: number; message?: string;
};
export type ExportList = {items: ExportItem[]; renderer: 'local' | 'hosted' | null};

export function reviewFor(version: StoryboardRevision, narration: NarrationStatus): ExportReview {
  return {
    versionId: version.id,
    narrationJobId: narration.id,
    captionVersions: version.content.scenes.map(scene =>
      narration.scenes.find(clip => clip.id === scene.id)?.captionVersion ?? -1),
  };
}
