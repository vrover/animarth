import 'server-only';
import {spawn} from 'node:child_process';
import {mkdir, readFile, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createInterface} from 'node:readline';
import type {ExportInput} from '../lib/video-export';

export const canRenderLocally = () => process.env.VERCEL !== '1' && process.env.ANIMARTH_DISABLE_LOCAL_EXPORT !== '1';
export class ExportDurationError extends Error {}
const rendererEnvironment = new Set(['path', 'systemroot', 'windir', 'temp', 'tmp', 'tmpdir', 'userprofile', 'appdata',
  'localappdata', 'home', 'xdg_cache_home', 'remotion_browser_executable']);

export async function runRenderer(directory: string, input: ExportInput, progress: (percent: number) => void) {
  if (!canRenderLocally()) throw new Error('This environment has no configured render worker.');
  const manifest = path.join(directory, 'manifest.json');
  await writeFile(manifest, JSON.stringify(input));
  const env = {...Object.fromEntries(Object.entries(process.env).filter(([key]) => rendererEnvironment.has(key.toLowerCase()))),
    NODE_ENV: 'production' as const};
  const worker = spawn(process.execPath, ['--import', 'tsx', path.resolve('scripts/render-export.ts'), manifest], {
    cwd: process.cwd(), env, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, timeout: 12 * 60_000,
  });
  let durationLimit = false;
  const lines = createInterface({input: worker.stdout});
  lines.on('line', line => {
    if (line === 'ANIMARTH_DURATION_LIMIT') durationLimit = true;
    const match = /^ANIMARTH_PROGRESS (\d{1,2})$/.exec(line);
    if (match) progress(Number(match[1]));
  });
  await new Promise<void>((resolve, reject) => {
    worker.once('error', () => reject(new Error('Local renderer failed to start.')));
    worker.once('close', code => {
      lines.close();
      if (code === 0) resolve();
      else if (durationLimit) reject(new ExportDurationError('Shorten the narration to keep the MP4 within 60 seconds.'));
      else reject(new Error('Local video render failed.'));
    });
  });
  return readRenderOutput(directory);
}

export async function readRenderOutput(directory: string) {
  const video = path.join(directory, 'video.mp4');
  const cover = path.join(directory, 'cover.png');
  const [videoStat, coverStat] = await Promise.all([stat(video), stat(cover)]);
  if (videoStat.size <= 0 || videoStat.size > 64 * 1024 * 1024 || coverStat.size <= 0 || coverStat.size > 8 * 1024 * 1024) {
    throw new Error('Export files are outside the supported size range.');
  }
  const {duration, frames} = JSON.parse(await readFile(path.join(directory, 'result.json'), 'utf8'));
  if (!Number.isFinite(duration) || duration <= 0 || duration > 60.15 || !Number.isInteger(frames)) throw new Error('Invalid export report.');
  return {video, cover, duration: duration as number};
}

export async function stageExportAudio(directory: string, input: ExportInput, audioUrl: (assetId: string) => Promise<string>, imageUrl?: (assetId:string)=>Promise<string>) {
  const folder = path.join(directory, 'public', 'audio');
  await mkdir(folder, {recursive: true});
  for (const asset of input.images ?? []) {
    if (!imageUrl) throw new Error('Missing image resolver.');
    const result=await fetch(await imageUrl(asset.id),{redirect:'error',signal:AbortSignal.timeout(25000)});
    const size=Number(result.headers.get('content-length'));
    if (!result.ok || size<=0 || size>8*1024*1024) throw new Error('Stored image unavailable.');
    const bytes=Buffer.from(await result.arrayBuffer());
    if (bytes.length!==size) throw new Error('Stored image truncated.');
    await writeFile(path.join(directory,'public',asset.id+'.jpg'),bytes);
  }
  for (const [index, scene] of input.audio.entries()) {
    const result = await fetch(await audioUrl(scene.assetId), {cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(25_000)});
    const size = Number(result.headers.get('content-length'));
    if (!result.ok || !Number.isSafeInteger(size) || size <= 0 || size > 8 * 1024 * 1024) {
      await result.body?.cancel();
      throw new Error('Stored scene audio is missing or exceeds the render size limit.');
    }
    const bytes = await result.arrayBuffer();
    if (bytes.byteLength !== size) throw new Error('Stored scene audio was truncated.');
    await writeFile(path.join(folder, `${index}.mp3`), Buffer.from(bytes));
  }
}
