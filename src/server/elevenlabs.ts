import 'server-only';
import {createHash} from 'node:crypto';
import {buildSceneCaptions} from '../lib/narration';
import type {Language} from '../lib/projects';

const provider = 'https://api.elevenlabs.io';
const george = 'JBFqnCBsd6RMkjVDRZzb';
const outputFormat = 'mp3_44100_128';
const settings = {stability: 0.55, similarity_boost: 0.75, style: 0.15, use_speaker_boost: true};
export type Voice = {label: string; id: string; language: 'hi' | 'en'; model: string};

export class NarrationError extends Error {
  constructor(message: string, readonly retryable: boolean) {super(message);}
}
export function voiceFor(language: Language): Voice {
  const override = (language === 'hi-IN' ? process.env.ELEVENLABS_HINDI_VOICE_ID : process.env.ELEVENLABS_ENGLISH_VOICE_ID)?.trim();
  return {
    label: !override || override === george ? 'George' : 'Configured voice',
    id: override || george,
    language: language === 'hi-IN' ? 'hi' : 'en',
    model: process.env.ELEVENLABS_MODEL?.trim() || 'eleven_multilingual_v2',
  };
}
export function audioFingerprint(narration: string, voice: Voice) {
  return createHash('sha256').update(JSON.stringify({
    narration, voiceId: voice.id, model: voice.model, language: voice.language, outputFormat, settings, timingVersion: 1,
  })).digest('hex');
}
function getKey() {
  const key = process.env.ELEVENLABS_API_KEY?.trim();
  if (!key) throw new NarrationError('ElevenLabs is not configured.', true);
  return key;
}
export async function requireIncludedCredits(characters: number) {
  if (!characters) return;
  let response: Response;
  try {
    response = await fetch(`${provider}/v1/user/subscription`, {
      headers: {'xi-api-key': getKey()}, signal: AbortSignal.timeout(10_000), cache: 'no-store',
    });
  } catch (error) {
    if (error instanceof NarrationError) throw error;
    throw new NarrationError('Could not check included ElevenLabs credits. Try again.', true);
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new NarrationError('Could not check included ElevenLabs credits. Verify User Read access for the key.', true);
  }
  const {character_limit: limit, character_count: used} = await response.json();
  if (!Number.isSafeInteger(limit) || !Number.isSafeInteger(used) || used < 0 || limit - used < characters) {
    throw new NarrationError('There are not enough confirmed included ElevenLabs credits for these scenes.', true);
  }
}
export async function synthesizeScene(text: string, voice: Voice) {
  const key = getKey();
  let response: Response;
  try {
    response = await fetch(`${provider}/v1/text-to-speech/${encodeURIComponent(voice.id)}/with-timestamps?output_format=${outputFormat}`, {
      method: 'POST',
      headers: {'xi-api-key': key, 'Content-Type': 'application/json'},
      body: JSON.stringify({text, model_id: voice.model, language_code: voice.language, voice_settings: settings}),
      signal: AbortSignal.timeout(35_000),
    });
  } catch {
    throw new NarrationError('ElevenLabs did not return a response. Check its usage before requesting this scene again.', false);
  }
  if (!response.ok) {
    await response.body?.cancel();
    if ([400, 401, 403, 404, 422, 429].includes(response.status)) {
      const message = response.status === 429 ? 'ElevenLabs quota or rate limit was reached.'
        : 'ElevenLabs declined the narration request. Check the voice, model and API permissions.';
      throw new NarrationError(message, true);
    }
    throw new NarrationError('ElevenLabs could not confirm the outcome. Check its usage before retrying.', false);
  }
  try {
    const {audio_base64: audio, alignment, normalized_alignment: normalized} = await response.json();
    if (typeof audio !== 'string' || audio.length > 8_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(audio)) throw new Error();
    const bytes = Buffer.from(audio, 'base64');
    if (!bytes.length) throw new Error();
    let captions: ReturnType<typeof buildSceneCaptions> = [];
    let words: ReturnType<typeof buildSceneCaptions> = [];
    try {captions = buildSceneCaptions(text, alignment);words=buildSceneCaptions(text,alignment,1);}
    catch { /* Preserve playable audio even when timing cannot be aligned. */ }
    return {bytes, captions, words, spokenSeconds: captions.at(-1)?.end ?? 0, rawAlignment: Buffer.from(JSON.stringify({alignment, normalized}))};
  } catch {
    throw new NarrationError('ElevenLabs did not return usable audio. Review the provider result before requesting it again.', false);
  }
}
