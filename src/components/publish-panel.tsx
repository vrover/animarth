'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import type {ExportItem} from '../lib/video-export';
import type {Channel,PublicationView,YoutubeMetadata} from '../lib/publication';
import {api} from './youtube-connect';
import {Button} from './ui';

export function PublishPanel({projectId,title,exports}:{projectId:string;title:string;exports:ExportItem[]}){
  const [selected,setSelected]=useState('');
  const id=exports.some(e=>e.id===selected)?selected:exports[0]?.id;
  return <section id="stage-publish" className="panel brief-fields"><h2>Publish to YouTube</h2>
    {id ? <><label>Finished MP4<select value={id} onChange={e=>setSelected(e.target.value)}>{exports.map(e=><option key={e.id} value={e.id}>Storyboard v{e.storyboardVersion} · {new Date(e.createdAt).toLocaleString()}</option>)}</select></label>
    <UploadForm key={id} id={id} projectId={projectId} title={title}/></> : <p>Complete an MP4 export to publish it.</p>}
  </section>;
}
function UploadForm({id,projectId,title:initial}:{id:string;projectId:string;title:string}){
  const url='/api/projects/'+projectId+'/publications/youtube';
  const [channel,setChannel]=useState<Channel|null>(null),[record,setRecord]=useState<PublicationView|null>(null);
  const [title,setTitle]=useState(initial.slice(0,84)+' · elevenlabs.io'),[description,setDescription]=useState(''),[visibility,setVisibility]=useState<YoutubeMetadata['visibility']>('private');
  const [kids,setKids]=useState(''),[synthetic,setSynthetic]=useState(''),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[refresh,setRefresh]=useState(0);
  useEffect(()=>{let live=true,timer:ReturnType<typeof setTimeout>;
    api<{channel:Channel|null}>('/api/connections/youtube')
      .then(account=>{if(live)setChannel(account.channel);})
      .catch(e=>{if(live)setError(e.message);});
    async function load(){
      try {
        const p=await api<PublicationView|null>(url+'?export='+id);
        if(!live)return;setRecord(p);setLoaded(true);
        if(p && ['queued','uploading','processing'].includes(p.state))timer=setTimeout(load,5000);
      } catch(e){if(live)setError((e as Error).message);}
    }
    void load();return ()=>{live=false;clearTimeout(timer);};
  },[url,id,refresh]);
  async function cancel(){
    setBusy(true);setError('');
    try {await api(url,'DELETE',{exportId:id});setRecord(null);setRefresh(n=>n+1);}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function send(resume:boolean){
    setBusy(true);setError('');
    try {
      const body=resume ? {exportId:id,resume:true} : {exportId:id,channelId:channel?.id,reviewed:true,metadata:{title,description,visibility,madeForKids:kids==='yes',synthetic:synthetic==='yes'}};
      const p=await api<PublicationView>(url,'POST',body);setRecord(p);setRefresh(n=>n+1);
    }catch(e){setError((e as Error).message);setRefresh(n=>n+1);}finally{setBusy(false);}
  }
  return <>
    <a href={'/api/projects/'+projectId+'/exports/download?job='+id+'&file=video'}>Download this MP4 for review</a>
    {error && <p role="alert">{error} <Button variant="ghost" onClick={()=>setRefresh(n=>n+1)}>Refresh</Button></p>}
    {!loaded ? <p>Loading channel and upload status…</p> : record ? <>
      <h3>{record.metadata.title}</h3><p>{record.channel.name} · {record.metadata.visibility} · {record.state}</p>
      {record.message && <p role="status">{record.message}</p>}
      {record.canCancel && <Button disabled={busy} variant="ghost" onClick={()=>void cancel()}>Cancel unsent upload</Button>}
      {record.videoId && <a href={'https://www.youtube.com/watch?v='+record.videoId} target="_blank" rel="noreferrer">View on YouTube</a>}
      {!['published','rejected'].includes(record.state) && <Button disabled={busy} variant="secondary" onClick={()=>void send(true)}>Resume or verify upload</Button>}
    </> : !channel ? <Link href="/settings">Connect a YouTube channel in Settings</Link> : <fieldset className="brief-fields" disabled={busy}>
      <p>Destination · {channel.name}</p>
      <label>Title<input value={title} maxLength={100} onChange={e=>setTitle(e.target.value)}/></label>
      <label>Description and credits<textarea value={description} maxLength={5000} onChange={e=>setDescription(e.target.value)}/></label>
      <label>Visibility<select value={visibility} onChange={e=>setVisibility(e.target.value as YoutubeMetadata['visibility'])}>{['private','unlisted','public'].map(v=><option key={v}>{v}</option>)}</select></label>
      <label>Made for kids?<select value={kids} onChange={e=>setKids(e.target.value)}><option value="">Select audience</option><option value="yes">Yes</option><option value="no">No</option></select></label>
      <label>Contains realistic altered or synthetic content?<select value={synthetic} onChange={e=>setSynthetic(e.target.value)}><option value="">Select disclosure</option><option value="yes">Yes</option><option value="no">No</option></select></label>
      <Button disabled={!title.trim() || !kids || !synthetic} onClick={()=>void send(false)}>Approve {visibility} upload to YouTube</Button>
    </fieldset>}
  </>;
}
