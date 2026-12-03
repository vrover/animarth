import 'server-only';
import {createHash, randomUUID} from 'node:crypto';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import type {ClientSession} from 'mongodb';
import {ProjectError} from '../lib/projects';
import {parseShots,usedImages} from '../lib/shots';
import {reviewFor, type ExportInput, type ExportItem, type ExportList, type ExportReview} from '../lib/video-export';
import type {DatabaseConnection} from './db/connection';
import {canonical} from './db/migrations';
import type {ProjectRecord} from './db/repositories';
import {withDatabaseTransaction} from './db/transactions';
import {canRenderLocally, ExportDurationError, runRenderer, stageExportAudio} from './local-render';
import {approvedExportInput} from './narration-jobs';
import {runSandboxRenderer} from './sandbox-render';
import {createR2Storage, type MediaObject} from './storage/r2';

type Scope = {ownerId: string; projectId: string; mediaEpoch: number};
type Job = Scope & {
  _id: string; requestKey: string; versionId: string; storyboardVersion: number;
  review: ExportReview; input: ExportInput; fingerprint: string;
  state: ExportItem['state']; stage: string; percent: number; createdAt: Date; deadline: Date;
  dispatchAt?: Date; duration?: number; message?: string;
};
type Slot = {_id: string; jobId: string; deadline: Date};
const jobs = (c: DatabaseConnection) => c.db.collection<Job>('videoExports');
const slots = (c: DatabaseConnection) => c.db.collection<Slot>('videoExportSlots');
const projects = (c: DatabaseConnection) => c.db.collection<ProjectRecord>('projects');
const active = ['queued', 'rendering'] as const;
const scopeOf = ({ownerId, projectId, mediaEpoch}: Scope) => ({ownerId, projectId, mediaEpoch});
const renderProfile = 'portrait-avc-aac-v1';

function exportRenderer(): ExportList['renderer'] {
  if (canRenderLocally()) return 'local';
  return process.env.VERCEL === '1' && process.env.ANIMARTH_ENABLE_HOSTED_EXPORT === '1' ? 'hosted' : null;
}

async function expire(c: DatabaseConnection, ownerId: string, session: ClientSession) {
  const slot = await slots(c).findOneAndDelete({_id: ownerId, deadline: {$lte: new Date()}}, {session});
  if (slot) await jobs(c).updateOne({_id: slot.jobId, ownerId, state: {$in: [...active]}}, {$set: {
    state: 'failed', stage: 'Interrupted', message: 'The render did not finish. Review the current preview and retry.',
  }}, {session});
}

export function exportItem(job: Job): ExportItem {
  return {id: job._id, storyboardVersion: job.storyboardVersion, state: job.state, stage: job.stage, percent: job.percent,
    createdAt: job.createdAt.toISOString(), duration: job.duration, message: job.message};
}
export async function listExports(c: DatabaseConnection, ownerId: string, projectId: string): Promise<ExportList> {
  if (!await projects(c).findOne({_id: projectId, ownerId}, {projection: {_id: 1}})) throw new ProjectError('NOT_FOUND', 'Project not found.', 404);
  const expired = await slots(c).findOne({_id: ownerId, deadline: {$lte: new Date()}}, {projection: {_id: 1}});
  if (expired) await withDatabaseTransaction(c, session => expire(c, ownerId, session));
  const items = await jobs(c).find({ownerId, projectId}).sort({createdAt: -1, _id: -1}).limit(25).toArray();
  return {items: items.map(exportItem), renderer: exportRenderer()};
}

