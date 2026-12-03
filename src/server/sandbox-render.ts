import 'server-only';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {createInterface} from 'node:readline';
import {PassThrough} from 'node:stream';
import {Sandbox} from '@vercel/sandbox';
import {renderWorkerFiles} from '../config/render-worker';
import type {ExportInput} from '../lib/video-export';
import {ExportDurationError, readRenderOutput} from './local-render';

const region = 'bom1';
// Leave time inside the Hobby Workflow function's five-minute limit for R2 uploads.
const runtimeLimit = 4 * 60_000;
const outputs = new Map([
  ['video.mp4', 64 * 1024 * 1024],
  ['cover.png', 8 * 1024 * 1024],
  ['result.json', 1024],
]);

export async function runSandboxRenderer(directory: string, input: ExportInput, progress: (percent: number) => void) {
  const source = await Promise.all(renderWorkerFiles.map(async file => ({path: file, content: await readFile(file)})));
  const audio = await Promise.all(input.audio.map(async (_, index) => {
    const file = `public/audio/${index}.mp3`;
    return {path: `render/${file}`, content: await readFile(path.join(directory, file))};
  }));
  const sandbox = await Sandbox.create({image: 'vercel/sandbox/universal', persistent: false, region, timeout: runtimeLimit, resources: {vcpus: 2}});
  try {
    const command = async (cmd: string, args: string[], stage: string, sudo = false) => {
      const result = await sandbox.runCommand({cmd, args, sudo});
      if (result.exitCode !== 0) throw new Error(stage, {cause: (await result.stderr()).slice(-1500)});
      return result;
    };
    // Install only trusted code and OS dependencies before staging project content.
    await sandbox.writeFiles(source);
    await Promise.all([
      command('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], 'Sandbox npm install failed.'),
      (async () => {
        await command('apt-get', ['update', '-qq'], 'Sandbox package index update failed.', true);
        await command('apt-get', ['install', '-y', '-qq', '--no-install-recommends', 'libasound2t64', 'libatk1.0-0t64',
          'libatk-bridge2.0-0t64', 'libcups2t64', 'libgbm1', 'libnss3', 'libnspr4', 'libxcomposite1', 'libxdamage1',
          'libxfixes3', 'libxrandr2', 'libxkbcommon0', 'libpango-1.0-0'], 'Sandbox Chromium dependencies failed to install.', true);
      })(),
    ]);
    for (const asset of input.images ?? []) {
      const file='public/'+asset.id+'.jpg';
      await sandbox.writeFiles([{path:'render/'+file,content:await readFile(path.join(directory,file))}]);
    }
    await sandbox.writeFiles([...audio, {path: 'render/manifest.json', content: JSON.stringify(input)}]);

    const stdout = new PassThrough();
    const lines = createInterface({input: stdout});
    lines.on('line', line => {
      const match = /^ANIMARTH_PROGRESS (\d{1,2})$/.exec(line);
      if (match) progress(Number(match[1]));
    });
    try {
      const render = await sandbox.runCommand({cmd: 'node', args: ['--import', 'tsx', 'scripts/render-export.ts', 'render/manifest.json'],
        env: {NODE_ENV: 'production'}, stdout});
      if (render.exitCode === 2) throw new ExportDurationError('Shorten the narration to keep the MP4 within 60 seconds.');
      if (render.exitCode !== 0) throw new Error('Sandbox video render failed.', {cause: (await render.stderr()).slice(-1500)});
    } finally {
      lines.close();
      stdout.destroy();
    }

    for (const [name, limit] of outputs) {
      const src = `render/${name}`;
      const info = await command('stat', ['-c', '%s', src], 'Sandbox output is missing.');
      const size = Number((await info.stdout()).trim());
      if (!Number.isSafeInteger(size) || size <= 0 || size > limit) throw new Error('Sandbox output exceeds the size limit.');
      if (!await sandbox.downloadFile({path: src}, {path: path.join(directory, name)})) throw new Error('Could not retrieve sandbox output.');
    }
    return await readRenderOutput(directory);
  } finally {
    await sandbox.stop().catch(() => {});
  }
}
