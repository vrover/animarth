'use client';

import {Player, type PlayerRef} from '@remotion/player';
import {useEffect, useMemo, useRef, useState} from 'react';
import {buildPreviewTimeline, previewFps, previewWidth, previewHeight} from '../lib/preview';
import type {NarrationStatus} from '../lib/narration';
import type {StoryboardRevision} from '../lib/storyboard';
import {maxExportFrames, reviewFor, type ExportReview} from '../lib/video-export';
import {StoryboardPreviewComposition} from '../video/storyboard-preview';
import type {Shot,VisualAsset,VisualCut} from '../lib/shots';
import {ShotEditor} from './shot-editor';
import {visualRequest} from './visual-library';
import {Button} from './ui';

function measure(src: string, signal: AbortSignal) {
  return new Promise<number>((resolve, reject) => {
    const audio = new Audio();
    const timeout = setTimeout(fail, 15_000);
    function cleanup() {
      clearTimeout(timeout);
      signal.removeEventListener('abort', fail);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.removeAttribute('src');
      audio.load();
    }
    function fail() {cleanup(); reject(new Error('Could not read the scene audio duration.'));}
    audio.onloadedmetadata = () => {
      const duration = audio.duration;
      cleanup();
      resolve(duration);
    };
    audio.onerror = fail;
    signal.addEventListener('abort', fail, {once: true});
    if (signal.aborted) {fail(); return;}
    audio.preload = 'metadata';
    audio.src = src;
    audio.load();
  });
}

