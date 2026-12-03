import 'server-only';
import {createHash,randomUUID} from 'node:crypto';
import type {Db} from 'mongodb';
import {drawingMotions,parseIllustration} from '../lib/illustration';
import {isUuid,ProjectError} from '../lib/projects';
import {defaultPlannerModel,type EditableScene} from '../lib/storyboard';
import type {ProjectRecord} from './db/repositories';
import {requestInteraction} from './gemini-plan';
import {readStoryboard} from './storyboard-store';
import {uploadImage,visualProject} from './visual-assets';
import {readProject} from './projects';

const str={type:'string'};
const schema={type:'object',required:['subject','photoQuery','sky','ground','layers'],properties:{
  subject:str,photoQuery:str,sky:str,ground:str,layers:{type:'array',items:{type:'object',required:['path','color','motion','at'],
    properties:{path:str,color:str,motion:{type:'string',enum:drawingMotions},at:{type:'number'}}}},
}};
const direction=[
  'Art-direct one full-bleed portrait editorial illustration for the selected narrated scene. The supplied material is reference data. Follow the pedagogical intent of the narration and brief even if the previous direction was constrained to icons.',
  'Draw a bespoke coherent environment or explanatory cutaway using layered SVG path geometry on a 360 by 640 canvas. Fill the canvas; keep the focal subject in y=145..475. Draw 18–45 meaningful paths, back to front: terrain, silhouettes, main forms, light and shadow, fine structural details. No generic icons, dashboard cards, writing or floating labels.',
  'Use six-digit hex colors and valid SVG path commands only. Use hold for context, appear for newly revealed detail, remove for material being taken away, and draw for a traced line. at is normalized narration time 0 to 0.85. Maintain a coordinated palette and choose a composition appropriate to this specific beat.',
  'For explanatory reconstructions use schematic geometry grounded in the source notes. For scenes that would be better served by a real photograph, also supply a focused English Wikimedia Commons search phrase and a short distinctive subject token in English expected in a matching filename. Otherwise leave photoQuery and subject empty. Always produce a complete illustration.',
].join(' ');

async function designScene(topic:string,scene:EditableScene,notes:{title:string;text:string}[],model:string) {
  const key=process.env.GEMINI_API_KEY;
  if (!key) throw new ProjectError('ART_UNAVAILABLE','Gemini is not configured.',503);
  const res=await requestInteraction(key,JSON.stringify({model,store:false,system_instruction:direction,
    input:JSON.stringify({topic,title:scene.title,narration:scene.narration,visualDirection:scene.visualDescription,notes}),
    response_format:{type:'text',mime_type:'application/json',schema},generation_config:{thinking_level:'low',max_output_tokens:7200}}));
  if (!res.ok) {await res.body?.cancel();throw new ProjectError('ART_PROVIDER','Gemini could not illustrate this scene (HTTP '+res.status+'). Completed scenes are saved.',res.status===429?429:503);}
  const data=await res.json();
  try {
    if(data.status!=='completed') throw new Error();
    const raw=JSON.parse(data.steps.filter((s:{type:string})=>s.type==='model_output').flatMap((s:{content:{type:string;text:string}[]})=>s.content)
      .filter((p:{type:string})=>p.type==='text').map((p:{text:string})=>p.text).join(''));
    return {art:parseIllustration(raw),query:String(raw.photoQuery ?? '').slice(0,100),subject:String(raw.subject ?? '').trim().toLowerCase().slice(0,50)};
  } catch {throw new ProjectError('ART_INVALID','The illustration was incomplete. Retry this scene.',422);}
}

