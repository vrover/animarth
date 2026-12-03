import {start} from 'workflow/api';
import {handle,mutation,requireId,response} from '../../../../../../server/project-http';
import {getDatabase} from '../../../../../../server/db/server';
import {publication,approveYoutube,cancelUnsent} from '../../../../../../server/youtube-publish';
import {ProjectError,isUuid,object} from '../../../../../../lib/projects';
import {publishYoutube} from '../../../../../../workflows/publish-youtube';
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context){return handle(request,async owner=>{
  const {id}=await params,job=new URL(request.url).searchParams.get('export') ?? '';
  requireId(id);requireId(job);
  return response(await publication(await getDatabase(),owner,id,job));
});}
export async function DELETE(request:Request,{params}:Context){return handle(request,async owner=>{
  const {id}=await params;requireId(id);
  const input=object((await mutation(request)).body,['exportId']);
  if(!isUuid(input.exportId))throw new ProjectError('INVALID_PUBLICATION','Invalid export.');
  await cancelUnsent(await getDatabase(),owner,id,input.exportId);
  return response({cancelled:true});
});}
export async function POST(request:Request,{params}:Context){return handle(request,async owner=>{
  const {id}=await params;requireId(id);
  const input=object((await mutation(request)).body,['exportId','channelId','metadata','reviewed','resume']);
  if(!isUuid(input.exportId))throw new ProjectError('INVALID_PUBLICATION','Select a ready export.');
  const c=await getDatabase();
  const p=input.resume===true ? await publication(c,owner,id,input.exportId) :
    input.reviewed===true && typeof input.channelId==='string' ? await approveYoutube(c,owner,id,input.exportId,input.channelId,input.metadata) : null;
  if(!p)throw new ProjectError('INVALID_PUBLICATION','Explicitly approve the export and its destination.');
  if(!['published','rejected'].includes(p.state))await start(publishYoutube,[input.exportId]);
  return response(p,202);
});}
