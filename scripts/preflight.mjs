import {mkdir, writeFile} from 'node:fs/promises';
const required = ['GEMINI_API_KEY', 'ELEVENLABS_API_KEY', 'ELEVENLABS_VOICE_ID'];
for (const key of required) if (!process.env[key]?.trim()) throw new Error(`Missing ${key}`);
async function get(url, headers) {
  const response = await fetch(url, {headers, signal: AbortSignal.timeout(30000)});
  if (!response.ok) {
    const body = await response.json().catch(()=>({}));
    const detail = body.detail;
    console.log({httpStatus:response.status, providerStatus:detail?.status, message:typeof detail?.message === 'string' ? detail.message.replaceAll(process.env.ELEVENLABS_API_KEY, '[redacted]').slice(0,500) : undefined});
    throw new Error(`Provider preflight failed: HTTP ${response.status} for ${new URL(url).pathname}`);
  }
  return response.json();
}
const models = await get('https://generativelanguage.googleapis.com/v1beta/models', {'x-goog-api-key':process.env.GEMINI_API_KEY});
const modelNames = models.models?.filter(m => m.supportedGenerationMethods?.includes('generateContent')).map(m=>m.name.replace('models/','')) ?? [];
console.log({configuredModel:process.env.GEMINI_MODEL, modelAvailable:modelNames.includes(process.env.GEMINI_MODEL), availableFlashModels:modelNames.filter(n=>n.includes('flash'))});
const subscription = await get('https://api.elevenlabs.io/v1/user/subscription', {'xi-api-key':process.env.ELEVENLABS_API_KEY});
console.log({tier:subscription.tier,used:subscription.character_count,limit:subscription.character_limit,remaining:subscription.character_limit-subscription.character_count});
if (process.argv.includes('--voices')) {
  const list=await get('https://api.elevenlabs.io/v2/voices?page_size=100', {'xi-api-key':process.env.ELEVENLABS_API_KEY});
  console.log(JSON.stringify(list.voices?.map(v=>({id:v.voice_id,name:v.name,category:v.category,labels:v.labels})),null,2));
  process.exit(0);
}
const voice = await get(`https://api.elevenlabs.io/v1/voices/${encodeURIComponent(process.env.ELEVENLABS_VOICE_ID)}`, {'xi-api-key':process.env.ELEVENLABS_API_KEY});
const report = {checkedAt:new Date().toISOString(), configuredModel:process.env.GEMINI_MODEL, modelAvailable:modelNames.includes(process.env.GEMINI_MODEL), availableFlashModels:modelNames.filter(n=>n.includes('flash')), elevenlabs:{tier:subscription.tier, used:subscription.character_count, limit:subscription.character_limit, remaining:subscription.character_limit-subscription.character_count, voiceName:voice.name, voiceCategory:voice.category, labels:voice.labels}};
await mkdir('artifacts/sample', {recursive:true});
await writeFile('artifacts/sample/preflight.json', JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
