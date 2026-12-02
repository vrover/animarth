export type Language = 'hi-IN' | 'en-IN';
export type BriefInput = {title: string; brief: {topic: string; audience: string; takeaway: string; language: Language; targetSeconds: number}; sources: {title: string; text: string; url?: string}[]};
export type DraftContent = Omit<BriefInput, 'sources'> & {sources: (BriefInput['sources'][number] & {sourceId: string})[]; hooks: never[]; scenes: never[]; theme: {id: string; version: number}; voice: null};
export type ProjectView = {id: string; title: string; language: Language; currentRevisionId: string; currentRevisionNumber: number; lastActivityAt: string; content: DraftContent};
export class ProjectError extends Error {
  constructor(public code: string, message: string, public status = 422) {super(message);}
}
export const isUuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value);
export function object(value: unknown, allowed: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !allowed.includes(k))) throw new ProjectError('VALIDATION_FAILED', 'Unexpected or invalid fields.');
  return value as Record<string, unknown>;
}
function text(value: unknown, label: string, max: number, required = false) {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string') throw new ProjectError('VALIDATION_FAILED', `${label} must be text.`);
  const result = value.normalize('NFC').trim();
  if ((required && !result) || [...result].length > max) throw new ProjectError('VALIDATION_FAILED', `${label} ${required ? 'is required and ' : ''}must be at most ${max} characters.`);
  return result;
}
export function validateBrief(value: unknown): BriefInput {
  const input = object(value, ['title', 'brief', 'sources']);
  const brief = object(input.brief, ['topic', 'audience', 'takeaway', 'language', 'targetSeconds']);
  const topic = text(brief.topic, 'Topic', 500, true);
  if (!['hi-IN', 'en-IN'].includes(brief.language as string)) throw new ProjectError('VALIDATION_FAILED', 'Choose Hindi or English.');
  if (!Number.isInteger(brief.targetSeconds) || Number(brief.targetSeconds) < 30 || Number(brief.targetSeconds) > 60) throw new ProjectError('VALIDATION_FAILED', 'Duration must be 30–60 seconds.');
  const raw = input.sources ?? [];
  if (!Array.isArray(raw) || raw.length > 10) throw new ProjectError('VALIDATION_FAILED', 'Use at most 10 source notes.');
  const sources = raw.map(item => {
    const source = object(item, ['title', 'text', 'url']);
    const url = text(source.url, 'Source URL', 2048);
    if (url) {try {const parsed = new URL(url); if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error();} catch {throw new ProjectError('VALIDATION_FAILED', 'Source links must be HTTPS URLs without credentials.');}}
    return {title: text(source.title, 'Source title', 120, true), text: text(source.text, 'Source notes', 5000, true), ...(url ? {url} : {})};
  });
  if (sources.reduce((sum, s) => sum + [...s.text].length, 0) > 20_000) throw new ProjectError('VALIDATION_FAILED', 'Source notes must total at most 20,000 characters.');
  return {title: text(input.title, 'Title', 120) || [...topic].slice(0, 120).join(''), brief: {topic, audience: text(brief.audience, 'Audience', 300), takeaway: text(brief.takeaway, 'Takeaway', 500), language: brief.language as Language, targetSeconds: Number(brief.targetSeconds)}, sources};
}
