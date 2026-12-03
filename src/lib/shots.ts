import {isUuid, ProjectError} from './projects';
import type {CaptionCue} from './narration';

export const effects = ['frame', 'highlight', 'trace', 'reveal'] as const;
export type Point = {x: number; y: number};
export type Shot = {assetId: string; cue: string; effect: typeof effects[number]; points: Point[]; zoom: number};
export type VisualAsset = {id: string; name: string; width: number; height: number; source?:string};
export type VisualCut = {versionId: string; revision: number; scenes: Record<string, Shot[]>; art?:Record<string,import('./illustration').Illustration>};
export type RenderShot = Shot & {src: string; width: number; height: number; start: number};
export const defaultPoints = [{x: .3, y: .35}, {x: .7, y: .65}];

export function parseShots(raw: unknown, allowed?: Set<string>): Shot[] {
  const invalid = () => new ProjectError('INVALID_SHOTS','Use up to four shots with a project image, valid placement and narration cue.');
  if (!Array.isArray(raw) || raw.length > 4) throw invalid();
  return raw.map(s => {
    if (!s || !isUuid(s.assetId) || (allowed && !allowed.has(s.assetId)) || !effects.includes(s.effect) ||
        typeof s.cue !== 'string' || s.cue.length > 120 || !Number.isFinite(s.zoom) || s.zoom < 1 || s.zoom > 3 ||
        !Array.isArray(s.points) || s.points.length < 2 || s.points.length > 10 ||
        !s.points.every((p: Point) => p && [p.x,p.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1))) throw invalid();
    return {assetId:s.assetId, cue:s.cue.trim(), effect:s.effect, zoom:s.zoom, points:s.points.map(({x,y}:Point)=>({x,y}))};
  });
}

// Use recorded word boundaries where available. Older clips only have grouped captions.
export function shotStarts(shots: Shot[], captions: CaptionCue[], seconds: number) {
  const tokens = (s: string) => s.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const words = captions.flatMap(c => {
    const parts = tokens(c.text);
    return parts.map((word,i) => ({word,time:c.start+(c.end-c.start)*i/parts.length}));
  });
  const starts: number[] = [];
  shots.forEach((s,i) => {
    const phrase = tokens(s.cue);
    const match = phrase.length ? words.findIndex((w,k) => w.time > (starts.at(-1) ?? -1) &&
      phrase.every((v,j)=>words[k+j]?.word===v)) : -1;
    const previous = starts.at(-1) ?? 0;
    const latest = seconds - (shots.length-i)*Math.min(.2,seconds/(shots.length+1));
    starts.push(i===0 ? 0 : Math.min(latest,match>=0 ? words[match].time : previous+(seconds-previous)/(shots.length-i+1)));
  });
  return starts;
}
export function usedImages(scenes: {shots?: Shot[]}[]) {
  return [...new Set(scenes.flatMap(s => (s.shots ?? []).map(shot => shot.assetId)))];
}
