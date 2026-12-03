import {getDatabase} from '../../../../../server/db/server';
import {handle} from '../../../../../server/project-http';
import {finishYoutube} from '../../../../../server/youtube-account';
export async function GET(request:Request){return handle(request,async owner=>{
  const url=new URL('/settings',process.env.BETTER_AUTH_URL!);
  try {await finishYoutube((await getDatabase()).db,owner,request.headers,new URL(request.url));url.searchParams.set('youtube','connected');}
  catch {url.searchParams.set('youtube','failed');}
  return Response.redirect(url,303);
});}