export async function acceptExport(c: DatabaseConnection, ownerId: string, projectId: string, review: ExportReview, key: string) {
  if (!exportRenderer()) throw new ProjectError('EXPORT_UNAVAILABLE', 'MP4 rendering is unavailable in this environment.', 503);
  for (let attempt = 0; ; attempt++) {
    try {
      return await withDatabaseTransaction(c, async session => {
        await expire(c, ownerId, session);
        const replay = await jobs(c).findOne({ownerId, projectId, requestKey: key}, {session});
        if (replay) {
          if (canonical(replay.review) !== canonical(review)) throw new ProjectError('IDEMPOTENCY_CONFLICT', 'This request belongs to another preview.', 409);
          return replay;
        }
        const {project, storyboard, status, audio} = await approvedExportInput(c, ownerId, projectId, review.versionId, review.narrationJobId, session);
        const cut=project.visualCut?.versionId===storyboard.id ? project.visualCut : null;
        if (canonical(reviewFor(storyboard, status,cut?.revision)) !== canonical(review)) {
          throw new ProjectError('EXPORT_CONFLICT', 'The visuals or captions changed. Review the latest preview before exporting.', 409);
        }
        const scope = {ownerId, projectId, mediaEpoch: project.mediaEpoch};
        const locked = await projects(c).updateOne({_id: projectId, ownerId, currentRevisionId: project.currentRevisionId,
          mediaEpoch: project.mediaEpoch, mediaState: 'open'}, {$inc: {storyboardMutation: 1}}, {session});
        if (!locked.matchedCount) throw new ProjectError('EXPORT_CONFLICT', 'The project changed. Review the latest preview.', 409);
        const library=project.visualAssets ?? [];
        const allowed=new Set(library.map(a=>a.id));
        const scenes=storyboard.content.scenes.map(({id,title,layout,labels,visualPlan,shots})=>{
          const selected=parseShots(cut?.scenes[id] ?? shots ?? [],allowed);
          return {id,title,layout,labels,...(cut?.art?.[id] ? {art:cut.art[id]} : {}),...(visualPlan ? {visualPlan} : {}),...(selected.length ? {shots:selected} : {})};
        });
        const ids=usedImages(scenes);
        const input:ExportInput={scenes,audio,...(ids.length ? {images:library.filter(a=>ids.includes(a.id))} : {})};
        const fingerprint = createHash('sha256').update(canonical({hash: storyboard.hash, profile: renderProfile, audio,...(cut || input.images ? {scenes,images:input.images ?? []} : {})})).digest('hex');
        const previous = await jobs(c).findOne({...scope, fingerprint, state: {$in: ['queued', 'rendering', 'ready']}}, {session});
        if (previous) return previous;
        if (await slots(c).findOne({_id: ownerId}, {session})) throw new ProjectError('EXPORT_ACTIVE', 'Another export is running.', 409);
        const now = new Date();
        const job: Job = {...scope, _id: randomUUID(), requestKey: key, versionId: storyboard.id, storyboardVersion: storyboard.number,
          review, input, fingerprint, state: 'queued', stage: 'Queued', percent: 0, createdAt: now, deadline: new Date(now.getTime() + 15 * 60_000)};
        await slots(c).insertOne({_id: ownerId, jobId: job._id, deadline: job.deadline}, {session});
        await jobs(c).insertOne(job, {session});
        return job;
      });
    } catch (error) {
      if (attempt === 0 && error && typeof error === 'object' && 'code' in error && error.code === 11000) continue;
      throw error;
    }
  }
}

export async function dispatchExport(c: DatabaseConnection, job: Job, start: () => Promise<unknown>) {
  if (job.state !== 'queued') return;
  const now = new Date();
  const result = await jobs(c).updateOne({_id: job._id, state: 'queued', deadline: {$gt: now},
    $or: [{dispatchAt: {$exists: false}}, {dispatchAt: {$lte: new Date(now.getTime() - 20_000)}}]},
  {$set: {dispatchAt: now}});
  if (result.modifiedCount) {
    try {await start();} catch { /* The owner can resume a queued render. */ }
  }
}

export async function getQueuedExport(c: DatabaseConnection, ownerId: string, projectId: string, id: string) {
  const job = await jobs(c).findOne({_id: id, ownerId, projectId});
  if (!job || !exportRenderer()) throw new ProjectError('EXPORT_UNAVAILABLE', 'This export cannot be resumed here.', 409);
  return job;
}

