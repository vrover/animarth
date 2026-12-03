import type {CaptionCue} from './narration';
import type {EditableScene} from './storyboard';

import {shotStarts, type RenderShot, type VisualAsset} from './shots';
export const previewFps = 30;
export const previewWidth = 1080;
export const previewHeight = 1920;
const lead = 4;
const tail = 6;

type SceneMedia = {
  id: string;
  src: string;
  duration: number;
  words?: CaptionCue[];
  captions: CaptionCue[];
};

export type PreviewScene = Pick<EditableScene, 'id' | 'title' | 'layout' | 'labels' | 'visualPlan' | 'art'> & {
  shots?: RenderShot[];
  src: string;
  from: number;
  durationInFrames: number;
  lead: number;
  audioFrames: number;
  captions: CaptionCue[];
};
export type PreviewTimeline = {scenes: PreviewScene[]; durationInFrames: number};

export function buildPreviewTimeline(storyboard: Pick<EditableScene, 'id' | 'title' | 'layout' | 'labels' | 'visualPlan' | 'shots' | 'art'>[], media: SceneMedia[], images: (VisualAsset & {src:string})[] = []): PreviewTimeline {
  let from = 0;
  const scenes = storyboard.map(scene => {
    const audio = media.find(item => item.id === scene.id);
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0 || audio.duration > 180) {
      throw new Error('Could not measure a scene audio file.');
    }
    const audioFrames = Math.ceil(audio.duration * previewFps);
    const durationInFrames = lead + audioFrames + tail;
    const captions = audio.captions.filter(cue => cue.start < audio.duration)
      .map(cue => ({...cue, end: Math.min(cue.end, audio.duration)}));
    const starts=shotStarts(scene.shots ?? [],audio.words ?? captions,audio.duration);
    const shots=scene.shots?.map((shot,i)=>{
      const image=images.find(a=>a.id===shot.assetId);
      if (!image) throw new Error('A storyboard image is unavailable.');
      return {...shot,width:image.width,height:image.height,src:image.src,start:i===0 ? 0 : lead+Math.round(starts[i]*previewFps)};
    });
    const entry = {
      id: scene.id, title: scene.title, layout: scene.layout, labels: scene.labels, visualPlan: scene.visualPlan,
      ...(scene.art ? {art:scene.art} : {}), ...(shots?.length ? {shots} : {}), src: audio.src, from, durationInFrames, lead, audioFrames, captions,
    };
    from += durationInFrames;
    return entry;
  });
  return {scenes, durationInFrames: from};
}