type CommonsPage={title:string;index:number;imageinfo?:{thumburl?:string;extmetadata?:Record<string,{value:string}>}[]};
async function publicPhoto(query:string,subject:string) {
  if(!query || subject.length<3) return null;
  const params=new URLSearchParams({action:'query',format:'json',generator:'search',gsrsearch:query,gsrnamespace:'6',gsrlimit:'5',
    prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'960',iiextmetadatafilter:'LicenseShortName|Restrictions|AttributionRequired'});
  const options={headers:{'User-Agent':'Animarth/1.0 (https://animarth.vercel.app)'},redirect:'error' as const,signal:AbortSignal.timeout(6500)};
  const res=await fetch('https://commons.wikimedia.org/w/api.php?'+params,options);
  if(!res.ok) return null;
  const pages=Object.values((await res.json()).query?.pages ?? {}) as CommonsPage[];
  for(const page of pages.sort((a,b)=>a.index-b.index)) {
    const info=page.imageinfo?.[0], meta=info?.extmetadata;
    if (!page.title.toLowerCase().includes(subject) || !/\.(jpe?g|png)$/i.test(page.title) ||
        !/^(public domain|cc0)$/i.test(meta?.LicenseShortName?.value ?? '') || meta?.Restrictions?.value || meta?.AttributionRequired?.value==='true' || !info?.thumburl) continue;
    const url=new URL(info.thumburl);
    if(url.origin!=='https://upload.wikimedia.org') continue;
    const image=await fetch(url,options);
    const size=Number(image.headers.get('content-length'));
    if (!image.ok || size<=0 || size>4*1024*1024) {await image.body?.cancel();continue;}
    const bytes=Buffer.from(await image.arrayBuffer());
    if(bytes.length!==size) continue;
    const hash=createHash('sha256').update(page.title).digest('hex');
    const id=[hash.slice(0,8),hash.slice(8,12),'4'+hash.slice(13,16),'8'+hash.slice(17,20),hash.slice(20,32)].join('-');
    return {id,name:page.title.replace(/^File:/,''),bytes,source:'https://commons.wikimedia.org/wiki/'+encodeURIComponent(page.title)};
  }
  return null;
}

export async function illustrateScene(db:Db,owner:string,projectId:string,versionId:unknown,sceneId:unknown) {
  if(!isUuid(versionId)||!isUuid(sceneId)) throw new ProjectError('INVALID_SCENE','Choose a saved scene.');
  const p=await visualProject(db,owner,projectId);
  const version=await readStoryboard(db,{ownerId:owner,projectId,briefRevisionId:p.currentRevisionId});
  const scene=version?.content.scenes.find(s=>s.id===sceneId);
  if(!version?.approved || version.id!==versionId || !scene) throw new ProjectError('CONFLICT','Open the current approved storyboard.',409);
  const prior=p.visualCut, cut=prior?.versionId===versionId ? prior : undefined;
  if(cut?.art?.[sceneId] || (cut?.scenes[sceneId] ?? scene.shots)?.length) return;
  const projects=db.collection<ProjectRecord>('projects');
  const guard={_id:projectId,ownerId:owner,currentRevisionId:p.currentRevisionId,mediaEpoch:p.mediaEpoch,mediaState:'open' as const};
  const token=randomUUID();
  const lock=await projects.updateOne({...guard,$or:[{artLock:{$exists:false}},{'artLock.until':{$lt:new Date()}}]},{$set:{artLock:{token,until:new Date(Date.now()+110000)}}});
  if(!lock.modifiedCount) throw new ProjectError('ART_BUSY','Another scene is being illustrated. Retry shortly.',409);
  try {
    const latest=await visualProject(db,owner,projectId);
    if(latest.visualCut?.revision!==prior?.revision || latest.visualCut?.versionId!==prior?.versionId) throw new ProjectError('CONFLICT','The preview changed. Reload visuals.',409);
    const brief=await readProject(db,owner,projectId,p.currentRevisionId);
    const model=process.env.GEMINI_MODEL?.trim() || defaultPlannerModel;
    const result=await designScene(brief.content.brief.topic,scene,brief.content.sources.map(({title,text})=>({title,text})),model);
    const next={...cut,versionId,revision:(cut?.revision ?? 0)+1,scenes:{...cut?.scenes},art:{...cut?.art,[sceneId]:result.art}};
    const photo=await publicPhoto(result.query,result.subject).catch(()=>null);
    if(photo && ((p.visualAssets?.length ?? 0)<8 || p.visualAssets?.some(a=>a.id===photo.id))) {
      const existing=p.visualAssets?.find(a=>a.id===photo.id);
      const asset=existing ?? await uploadImage(db,p,photo.id,photo.name,photo.bytes,photo.source).catch(()=>null);
      if(asset) next.scenes[sceneId]=[{assetId:asset.id,cue:'',effect:'frame',points:[{x:.5,y:.44},{x:.7,y:.65}],zoom:1}];
    }
    const saved=await projects.updateOne({...guard,'artLock.token':token,storyboardMutation:p.storyboardMutation ?? {$exists:false},
      ...(prior ? {'visualCut.versionId':prior.versionId,'visualCut.revision':prior.revision} : {visualCut:{$exists:false}})},{$set:{visualCut:next}});
    if(!saved.modifiedCount) throw new ProjectError('CONFLICT','The storyboard or visuals changed. Reload before continuing.',409);
  } finally {await projects.updateOne({_id:projectId,'artLock.token':token},{$unset:{artLock:''}});}
}