async function finish(c: DatabaseConnection, id: string, ownerId: string, output: Partial<Job>) {
  return withDatabaseTransaction(c, async session => {
    const result = await jobs(c).updateOne({_id: id, state: 'rendering'}, {$set: output}, {session});
    if (result.modifiedCount) await slots(c).deleteOne({_id: ownerId, jobId: id}, {session});
    return Boolean(result.modifiedCount);
  });
}

export async function executeExport(c: DatabaseConnection, id: string) {
  const job = await jobs(c).findOneAndUpdate({_id: id, state: 'queued', deadline: {$gt: new Date()}},
    {$set: {state: 'rendering', stage: 'Preparing audio', percent: 4}}, {returnDocument: 'after'});
  if (!job) return;
  let directory: string | undefined;
  let storage: ReturnType<typeof createR2Storage> | undefined;
  try {
    const renderer = exportRenderer();
    if (!renderer) throw new Error('This environment has no configured render worker.');
    const render = renderer === 'hosted' ? runSandboxRenderer : runRenderer;
    storage = createR2Storage();
    const scope = scopeOf(job);
    directory = await mkdtemp(path.join(tmpdir(), 'animarth-render-'));
    const signAudio = (assetId: string) => storage!.signRead({...scope, assetId, kind: 'audio'}, 120);
    await stageExportAudio(directory, job.input, signAudio, id=>storage!.signRead({...scope,assetId:id,kind:'image'},120));
    let last = 4;
    let updates = Promise.resolve();
    if (renderer === 'hosted') await jobs(c).updateOne({_id: id, state: 'rendering'}, {$set: {stage: 'Preparing render worker', percent: 8}});
    const rendered = await render(directory, job.input, percent => {
      if (percent < last + 5) return;
      last = percent;
      updates = updates.then(async () => {
        await jobs(c).updateOne({_id: id, state: 'rendering'}, {$max: {percent}, $set: {stage: 'Rendering video'}});
      }).catch(() => {});
    });
    await updates;
    const open = await projects(c).findOne({_id: job.projectId, ownerId: job.ownerId, mediaEpoch: job.mediaEpoch, mediaState: 'open'}, {projection: {_id: 1}});
    if (!open || Date.now() >= job.deadline.getTime()) throw new Error('Render no longer current with the media epoch.');
    await jobs(c).updateOne({_id: id, state: 'rendering'}, {$set: {stage: 'Saving files', percent: 94}});
    await storage.upload({...scope, assetId: id, kind: 'video'}, await readFile(rendered.video));
    await storage.upload({...scope, assetId: id, kind: 'cover'}, await readFile(rendered.cover));
    await finish(c, id, job.ownerId, {state: 'ready', stage: 'Ready', percent: 100, duration: rendered.duration});
  } catch (error) {
    await finish(c, id, job.ownerId, {state: 'failed', stage: 'Failed',
      message: error instanceof ExportDurationError ? error.message : 'MP4 rendering failed. The preview and narration are still available.'});
  } finally {
    storage?.close();
    if (directory && path.dirname(path.resolve(directory)) === path.resolve(tmpdir()) && path.basename(directory).startsWith('animarth-render-')) {
      await rm(directory, {recursive: true, force: true, maxRetries: 3}).catch(() => {});
    }
  }
}

export async function signExportDownload(c: DatabaseConnection, ownerId: string, projectId: string, id: string, kind: 'video' | 'cover') {
  const job = await jobs(c).findOne({_id: id, ownerId, projectId, state: 'ready'});
  if (!job || !await projects(c).findOne({_id: projectId, ownerId, mediaEpoch: job.mediaEpoch, mediaState: 'open'}, {projection: {_id: 1}})) {
    throw new ProjectError('NOT_FOUND', 'This export is unavailable.', 404);
  }
  const storage = createR2Storage();
  const ref: MediaObject = {...scopeOf(job), assetId: id, kind};
  const filename = `animarth-v${job.storyboardVersion}-${id.slice(0, 8)}.${kind === 'video' ? 'mp4' : 'png'}`;
  try {return await storage.signRead(ref, 120, filename);}
  finally {storage.close();}
}
