import 'server-only';
import {createCipheriv,createDecipheriv,createHash,hkdfSync,randomBytes} from 'node:crypto';
import {getSessionCookie} from 'better-auth/cookies';
import type {Db} from 'mongodb';
import type {Channel} from '../lib/publication';
import {ProjectError} from '../lib/projects';

type Account = {_id:string;youtube?:Channel & {refresh:string};youtubePending?:{state:string;session:string;verifier:string;expires:Date};youtubeActive?:string};
export const owners=(db:Db)=>db.collection<Account>('owners');
const scopes=['https://www.googleapis.com/auth/youtube.upload','https://www.googleapis.com/auth/youtube.readonly'];
const digest=(value:string)=>createHash('sha256').update(value).digest('base64url');
const callback=()=>new URL('/api/connections/youtube/callback',process.env.BETTER_AUTH_URL!).href;
function key(){return Buffer.from(hkdfSync('sha256',process.env.BETTER_AUTH_SECRET!,'animarth-social-v1','youtube',32));}
export function seal(text:string,context:string){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);
  cipher.setAAD(Buffer.from(context));
  const body=Buffer.concat([cipher.update(text,'utf8'),cipher.final()]);
  return [iv,cipher.getAuthTag(),body].map(b=>b.toString('base64url')).join('.');
}
export function unseal(text:string,context:string){
  const [iv,tag,data]=text.split('.').map(v=>Buffer.from(v,'base64url'));
  const cipher=createDecipheriv('aes-256-gcm',key(),iv);
  cipher.setAAD(Buffer.from(context));cipher.setAuthTag(tag);
  return Buffer.concat([cipher.update(data),cipher.final()]).toString('utf8');
}
export async function beginYoutube(db:Db,owner:string,headers:Headers){
  const state=randomBytes(32).toString('base64url'),verifier=randomBytes(40).toString('base64url');
  const session=getSessionCookie(headers);
  if(!session) throw new ProjectError('UNAUTHENTICATED','Sign in again.',401);
  const changed=await owners(db).updateOne({_id:owner},{$set:{youtubePending:{state:digest(state),session:digest(session),verifier,expires:new Date(Date.now()+600000)}}});
  if(!changed.matchedCount) throw new ProjectError('PUBLICATION_ACTIVE','Finish the current upload first.',409);
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search=new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID!,redirect_uri:callback(),response_type:'code',scope:scopes.join(' '),
    state,code_challenge:digest(verifier),code_challenge_method:'S256',access_type:'offline',prompt:'consent select_account'}).toString();
  return url.href;
}
async function googleToken(fields:Record<string,string>){
  const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({...fields,client_id:process.env.GOOGLE_CLIENT_ID!,client_secret:process.env.GOOGLE_CLIENT_SECRET!}),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw new ProjectError('RECONNECT','Google authorization expired or was declined. Reconnect the same channel in Settings.',409);
  return await response.json() as {access_token:string;refresh_token?:string;scope?:string};
}
export async function finishYoutube(db:Db,owner:string,headers:Headers,url:URL){
  const session=getSessionCookie(headers),state=url.searchParams.get('state'),code=url.searchParams.get('code');
  if(!state || !session)throw new Error('Missing authorization');
  const prior=await owners(db).findOneAndUpdate({_id:owner,'youtubePending.state':digest(state),'youtubePending.session':digest(session),'youtubePending.expires':{$gt:new Date()}},{$unset:{youtubePending:''}});
  if(!prior?.youtubePending || !code)throw new Error('Invalid authorization');
  const token=await googleToken({code,redirect_uri:callback(),grant_type:'authorization_code',code_verifier:prior.youtubePending.verifier});
  if(!token.refresh_token || !scopes.every(s=>token.scope?.split(' ').includes(s)))throw new Error('Missing grant');
  const res=await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',{headers:{Authorization:'Bearer '+token.access_token},signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw new Error('Enable YouTube Data API v3');
  const channel=(await res.json()).items?.[0];
  if(!channel?.id || !channel.snippet?.title)throw new Error('Channel unavailable');
  const saved=await owners(db).updateOne({_id:owner,$or:[{youtubeActive:{$exists:false}},{'youtube.id':channel.id}]},{$set:{youtube:{id:channel.id,name:channel.snippet.title,refresh:seal(token.refresh_token,owner+'/'+channel.id)}}});
  if(!saved.matchedCount)throw new Error('Active publication');
}
export async function accessToken(db:Db,owner:string,channel:string){
  const item=await owners(db).findOne({_id:owner,'youtube.id':channel});
  if(!item?.youtube)throw new ProjectError('RECONNECT','Reconnect the approved YouTube channel.',409);
  return (await googleToken({grant_type:'refresh_token',refresh_token:unseal(item.youtube.refresh,owner+'/'+channel)})).access_token;
}
