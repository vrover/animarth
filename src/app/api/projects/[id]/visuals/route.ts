import {handle, mutation, requireId, response} from '../../../../../server/project-http';
import {getDatabase} from '../../../../../server/db/server';
import {imageUrl, saveCut, uploadImage, visualProject} from '../../../../../server/visual-assets';
import {isUuid, object, ProjectError} from '../../../../../lib/projects';

type Context={params:Promise<{id:string}>};
export async function GET(request: Request,{params}:Context) {
  return handle(request,async owner=>{
    const {id}=await params; requireId(id);
    const p=await visualProject((await getDatabase()).db,owner,id);
    const image=new URL(request.url).searchParams.get('image');
    if (image) {
      requireId(image);
      const r=await fetch(await imageUrl(p,image),{signal:AbortSignal.timeout(15000)});
      if (!r.ok) throw new Error('Image unavailable');
      return new Response(r.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store'}});
    }
    return response({assets:p.visualAssets ?? [],cut:p.visualCut ?? null});
  });
}
export async function PATCH(request: Request,{params}:Context) {
  return handle(request,async owner=>{
    const {id}=await params; requireId(id);
    const {body}=await mutation(request);
    const {db}=await getDatabase();
    return response(await saveCut(db,await visualProject(db,owner,id),object(body,['versionId','sceneId','revision','shots'])));
  });
}
export async function POST(request: Request,{params}:Context) {
  return handle(request,async owner=>{
    if (request.headers.get('origin')!==new URL(process.env.BETTER_AUTH_URL!).origin) throw new ProjectError('ORIGIN_REJECTED','Upload from the application.',403);
    const {id}=await params; requireId(id);
    const key=request.headers.get('idempotency-key');
    const name=new URL(request.url).searchParams.get('name')?.trim();
    if (!isUuid(key) || !name || name.length>100) throw new ProjectError('INVALID_IMAGE','Provide an image name up to 100 characters.');
    const {db}=await getDatabase();
    const p=await visualProject(db,owner,id);
    const reader=request.body?.getReader();
    if (!reader) throw new ProjectError('INVALID_IMAGE','Choose an image.');
    let size=0; const chunks:Uint8Array[]=[];
    try {while(true) {
      const {done,value}=await reader.read(); if(done) break;
      size+=value.length;
      if(size>4*1024*1024) {await reader.cancel();throw new ProjectError('IMAGE_TOO_LARGE','Maximum upload is 4 MB.',413);}
      chunks.push(value);
    }} finally {reader.releaseLock();}
    return response(await uploadImage(db,p,key,name,Buffer.concat(chunks)),201);
  });
}
