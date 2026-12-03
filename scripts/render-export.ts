// Runs in a separate local process with only a staged manifest and the required audio files.
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {ALL_FORMATS, FilePathSource, Input} from 'mediabunny';
import {buildPreviewTimeline, previewFps, previewHeight, previewWidth} from '../src/lib/preview';
import {maxExportFrames, type ExportInput} from '../src/lib/video-export';

function report(progress: number) {console.log(`ANIMARTH_PROGRESS ${progress}`);}
const manifest = path.resolve(process.argv[2]);
const directory = path.dirname(manifest);
const publicDir = path.join(directory, 'public');
const media = (filepath: string) => new Input({source: new FilePathSource(filepath), formats: ALL_FORMATS});

async function render() {
  const input: ExportInput = JSON.parse(await readFile(manifest, 'utf8'));
  const layers = await Promise.all(input.audio.map(async (asset, index) => {
    const src = `audio/${index}.mp3`;
    const clip = media(path.join(publicDir, src));
    try {
      if (!await clip.getPrimaryAudioTrack()) throw new Error('Invalid audio track.');
      return {id: asset.sceneId, src, duration: await clip.computeDuration(), captions: asset.captions,words:asset.words};
    } finally {clip.dispose();}
  }));
  const timeline = buildPreviewTimeline(input.scenes, layers,input.images?.map(a=>({...a,src:a.id+'.jpg'})));
  if (timeline.durationInFrames > maxExportFrames) {
    console.log('ANIMARTH_DURATION_LIMIT');
    process.exitCode = 2;
    return;
  }
  if (timeline.scenes.some(scene => !scene.captions.length)) throw new Error('Caption timing falls outside the stored audio.');
  report(12);
  const serveUrl = await bundle({entryPoint: path.resolve('src/video/export-index.tsx'), publicDir, outDir: path.join(directory, 'bundle')});
  const inputProps = {...timeline, showCaptions: true};
  const composition = await selectComposition({serveUrl, id: 'AnimarthExport', inputProps, logLevel: 'error'});
  const videoPath = path.join(directory, 'video.mp4');
  await renderMedia({
    serveUrl, composition, inputProps, codec: 'h264', audioCodec: 'aac', pixelFormat: 'yuv420p',
    crf: 20, concurrency: 2, outputLocation: videoPath, logLevel: 'error',
    onProgress: ({progress}) => report(15 + Math.floor(progress * 74)),
  });
  report(90);
  const coverPath = path.join(directory, 'cover.png');
  const frame = Math.min(timeline.scenes[0].durationInFrames - 1, Math.round(timeline.scenes[0].durationInFrames * .68));
  await renderStill({serveUrl, composition, inputProps: {...timeline, showCaptions: false}, frame, output: coverPath, imageFormat: 'png', logLevel: 'error'});
  const cover = await readFile(coverPath);
  if (cover.length < 24 || cover.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
      cover.readUInt32BE(16) !== previewWidth || cover.readUInt32BE(20) !== previewHeight) throw new Error('Invalid cover image.');
  const output = media(videoPath);
  try {
    const [video, audio, duration, mime] = await Promise.all([
      output.getPrimaryVideoTrack(), output.getPrimaryAudioTrack(), output.computeDuration(), output.getMimeType(),
    ]);
    const [width, height, videoCodec, audioCodec, cadence] = await Promise.all([
      video?.getDisplayWidth(), video?.getDisplayHeight(), video?.getCodec(), audio?.getCodec(),
      video?.computePacketStats(120),
    ]);
    if (!mime.startsWith('video/mp4') || width !== previewWidth || height !== previewHeight ||
        videoCodec !== 'avc' || audioCodec !== 'aac' || !cadence || Math.abs(cadence.averagePacketRate - previewFps) > 0.1 ||
        !Number.isFinite(duration) || Math.abs(duration - timeline.durationInFrames / previewFps) > 0.15) {
      throw new Error('Invalid rendered output.');
    }
    await writeFile(path.join(directory, 'result.json'), JSON.stringify({duration, frames: timeline.durationInFrames}));
  } finally {output.dispose();}
}

try {await render();}
catch (error) {
  console.error(error instanceof Error ? error.message : 'Render failed.');
  process.exitCode = 1;
}