export function AnimatedPreview({version, job, baseUrl, visible, stale, seekRequest, onReview,onVisualChange}: {
  version: StoryboardRevision; job: NarrationStatus; baseUrl: string; visible: boolean; stale: boolean;
  seekRequest: {sceneId: string} | null;
  onVisualChange:()=>void;
  onReview: (review: ExportReview) => void;
}) {
  const visualUrl=baseUrl.replace(/\/narration$/, '/visuals');
  const [library,setLibrary]=useState<{assets:VisualAsset[];cut:VisualCut|null}|null>(null);
  const [visualError,setVisualError]=useState('');
  const [refreshImages,refresh]=useState(0);
  const [saving,setSaving]=useState(false);
  const [selected,setSelected]=useState(version.content.scenes[0].id);
  const [edits,setEdits]=useState<Shot[]|null>(null);
  useEffect(()=>{
    if (!visible) return;
    let live=true;
    setLibrary(null);
    visualRequest(visualUrl).then(v=>{if(live){setLibrary(v);setVisualError('');}}).catch(e=>{if(live)setVisualError(e.message);});
    return ()=>{live=false;};
  },[visible,visualUrl,refreshImages]);
  const cut=library?.cut?.versionId===version.id ? library.cut : null;
  const scenes=useMemo(()=>version.content.scenes.map(s=>({...s,art:cut?.art?.[s.id],shots:s.id===selected && edits!==null ? edits : cut?.scenes[s.id] ?? s.shots})),[version.content.scenes,selected,edits,cut]);
  const missingArt=scenes.filter(s=>!s.shots?.length && !s.art);
  const preparing=useRef(false);
  const [generation,setGeneration]=useState('');
  async function preparePreview() {
    if(!library || stale || preparing.current || edits!==null) return;
    preparing.current=true;
    setVisualError('');
    try {
      if(missingArt.length) onVisualChange();
      for(const [index,scene] of missingArt.entries()) {
        setGeneration('Illustrating '+(index+1)+' of '+missingArt.length+' · '+scene.title);
        const result=await visualRequest(visualUrl+'/illustrate',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},
          body:JSON.stringify({versionId:version.id,sceneId:scene.id})});
        setLibrary(result);
      }
      setOpen(true);
    } catch(error){setVisualError((error as Error).message);}
    finally {preparing.current=false;setGeneration('');}
  }
  const selectedScene=scenes.find(s=>s.id===selected)!;
  async function saveVisuals() {
    if (!edits || saving) return;
    setSaving(true);
    try {
      const saved=await visualRequest(visualUrl,{method:'PATCH',headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},body:JSON.stringify({versionId:version.id,sceneId:selected,shots:edits,revision:cut?.revision ?? 0})});
      setLibrary(l=>l ? {...l,cut:saved} : l);setEdits(null);setVisualError('');
    } catch(e){setVisualError((e as Error).message);} finally{setSaving(false);}
  }
  const player = useRef<PlayerRef>(null);
  const [open, setOpen] = useState(false);
  const [lengths, setLengths] = useState<number[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {if (!visible) player.current?.pause();}, [visible]);
  const sceneIds = useMemo(() => version.content.scenes.map(scene => scene.id), [version.content.scenes]);
  const urls = useMemo(() => sceneIds.map(id => `${baseUrl}/audio?version=${version.id}&job=${job.id}&scene=${id}`),
    [baseUrl, job.id, sceneIds, version.id]);
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setLengths(null);
    setLoadError(false);
    Promise.all(urls.map(url => measure(url, controller.signal)))
      .then(result => {if (!controller.signal.aborted) setLengths(result);})
      .catch(() => {if (!controller.signal.aborted) setLoadError(true); controller.abort();});
    return () => controller.abort();
  }, [open, retry, urls]);
  const timeline = useMemo(() => {
    if (!lengths || !library) return null;
    try {return buildPreviewTimeline(scenes, sceneIds.map((id, index) => ({
      id, src: urls[index], duration: lengths[index],
      words: job.scenes.find(scene=>scene.id===id)?.words,
      captions: job.scenes.find(scene => scene.id === id)?.captions ?? [],
    })),library.assets.map(a=>({...a,src:visualUrl+'?image='+a.id})));}
    catch {return null;}
  }, [scenes, job.scenes, lengths, sceneIds, urls,library,visualUrl]);
  const inputProps = useMemo(() => timeline ? {scenes: timeline.scenes} : null, [timeline]);
  const seekFrame = timeline?.scenes.find(scene => scene.id === seekRequest?.sceneId)?.from;
  useEffect(() => {
    if (seekFrame !== undefined) player.current?.seekTo(seekFrame);
    // Only a scene selection should seek. Saving caption edits preserves the playhead.
  }, [seekRequest, seekFrame]);
  const missingCaptions = job.scenes.some(scene => !scene.captions.length);
  return <section className="animated-preview" aria-labelledby="animated-preview-title">
    <h4 id="animated-preview-title">Animated preview</h4>
    {stale && <p role="status">This preview uses the last saved version. Save and approve your storyboard changes to refresh it.</p>}
    {(!open || missingArt.length>0) && <>
      {library && missingArt.length>0 && <p className="helper">Create artwork from your brief for {missingArt.length} scene(s). Uses Gemini text tokens. Keep this tab open while generating. Completed scenes are saved.</p>}
      <Button variant="secondary" disabled={!library || stale || saving || edits!==null || Boolean(generation)} onClick={()=>void preparePreview()}>
        {generation || (missingArt.length ? 'Generate illustrated preview' : 'Load animated preview')}
      </Button>
      {!open && library && missingArt.length>0 && !generation && <Button variant="ghost" onClick={()=>setOpen(true)}>Play current draft</Button>}
    </>}
    {open && !lengths && !loadError && <p role="status">Reading scene audio durations…</p>}
    {visualError && <p role="alert">{visualError} <Button variant="ghost" onClick={()=>refresh(n=>n+1)}>Reload visuals</Button></p>}
    {(loadError || (lengths && library && !timeline)) && <p role="alert">Could not prepare the preview from the stored audio. <Button variant="ghost" onClick={() => setRetry(value => value + 1)}>Retry preview</Button></p>}
    {timeline && inputProps && <>
      <p className="helper">{(timeline.durationInFrames / previewFps).toFixed(1)} seconds · 9:16 portrait</p>
      {timeline.durationInFrames > maxExportFrames && <p role="status">This preview exceeds the 60-second export limit. Shorten the narration before export.</p>}
      {missingCaptions && <p role="status">Some scenes have audio without verified caption timing.</p>}
      <div className="preview-player"><Player ref={player} component={StoryboardPreviewComposition} inputProps={inputProps}
        durationInFrames={timeline.durationInFrames} compositionWidth={previewWidth} compositionHeight={previewHeight} fps={previewFps}
        controls style={{width: '100%', aspectRatio: '9 / 16'}}/></div>
      {library && <details><summary>Edit visual shots</summary>
        <label>Scene<select disabled={edits!==null || saving} value={selected} onChange={e=>{setSelected(e.target.value);player.current?.seekTo(timeline.scenes.find(s=>s.id===e.target.value)!.from);}}>
          {scenes.map((s,i)=><option key={s.id} value={s.id}>{i+1}. {s.title}</option>)}</select></label>
        <ShotEditor key={selected} url={visualUrl} shots={selectedScene.shots ?? []} assets={library.assets}
          dirty={edits!==null} busy={saving || stale || Boolean(generation)} onChange={v=>{setEdits(v);onVisualChange();}} onDiscard={()=>setEdits(null)} onSave={()=>void saveVisuals()}/>
      </details>}
      <div className="export-files">
        <Button variant="secondary" disabled={Boolean(generation) || edits!==null || saving || stale || missingCaptions || timeline.durationInFrames > maxExportFrames}
          onClick={() => onReview(reviewFor(version, job,cut?.revision))}>Continue to Export</Button>
      </div>
    </>}
  </section>;
}
