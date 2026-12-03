import {getDatabase} from '../../../../server/db/server';
import {handle,mutation,response} from '../../../../server/project-http';
import {beginYoutube,owners} from '../../../../server/youtube-account';
import {ProjectError} from '../../../../lib/projects';

export async function GET(request:Request){return handle(request,async owner=>{
  const row=await owners((await getDatabase()).db).findOne({_id:owner},{projection:{'youtube.id':1,'youtube.name':1,youtubeActive:1}});
  return response({channel:row?.youtube ? {id:row.youtube.id,name:row.youtube.name}:null,active:Boolean(row?.youtubeActive)});
});}
export async function POST(request:Request){return handle(request,async owner=>{
  await mutation(request);
  return response({url:await beginYoutube((await getDatabase()).db,owner,request.headers)});
});}
export async function DELETE(request:Request){return handle(request,async owner=>{
  await mutation(request);
  const row=await owners((await getDatabase()).db).updateOne({_id:owner,youtubeActive:{$exists:false}},{$unset:{youtube:'',youtubePending:''}});
  if(!row.matchedCount)throw new ProjectError('PUBLICATION_ACTIVE','An upload still uses this connection.',409);
  return response({disconnected:true});
});}
