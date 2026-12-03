'use client';
import {useEffect,useState} from 'react';
import type {Channel} from '../lib/publication';
import {Button} from './ui';

export async function api<T>(url:string,method='GET',body?:unknown):Promise<T>{
  const result=await fetch(url,{method,cache:'no-store',...(body===undefined?{}:{headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},body:JSON.stringify(body)})});
  let payload;
  try{payload=await result.json();}catch{throw new Error('Request interrupted. Refresh to check the saved state.');}
  if(!result.ok)throw new Error(payload.error?.message ?? 'Request failed.');
  return payload.data;
}
export function YoutubeConnect(){
  const [channel,setChannel]=useState<Channel|null>(null),[busy,setBusy]=useState(true),[active,setActive]=useState(false),[error,setError]=useState('');
  const url='/api/connections/youtube';
  useEffect(()=>{let live=true;
    api<{channel:Channel|null;active:boolean}>(url).then(data=>{if(live){setChannel(data.channel);setActive(data.active);}}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setBusy(false);});
    if(new URLSearchParams(location.search).get('youtube')==='failed')setError('Google connection did not finish. Check the callback URL, enabled YouTube Data API and channel permissions, then reconnect.');
    return ()=>{live=false;};
  },[]);
  async function connect(remove:boolean){
    setBusy(true);setError('');
    try{
      if(remove){await api(url,'DELETE',{});setChannel(null);}
      else {const result=await api<{url:string}>(url,'POST',{});location.assign(result.url);}
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  return <><h2>YouTube channel</h2><p>{channel?channel.name:'Connect the channel where you want to upload finished videos.'}</p>
    <Button disabled={busy} onClick={()=>void connect(false)}>{channel?'Reconnect channel':'Connect YouTube'}</Button>
    {channel && <Button variant="ghost" disabled={busy || active} onClick={()=>void connect(true)}>Remove from workspace</Button>}
    {error && <p role="alert">{error}</p>}
  </>;
}
