import {readJson, writeJson, providerJson, validatePlan, hash, out} from './common.mjs';
const brief = await readJson('sample/brief.json');
const model = process.argv.find(arg=>arg.startsWith('--model='))?.slice(8) || process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const fingerprint = hash({brief,model,promptVersion:1});
const existing = await readJson(`${out}/plan.json`).catch(()=>null);
if (existing?.fingerprint === fingerprint) {console.log('Using cached plan; no API request.'); process.exit(0);}
const str = {type:'STRING'};
const schema = {type:'OBJECT',required:['schemaVersion','language','theme','scenes'],properties:{schemaVersion:{type:'INTEGER'},language:str,theme:str,scenes:{type:'ARRAY',items:{type:'OBJECT',required:['layout','eyebrow','title','narration','labels'],properties:{layout:{type:'STRING',enum:['hero','steps','diagram']},eyebrow:str,title:str,narration:str,labels:{type:'ARRAY',items:str}}}}}};
const prompt = `Create a polished Hindi educational short using this brief: ${JSON.stringify(brief)}.
Return schemaVersion 1, language hi-IN, theme agriculture, exactly 5 scenes.
Use this scene progression: hook (hero), definition (diagram), soil/legumes (diagram), possible benefits (steps), local-context takeaway (hero).
Total spoken Hindi narration: 90–110 words, conversational, around 45 seconds. No English narration, markdown, URLs or numerals in narration. Use natural Devanagari.
Each scene: short eyebrow <=30 characters; large title <=55 characters; exactly 3 labels <=32 characters each; narration <=420 characters.
Labels should illustrate that scene, not repeat sentences. Never claim all pests disappear, nitrogen fertilizer becomes unnecessary, or guaranteed yield. Use cautious 'मदद कर सकता है' where appropriate. Final scene advises local crop selection with local agricultural experts. Do not add facts absent from source notes. Output only JSON.`;
const result = await providerJson(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{responseMimeType:'application/json',responseSchema:schema,temperature:0.4,maxOutputTokens:6000}})});
const text = result.candidates?.[0]?.content?.parts?.filter(p=>p.text&&!p.thought).map(p=>p.text).join('');
await writeJson(`${out}/planner-response.json`,result);
if (!text) throw new Error('Planner returned no usable text');
const plan = validatePlan(JSON.parse(text));
await writeJson(`${out}/plan.json`,{...plan,fingerprint,model,usage:result.usageMetadata,sources:brief.sources});
console.log(JSON.stringify(plan,null,2));
