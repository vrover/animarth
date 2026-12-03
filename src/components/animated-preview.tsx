'use client';

import {Player, type PlayerRef} from '@remotion/player';
import {useEffect, useMemo, useRef, useState} from 'react';
import {buildPreviewTimeline, previewFps, previewWidth, previewHeight} from '../lib/preview';
import type {NarrationStatus} from '../lib/narration';
import type {StoryboardRevision} from '../lib/storyboard';
import {basicScenes,maxExportFrames, reviewFor, type ExportReview} from '../lib/video-export';
import {StoryboardPreviewComposition} from '../video/storyboard-preview';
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

export function AnimatedPreview({version, job, baseUrl, visible, stale, seekRequest, onReview}: {
  version: StoryboardRevision; job: NarrationStatus; baseUrl: string; visible: boolean; stale: boolean;
  seekRequest: {sceneId: string} | null;
  onReview: (review: ExportReview) => void;
}) {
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
    if (!lengths) return null;
    try {return buildPreviewTimeline(basicScenes(version.content.scenes), sceneIds.map((id, index) => ({
      id, src: urls[index], duration: lengths[index],
      captions: job.scenes.find(scene => scene.id === id)?.captions ?? [],
    })));}
    catch {return null;}
  }, [version.content.scenes, job.scenes, lengths, sceneIds, urls]);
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
    {!open && <Button variant="secondary" onClick={() => setOpen(true)}>Load animated preview</Button>}
    {open && !lengths && !loadError && <p role="status">Reading scene audio durations…</p>}
    {(loadError || (lengths && !timeline)) && <p role="alert">Could not prepare the preview from the stored audio. <Button variant="ghost" onClick={() => setRetry(value => value + 1)}>Retry preview</Button></p>}
    {timeline && inputProps && <>
      <p className="helper">{(timeline.durationInFrames / previewFps).toFixed(1)} seconds · 9:16 portrait</p>
      {timeline.durationInFrames > maxExportFrames && <p role="status">This preview exceeds the 60-second export limit. Shorten the narration before export.</p>}
      {missingCaptions && <p role="status">Some scenes have audio without verified caption timing.</p>}
      <div className="preview-player"><Player ref={player} component={StoryboardPreviewComposition} inputProps={inputProps}
        durationInFrames={timeline.durationInFrames} compositionWidth={previewWidth} compositionHeight={previewHeight} fps={previewFps}
        controls style={{width: '100%', aspectRatio: '9 / 16'}}/></div>
      <div className="export-files">
        <Button variant="secondary" disabled={stale || missingCaptions || timeline.durationInFrames > maxExportFrames}
          onClick={() => onReview(reviewFor(version, job))}>Continue to Export</Button>
      </div>
    </>}
  </section>;
}
