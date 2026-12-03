import 'server-only';
import {randomUUID} from 'node:crypto';
import {ProjectError} from '../lib/projects';
import {youtubeMetadata,type PublicationView,type Channel} from '../lib/publication';
import type {DatabaseConnection} from './db/connection';
import {withDatabaseTransaction} from './db/transactions';
import {canonical} from './db/migrations';
import {owners,accessToken,seal,unseal} from './youtube-account';
import {signExportDownload} from './export-jobs';

type Record = PublicationView & {session?:string;size?:number;lease?:string;until?:Date;approvedAt:Date};
type ExportRecord = {_id:string;ownerId:string;projectId:string;state:string;mediaEpoch:number;youtube?:Record};
const exportsIn=(c:DatabaseConnection)=>c.db.collection<ExportRecord>('videoExports');
const issue=(message:string)=>new ProjectError('PUBLICATION_CONFLICT',message,409);
export function view(p:Record):PublicationView {
  return {state:p.state,channel:p.channel,metadata:p.metadata,canCancel:!p.session && !p.videoId && !p.lease,...(p.videoId?{videoId:p.videoId}:{}),...(p.message?{message:p.message}:{})};
}
export async function publication(c:DatabaseConnection,owner:string,project:string,id:string) {
  const row=await exportsIn(c).findOne({_id:id,ownerId:owner,projectId:project,state:'ready'});
  if(!row)throw issue('Choose a completed export.');
  return row.youtube ? view(row.youtube):null;
}
export async function cancelUnsent(c:DatabaseConnection,owner:string,projectId:string,id:string){
  return withDatabaseTransaction(c,async session=>{
    const changed=await exportsIn(c).updateOne({_id:id,projectId,ownerId:owner,'youtube.state':{$in:['queued','attention']},
      'youtube.session':{$exists:false},'youtube.videoId':{$exists:false},'youtube.lease':{$exists:false}},{$unset:{youtube:''}},{session});
    if(!changed.modifiedCount)throw issue('Upload has already started. Refresh its status.');
    await owners(c.db).updateOne({_id:owner,youtubeActive:id},{$unset:{youtubeActive:''}},{session});
  });
}
export async function approveYoutube(c:DatabaseConnection,owner:string,project:string,id:string,channelId:string,raw:unknown) {
  const metadata=youtubeMetadata(raw);
  return withDatabaseTransaction(c,async session=>{
    const row=await exportsIn(c).findOne({_id:id,ownerId:owner,projectId:project,state:'ready'},{session});
    if(!row)throw issue('Choose a completed export.');
    if(row.youtube){
      if(row.youtube.channel.id!==channelId || canonical(row.youtube.metadata)!==canonical(metadata))throw issue('This export already has an approved YouTube upload.');
      return view(row.youtube);
    }
    const account=await owners(c.db).findOneAndUpdate({_id:owner,'youtube.id':channelId,youtubeActive:{$exists:false}},{$set:{youtubeActive:id}},{session});
    if(!account?.youtube)throw issue('Connect the selected channel or finish its active upload first.');
    const open=await c.db.collection<{_id:string;ownerId:string;mediaEpoch:number;mediaState:string}>('projects').findOne({_id:project,ownerId:owner,mediaEpoch:row.mediaEpoch,mediaState:'open'},{session});
    if(!open)throw issue('The export media is unavailable.');
    const channel:Channel={id:channelId,name:account.youtube.name};
    const p:Record={channel,state:'queued',approvedAt:new Date(),metadata};
    await exportsIn(c).updateOne({_id:id,ownerId:owner},{$set:{youtube:p}},{session});
    return view(p);
  });
}
const transient='YouTube could not confirm the upload. Resume to check the saved session.';
function validSession(value:string|null){
  if(!value)throw issue('YouTube did not return an upload session.');
  const url=new URL(value);
  if(url.protocol!=='https:' || !['www.googleapis.com','youtube.googleapis.com'].includes(url.hostname) || url.username || url.password || url.port)throw issue('Unrecognized upload session.');
  return url.href;
}
export async function advanceYoutube(c:DatabaseConnection,id:string):Promise<boolean>{
  const lease=randomUUID();
  const row=await exportsIn(c).findOneAndUpdate({_id:id,'youtube.state':{$in:['queued','uploading','processing','attention']},
    $or:[{'youtube.lease':{$exists:false}},{'youtube.until':{$lt:new Date()}}]},
    {$set:{'youtube.lease':lease,'youtube.until':new Date(Date.now()+180000)}},{returnDocument:'after'});
  if(!row?.youtube)return false;
  const p=row.youtube,guard={_id:id,'youtube.lease':lease};
  const write=async(fields:{[key:string]:unknown})=>{
    const changed=await exportsIn(c).updateOne(guard,{$set:Object.fromEntries(Object.entries(fields).map(([k,v])=>['youtube.'+k,v]))});
    if(!changed.matchedCount)throw issue('Another worker owns this upload.');
  };
  async function finish(state:'published'|'rejected',message:string){
    await withDatabaseTransaction(c,async session=>{
      const updated=await exportsIn(c).updateOne(guard,{$set:{'youtube.state':state,'youtube.message':message}},{session});
      if(updated.matchedCount)await owners(c.db).updateOne({_id:row!.ownerId,youtubeActive:id},{$unset:{youtubeActive:''}},{session});
    });
  }
  try {
    const token=await accessToken(c.db,row.ownerId,p.channel.id);
    const auth={Authorization:'Bearer '+token};
    if(p.videoId){
      const query=new URLSearchParams({id:p.videoId,part:'status,snippet'});
      const result=await fetch('https://www.googleapis.com/youtube/v3/videos?'+query,{headers:auth,signal:AbortSignal.timeout(15000)});
      if(!result.ok)throw issue('Could not verify the uploaded video. Resume to check its status.');
      const video=(await result.json()).items?.[0];
      if(!video || video.snippet?.channelId!==p.channel.id)throw issue('Check the video and destination channel in YouTube Studio.');
      if(['failed','rejected','deleted'].includes(video.status?.uploadStatus)){await finish('rejected','YouTube rejected or removed the video.');return false;}
      if(video.status?.uploadStatus==='processed'){
        if(video.status.privacyStatus!==p.metadata.visibility)throw issue('YouTube visibility differs from the approved setting. Check YouTube Studio, then verify again.');
        await finish('published','YouTube confirmed processing, channel and visibility.');return false;
      }
      await write({state:'processing',message:'YouTube is processing the video.'});return true;
    }
    const mediaUrl=await signExportDownload(c,row.ownerId,row.projectId,id,'video');
    let session=p.session ? validSession(unseal(p.session,id)):null;
    let size=p.size ?? 0, offset=0;
    if(session){
      const probe=await fetch(session,{method:'PUT',headers:{...auth,'Content-Range':'bytes */'+size,'Content-Length':'0'},redirect:'manual',signal:AbortSignal.timeout(20000)});
      if(probe.ok){
        const video=await probe.json();
        if(!/^[\w-]{11}$/.test(video.id ?? ''))throw issue(transient);
        await write({state:'processing',videoId:video.id,message:'Upload accepted.'});return true;
      }
      if(probe.status!==308)throw issue('Upload outcome is unconfirmed. Check YouTube Studio before retrying verification.');
      const range=probe.headers.get('range');
      if(range && !/^bytes=0-\d+$/.test(range))throw issue(transient);
      offset=range?Number(range.split('-')[1])+1:0;
    }
    const media=await fetch(mediaUrl,{headers:offset ? {Range:'bytes='+offset+'-'}:{},signal:AbortSignal.timeout(75000),redirect:'error'});
    const bytes=Number(media.headers.get('content-length'));
    if(!media.ok || !media.body || !Number.isSafeInteger(bytes) || bytes<=0 || bytes>64*1024*1024 || (offset && media.status!==206) ||
      (session && bytes+offset!==size)){await media.body?.cancel();throw issue('Export media could not be read.');}
    size=offset+bytes;
    if(!session){
      const start=await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status&notifySubscribers=false',{method:'POST',
        headers:{...auth,'Content-Type':'application/json','X-Upload-Content-Length':String(size),'X-Upload-Content-Type':'video/mp4'},signal:AbortSignal.timeout(20000),
        body:JSON.stringify({snippet:{title:p.metadata.title,description:p.metadata.description,categoryId:'27'},status:{privacyStatus:p.metadata.visibility,selfDeclaredMadeForKids:p.metadata.madeForKids,containsSyntheticMedia:p.metadata.synthetic}})});
      if(!start.ok){await media.body.cancel();throw issue('YouTube declined the upload setup. Check API access and channel authorization.');}
      session=validSession(start.headers.get('location'));
      await write({session:seal(session,id),size,state:'uploading',message:'Sending approved MP4.'});
    }
    const options:RequestInit & {duplex:'half'}={method:'PUT',headers:{...auth,'Content-Type':'video/mp4','Content-Length':String(bytes),'Content-Range':'bytes '+offset+'-'+(size-1)+'/'+size},body:media.body,duplex:'half',redirect:'manual',signal:AbortSignal.timeout(75000)};
    const sent=await fetch(session,options);
    if(sent.status===308)return true;
    if(!sent.ok)throw issue(transient);
    const result=await sent.json();
    if(!/^[\w-]{11}$/.test(result.id ?? ''))throw issue(transient);
    await write({state:'processing',videoId:result.id,message:'Upload accepted. Waiting for processing.'});return true;
  } catch(error){
    await write({state:'attention',message:error instanceof ProjectError ? error.message : transient});return false;
  } finally {await exportsIn(c).updateOne(guard,{$unset:{'youtube.lease':'','youtube.until':''}});}
}
