'use client';
import {useState,useEffect,useRef} from 'react';
import type {VisualAsset} from '../lib/shots';

export async function visualRequest(url:string, options?:RequestInit) {
  const res=await fetch(url,{cache:'no-store',...options});
  const body=await res.json();
  if(!res.ok) throw new Error(body.error?.message ?? 'Could not load project visuals.');
  return body.data;
}
export function VisualLibrary({projectId}:{projectId:string}) {
  const url='/api/projects/'+projectId+'/visuals';
  const pending=useRef<{file:File;key:string}|null>(null);
  const [assets,setAssets]=useState<VisualAsset[]>([]);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{let live=true;visualRequest(url).then(v=>{if(live)setAssets(v.assets);}).catch(e=>{if(live)setMessage(e.message);});return ()=>{live=false;};},[url]);
  async function upload(file:File) {
    if(file.size>4*1024*1024){setMessage('Choose an image up to 4 MB.');return;}
    setBusy(true);setMessage('');
    try {
      if(pending.current?.file!==file) pending.current={file,key:crypto.randomUUID()};
      const asset=await visualRequest(url+'?name='+encodeURIComponent(file.name.slice(0,100)),{method:'POST',headers:{'Idempotency-Key':pending.current.key},body:file});
      pending.current=null;setAssets(list=>[...list.filter(a=>a.id!==asset.id),asset]);setMessage('Image ready for planning and preview.');
    } catch(e){setMessage((e as Error).message);} finally{setBusy(false);}
  }
  return <section className="brief-fields"><h3>Visual references</h3>
    <p className="helper">Optional. Animarth can illustrate a text-only brief in Preview. Upload images when you want specific photos, plans or screenshots included. Gemini receives resized copies.</p>
    {assets.length>0 && <div className="asset-strip">{assets.map(a=><figure key={a.id}><img alt="" src={url+'?image='+a.id}/><figcaption>{a.source ? <a href={a.source} target="_blank" rel="noreferrer">{a.name}</a> : a.name}</figcaption></figure>)}</div>}
    <label>{busy ? 'Uploading…' : 'Upload image'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy || assets.length>=8}
      onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void upload(file);}}/></label>
    <small>JPEG, PNG or WebP · 4 MB each · {assets.length}/8</small>
    {pending.current && !busy && <button type="button" onClick={()=>void upload(pending.current!.file)}>Retry upload</button>}
    {message && <p role="status">{message}</p>}
  </section>;
}
