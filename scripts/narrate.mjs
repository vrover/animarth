import {mkdir,writeFile} from 'node:fs/promises';
import {readJson,writeJson,validatePlan,providerJson,hash,out} from './common.mjs';
import {buildTimeline} from './timing.mjs';
const plan=validatePlan(await readJson(`${out}/plan.json`));
const text=plan.scenes.map(s=>s.narration).join('\n');
const model=process.env.ELEVENLABS_MODEL||'eleven_multilingual_v2';
const voice=process.env.ELEVENLABS_VOICE_ID;
const fingerprint=hash({text,model,voice});
let speech=await readJson(`${out}/speech.json`).catch(()=>null);
if (speech?.fingerprint!==fingerprint) {
  const subscription=await providerJson('https://api.elevenlabs.io/v1/user/subscription',{headers:{'xi-api-key':process.env.ELEVENLABS_API_KEY}});
  const remaining=subscription.character_limit-subscription.character_count;
  if (remaining<text.length+100) throw new Error(`Insufficient included allowance: need ${text.length+100}, have ${remaining}. No speech requested.`);
  const result=await providerJson(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}/with-timestamps?output_format=mp3_44100_128`,{method:'POST',headers:{'Content-Type':'application/json','xi-api-key':process.env.ELEVENLABS_API_KEY},body:JSON.stringify({text,model_id:model,language_code:'hi',voice_settings:{stability:0.55,similarity_boost:0.75,style:0.15,use_speaker_boost:true}})});
  speech={fingerprint,model,characterCount:text.length,subscriptionTier:subscription.tier,...result};
  // Persist the provider response before timeline processing to prevent duplicate generation on retries.
  await writeJson(`${out}/speech.json`,speech);
} else console.log('Using cached narration; no API request.');
if (!speech.audio_base64) throw new Error('No audio returned');
await mkdir('public/generated',{recursive:true});
await writeFile('public/generated/narration.mp3',Buffer.from(speech.audio_base64,'base64'));
const timeline=buildTimeline(plan,speech.alignment);
await writeJson(`${out}/timeline.json`,{...timeline,audioSrc:'generated/narration.mp3'});
console.log(JSON.stringify({characters:speech.characterCount,seconds:timeline.durationInFrames/timeline.fps,scenes:timeline.scenes.length,captions:timeline.scenes.reduce((n,s)=>n+s.captions.length,0),tier:speech.subscriptionTier}));
