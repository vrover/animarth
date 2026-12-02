export type CaptionCue = {text: string; start: number; end: number};
export type NarratedScene = {id: string; captions: CaptionCue[]; spokenSeconds: number};
export type NarrationStatus = {
  id: string;
  state: 'queued' | 'running' | 'ready' | 'failed';
  voice: string;
  scenes: NarratedScene[];
  totalScenes: number;
  message?: string;
  retryable?: boolean;
};

export function buildSceneCaptions(text: string, alignment: unknown): CaptionCue[] {
  const value = alignment as {characters?: unknown; character_start_times_seconds?: unknown; character_end_times_seconds?: unknown} | null;
  const chars = value?.characters;
  const starts = value?.character_start_times_seconds;
  const ends = value?.character_end_times_seconds;
  if (!Array.isArray(chars) || !Array.isArray(starts) || !Array.isArray(ends) ||
      chars.length !== starts.length || chars.length !== ends.length ||
      chars.some(char => typeof char !== 'string' || !char.length) || chars.join('') !== text) {
    throw new Error('Original-text alignment does not match the scene narration.');
  }
  const times: {start: number; end: number}[] = [];
  chars.forEach((char: string, i) => {
    const start = starts[i], end = ends[i];
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start ||
        end > 180 || (i > 0 && start < starts[i - 1])) throw new Error('Invalid scene alignment timestamps.');
    for (let j = 0; j < char.length; j++) times.push({start, end});
  });
  const cues: CaptionCue[] = [];
  let words: string[] = [];
  let start = 0;
  let end = 0;
  const flush = () => {
    if (words.length) cues.push({text: words.join(' '), start, end});
    words = [];
  };
  for (const match of text.matchAll(/\S+/gu)) {
    const word = match[0];
    if (words.length && (words.length >= 5 || [...[...words, word].join(' ')].length > 38)) flush();
    if (!words.length) start = times[match.index].start;
    words.push(word);
    end = times[match.index + word.length - 1].end;
    if (/[.!?।॥]$/u.test(word)) flush();
  }
  flush();
  const playable = cues.flatMap((cue, i) => {
    const lastEnd = Math.min(cue.end, cues[i + 1]?.start ?? cue.end);
    return lastEnd > cue.start ? [{...cue, end: lastEnd}] : [];
  });
  if (!playable.length || playable.length !== cues.length) throw new Error('Caption timings could not be resolved.');
  return playable;
}
