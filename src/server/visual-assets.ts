import 'server-only';
import type {Db} from 'mongodb';
import sharp from 'sharp';
import {isUuid, ProjectError} from '../lib/projects';
import {parseShots, type Shot, type VisualAsset} from '../lib/shots';
import type {ProjectRecord} from './db/repositories';
import {readStoryboard} from './storyboard-store';
import {createR2Storage} from './storage/r2';

export async function visualProject(db: Db, ownerId: string, id: string) {
  const p = await db.collection<ProjectRecord>('projects').findOne({_id:id, ownerId, mediaState:'open'});
  if (!p) throw new ProjectError('NOT_FOUND','Project media unavailable.',404);
  return p;
}
const imageRef = (p: ProjectRecord, id: string) => ({ownerId:p.ownerId, projectId:p._id, mediaEpoch:p.mediaEpoch, assetId:id, kind:'image' as const});
export async function imageUrl(p: ProjectRecord, id: string) {
  if (!p.visualAssets?.some(a=>a.id===id)) throw new ProjectError('NOT_FOUND','Image unavailable.',404);
  const storage=createR2Storage();
  try {return await storage.signRead(imageRef(p,id),120);} finally {storage.close();}
}
export async function uploadImage(db: Db, p: ProjectRecord, id: string, name: string, bytes: Buffer, sourceUrl?:string) {
  const limit = () => new ProjectError('IMAGE_LIMIT','Use up to eight images per project.');
  let encoded;
  try {
    const source=sharp(bytes,{limitInputPixels:36_000_000});
    const meta=await source.metadata();
    if (!['jpeg','png','webp'].includes(meta.format ?? '') || (meta.pages ?? 1)>1) throw new Error();
    encoded=await source.rotate().resize({width:2048,height:2048,fit:'inside',withoutEnlargement:true}).flatten({background:'white'}).jpeg({quality:85}).toBuffer({resolveWithObject:true});
  } catch {throw new ProjectError('INVALID_IMAGE','Choose a still PNG, JPEG or WebP under 36 megapixels.');}
  const asset: VisualAsset={id,name,...(sourceUrl ? {source:sourceUrl} : {}),width:encoded.info.width,height:encoded.info.height};
  const existing=p.visualAssets?.find(a=>a.id===id);
  if (!existing && (p.visualAssets?.length ?? 0)>=8) throw limit();
  const storage=createR2Storage();
  try {
    await storage.upload(imageRef(p,id),encoded.data);
    if (existing) return existing;
    const guard={_id:p._id,ownerId:p.ownerId,mediaEpoch:p.mediaEpoch,mediaState:'open' as const};
    const projects=db.collection<ProjectRecord>('projects');
    const write=await projects.updateOne({...guard,'visualAssets.id':{$ne:id},'visualAssets.7':{$exists:false}},{$push:{visualAssets:asset}});
    if (write.matchedCount) return asset;
    const added=(await projects.findOne(guard))?.visualAssets?.find(a=>a.id===id);
    if (added) return added;
    await storage.remove(imageRef(p,id));
    throw limit();
  } finally {storage.close();}
}
export async function planningImages(db: Db, owner: string, project: string) {
  const p=await visualProject(db,owner,project);
  return Promise.all((p.visualAssets ?? []).map(async asset=>{
    const res=await fetch(await imageUrl(p,asset.id),{signal:AbortSignal.timeout(15000)});
    if (!res.ok) throw new Error('Could not load a planning image.');
    const thumb=await sharp(Buffer.from(await res.arrayBuffer())).resize({width:720,height:720,fit:'inside',withoutEnlargement:true}).jpeg({quality:75}).toBuffer();
    return {id:asset.id,name:asset.name,data:thumb.toString('base64')};
  }));
}
export async function saveCut(db: Db, p: ProjectRecord, body: Record<string, unknown>) {
  const {versionId,revision,sceneId}=body;
  if (!isUuid(versionId) || !isUuid(sceneId) || !Number.isSafeInteger(revision)) throw new ProjectError('INVALID_SHOTS','Invalid shot edit.');
  const version=await readStoryboard(db,{ownerId:p.ownerId,projectId:p._id,briefRevisionId:p.currentRevisionId});
  if (!version?.approved || version.id!==versionId || !version.content.scenes.some(s=>s.id===sceneId)) throw new ProjectError('CONFLICT','Reload the approved storyboard.',409);
  const shots=parseShots(body.shots,new Set(p.visualAssets?.map(a=>a.id)));
  const prior=p.visualCut;
  const scenes: Record<string,Shot[]>=prior?.versionId===versionId ? {...prior.scenes} : {};
  const current=prior?.versionId===versionId ? prior.revision : 0;
  const conflict=()=>new ProjectError('CONFLICT','Visuals changed in another tab. Reload before editing.',409);
  if (revision!==current) {
    if ((revision as number)+1===current && JSON.stringify(scenes[sceneId])===JSON.stringify(shots)) return prior!;
    throw conflict();
  }
  scenes[sceneId]=shots;
  const cut={...(prior?.versionId===versionId ? prior : {}),versionId,revision:current+1,scenes};
  const changed=await db.collection<ProjectRecord>('projects').updateOne({_id:p._id,ownerId:p.ownerId,currentRevisionId:p.currentRevisionId,mediaEpoch:p.mediaEpoch,mediaState:'open',
    storyboardMutation:p.storyboardMutation ?? {$exists:false},...(prior ? {'visualCut.versionId':prior.versionId,'visualCut.revision':prior.revision} : {visualCut:{$exists:false}})},{$set:{visualCut:cut}});
  if (!changed.matchedCount) throw conflict();
  return cut;
}
