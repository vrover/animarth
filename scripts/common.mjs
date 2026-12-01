import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
export const out = 'artifacts/sample';
export const readJson = async path => JSON.parse(await readFile(path,'utf8'));
export const writeJson = async (path,value) => {await mkdir(path.slice(0,path.lastIndexOf('/')),{recursive:true}); await writeFile(path,JSON.stringify(value,null,2)+'\n');};
export const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export async function providerJson(url, options) {
  const response = await fetch(url, {...options,signal:AbortSignal.timeout(120000)});
  const result = await response.json();
  if (!response.ok) {
    const code = result.detail?.status ?? result.error?.status ?? 'unknown';
    throw new Error(`Provider HTTP ${response.status} (${code}). No automatic generation retry was made.`);
  }
  return result;
}
export function validatePlan(plan) {
  if (plan.schemaVersion !== 1 || plan.language !== 'hi-IN' || plan.theme !== 'agriculture') throw new Error('Invalid plan version/language/theme');
  if (!Array.isArray(plan.scenes) || plan.scenes.length !== 5) throw new Error('Expected five scenes');
  for (const s of plan.scenes) {
    if (!['hero','steps','diagram'].includes(s.layout)) throw new Error('Unsupported layout');
    for (const [key,max] of [['title',55],['eyebrow',30],['narration',420]]) {
      if (typeof s[key] !== 'string' || !s[key].trim() || s[key].length > max) throw new Error(`Invalid ${key}`);
    }
    if (!Array.isArray(s.labels) || s.labels.length !== 3 || s.labels.some(x=>typeof x!=='string'||x.length>32||!x.trim())) throw new Error('Expected three short labels');
  }
  const narration = plan.scenes.map(s=>s.narration).join('\n');
  if (narration.length > 1800) throw new Error('Narration exceeds sample character budget');
  return plan;
}
