import 'server-only';
import {randomUUID} from 'node:crypto';
import type {ClientSession} from 'mongodb';
import {ProjectError} from '../lib/projects';
import {validateCaptionTrack, type CaptionCue, type NarrationStatus} from '../lib/narration';
import type {DatabaseConnection} from './db/connection';
import type {ProjectRecord} from './db/repositories';
import {withDatabaseTransaction} from './db/transactions';
import {NarrationError, audioFingerprint, requireIncludedCredits, synthesizeScene, voiceFor, type Voice} from './elevenlabs';
import {readStoryboard} from './storyboard-store';
import {createR2Storage, type MediaObject} from './storage/r2';

type Scope = {ownerId: string; projectId: string; mediaEpoch: number};
type Clip = Scope & {
  _id: string; fingerprint: string; reservedBy: string; status: 'reserved' | 'ready';
  audioId: string; alignmentId: string; captions?: CaptionCue[]; words?: CaptionCue[]; spokenSeconds?: number;
  requestedCharacters?: number;
};
type NarrationJob = Scope & {
  _id: string; requestKey: string; briefRevisionId: string; versionId: string; hash: string; voice: Voice;
  scenes: {id: string; text: string; fingerprint: string; clipId?: string}[];
  state: NarrationStatus['state']; createdAt: Date; deadline: Date; dispatchedAt?: Date; message?: string; retryable?: boolean;
};
type Slot = {_id: string; jobId: string; deadline: Date};
type CaptionCorrection = Scope & {
  _id: string; sceneId: string; clipId: string; version: number; cues: CaptionCue[];
  requestKey: string; updatedAt: Date;
};
const jobs = (c: DatabaseConnection) => c.db.collection<NarrationJob>('narrationJobs');
const slots = (c: DatabaseConnection) => c.db.collection<Slot>('narrationSlots');
const clips = (c: DatabaseConnection) => c.db.collection<Clip>('narrationClips');
const corrections = (c: DatabaseConnection) => c.db.collection<CaptionCorrection>('captionCorrections');
const captionId = (sceneId: string, clipId: string) => `${sceneId}:${clipId}`;
const scopeOf = ({ownerId, projectId, mediaEpoch}: Scope): Scope => ({ownerId, projectId, mediaEpoch});
const active = ['queued', 'running'] as const;

async function expire(c: DatabaseConnection, ownerId: string, session: ClientSession) {
  const stale = await slots(c).findOneAndDelete({_id: ownerId, deadline: {$lte: new Date()}}, {session});
  if (stale) await jobs(c).updateOne({_id: stale.jobId, ownerId, state: {$in: [...active]}}, {$set: {
    state: 'failed', retryable: true, message: 'Narration was interrupted. Ready scenes are retained. An unconfirmed scene will require review.',
  }}, {session});
}

async function approvedInput(c: DatabaseConnection, ownerId: string, projectId: string, versionId: string, session?: ClientSession) {
  const project = await c.db.collection<ProjectRecord>('projects').findOne({_id: projectId, ownerId, mediaState: 'open'}, {session});
  if (!project) throw new ProjectError('NARRATION_CONFLICT', 'The current project media is unavailable.', 409);
  const scope = {ownerId, projectId, briefRevisionId: project.currentRevisionId};
  const storyboard = await readStoryboard(c.db, scope, session);
  if (!storyboard?.approved || storyboard.id !== versionId) {
    throw new ProjectError('APPROVAL_REQUIRED', 'Approve the latest saved storyboard before generating narration.', 409);
  }
  return {project, storyboard};
}

export async function acceptNarration(c: DatabaseConnection, ownerId: string, projectId: string, versionId: string, key: string) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await withDatabaseTransaction(c, async session => {
        await expire(c, ownerId, session);
        const replay = await jobs(c).findOne({ownerId, projectId, requestKey: key}, {session});
        if (replay) {
          if (replay.versionId !== versionId) throw new ProjectError('IDEMPOTENCY_CONFLICT', 'This request belongs to another storyboard version.', 409);
          return replay;
        }
        const {project, storyboard} = await approvedInput(c, ownerId, projectId, versionId, session);
        // Serialize acceptance with brief/storyboard edits and media lifecycle changes.
        const guarded = await c.db.collection<ProjectRecord>('projects').updateOne({
          _id: projectId, ownerId, currentRevisionId: project.currentRevisionId, mediaEpoch: project.mediaEpoch, mediaState: 'open',
        }, {$inc: {storyboardMutation: 1}}, {session});
        if (!guarded.matchedCount) throw new ProjectError('NARRATION_CONFLICT', 'The approved storyboard changed.', 409);
        const slot = await slots(c).findOne({_id: ownerId}, {session});
        if (slot) {
          const job = await jobs(c).findOne({_id: slot.jobId, ownerId, projectId, versionId}, {session});
          if (job) return job;
          throw new ProjectError('NARRATION_ACTIVE', 'Another narration is running. Try again after it finishes.', 409);
        }
        const old = await jobs(c).findOne({ownerId, projectId, versionId, mediaEpoch: project.mediaEpoch, state: 'ready'}, {session});
        if (old) return old;
        if (!process.env.ELEVENLABS_API_KEY?.trim()) throw new ProjectError('NARRATION_UNAVAILABLE', 'ElevenLabs is not configured.', 503);
        const voice = voiceFor(project.language);
        if (voice.model !== 'eleven_multilingual_v2') {
          throw new ProjectError('NARRATION_UNAVAILABLE', 'Use the supported ElevenLabs Multilingual v2 model for narration.', 503);
        }
        const now = new Date();
        const job: NarrationJob = {
          ownerId, projectId, mediaEpoch: project.mediaEpoch, versionId, briefRevisionId: project.currentRevisionId, hash: storyboard.hash,
          _id: randomUUID(), requestKey: key, voice, state: 'queued', createdAt: now, deadline: new Date(now.getTime() + 10 * 60_000),
          scenes: storyboard.content.scenes.map(scene => {
            const text = scene.spokenOverride ?? scene.narration;
            return {id: scene.id, text, fingerprint: audioFingerprint(text, voice)};
          }),
        };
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

async function readJob(c: DatabaseConnection, scope: Scope, versionId: string) {
  const query = {...scope, versionId};
  const job = await jobs(c).findOne(query, {sort: {createdAt: -1, _id: -1}});
  if (!job || !active.some(state => state === job.state) || job.deadline > new Date()) return job;
  await withDatabaseTransaction(c, session => expire(c, scope.ownerId, session));
  return jobs(c).findOne(query, {sort: {createdAt: -1, _id: -1}});
}
export async function latestNarration(c: DatabaseConnection, ownerId: string, projectId: string, versionId: string) {
  const {project} = await approvedInput(c, ownerId, projectId, versionId);
  const job = await readJob(c, {ownerId, projectId, mediaEpoch: project.mediaEpoch}, versionId);
  return job ? narrationStatus(c, job) : null;
}
export async function hasOlderNarration(c: DatabaseConnection, ownerId: string, projectId: string, versionId: string | null) {
  return Boolean(await jobs(c).findOne({ownerId, projectId, state: 'ready',
    ...(versionId ? {versionId: {$ne: versionId}} : {})}, {projection: {_id: 1}}));
}
export async function narrationStatus(c: DatabaseConnection, job: NarrationJob, session?: ClientSession): Promise<NarrationStatus> {
  const readyIds = job.scenes.flatMap(scene => scene.clipId ? [scene.clipId] : []);
  const ready = await clips(c).find({...scopeOf(job), status: 'ready', _id: {$in: readyIds}}, {session}).toArray();
  const ids = job.scenes.flatMap(scene => scene.clipId ? [captionId(scene.id, scene.clipId)] : []);
  const overrides = await corrections(c).find({...scopeOf(job), _id: {$in: ids}}, {session}).toArray();
  const scenes = job.scenes.flatMap(scene => {
    const clip = ready.find(asset => asset._id === scene.clipId);
    if (!clip?.captions || clip.spokenSeconds === undefined) return [];
    const correction = overrides.find(item => item._id === captionId(scene.id, clip._id));
    return [{id: scene.id, captions: correction?.cues ?? clip.captions, ...(clip.words ? {words:clip.words} : {}), spokenSeconds: clip.spokenSeconds, captionVersion: correction?.version ?? 0}];
  });
  return {id: job._id, state: job.state, voice: job.voice.label, scenes, totalScenes: job.scenes.length,
    ...(job.message ? {message: job.message, retryable: job.retryable} : {})};
}

export async function approvedExportInput(c: DatabaseConnection, ownerId: string, projectId: string, versionId: string, jobId: string, session: ClientSession) {
  const {project, storyboard} = await approvedInput(c, ownerId, projectId, versionId, session);
  const scope = {ownerId, projectId, mediaEpoch: project.mediaEpoch};
  const job = await jobs(c).findOne({...scope, _id: jobId, versionId, state: 'ready', hash: storyboard.hash}, {session});
  if (!job) throw new ProjectError('EXPORT_NOT_READY', 'Generate narration for the approved storyboard before exporting.', 409);
  const status = await narrationStatus(c, job, session);
  const assets = await clips(c).find({
    ...scope, status: 'ready', _id: {$in: job.scenes.flatMap(scene => scene.clipId ? [scene.clipId] : [])},
  }, {session, projection: {audioId: 1}}).toArray();
  const audio = storyboard.content.scenes.map(scene => {
    const clipId = job.scenes.find(item => item.id === scene.id)?.clipId;
    const asset = assets.find(item => item._id === clipId);
    const timing = status.scenes.find(item => item.id === scene.id);
    if (!asset || !timing?.captions.length) {
      throw new ProjectError('EXPORT_NOT_READY', 'Each scene needs audio and valid caption timing before export.', 409);
    }
    return {sceneId: scene.id, assetId: asset.audioId, captions: timing.captions,...(timing.words ? {words:timing.words} : {})};
  });
  return {project, storyboard, status, audio};
}

export async function saveCaptionCorrection(c: DatabaseConnection, ownerId: string, projectId: string, input: {
  versionId: string; sceneId: string; jobId: string; expectedVersion: number; cues: unknown;
}, requestKey: string) {
  return withDatabaseTransaction(c, async session => {
    const {project} = await approvedInput(c, ownerId, projectId, input.versionId, session);
    const scope = {ownerId, projectId, mediaEpoch: project.mediaEpoch};
    const query = {_id: projectId, ownerId, currentRevisionId: project.currentRevisionId, mediaEpoch: project.mediaEpoch, mediaState: 'open'} as const;
    if (!(await c.db.collection<ProjectRecord>('projects').updateOne(query, {$inc: {storyboardMutation: 1}}, {session})).matchedCount) {
      throw new ProjectError('CAPTION_CONFLICT', 'Reload the approved storyboard before saving captions.', 409);
    }
    const job = await jobs(c).findOne({...scope, _id: input.jobId, versionId: input.versionId}, {session});
    const clipId = job?.scenes.find(scene => scene.id === input.sceneId)?.clipId;
    const clip = clipId ? await clips(c).findOne({...scope, _id: clipId, status: 'ready'}, {session}) : null;
    if (!clip?.spokenSeconds) throw new ProjectError('CAPTION_UNAVAILABLE', 'This scene has no usable audio timing.', 409);

    let cues;
    try {cues = validateCaptionTrack(input.cues, clip.spokenSeconds);}
    catch (error) {throw new ProjectError('VALIDATION_FAILED', error instanceof Error ? error.message : 'Invalid captions.');}
    const _id = captionId(input.sceneId, clip._id);
    const current = await corrections(c).findOne({...scope, _id}, {session});
    const version = current?.version ?? 0;
    if (current?.requestKey === requestKey) {
      if (version !== input.expectedVersion + 1 || JSON.stringify(current.cues) !== JSON.stringify(cues)) {
        throw new ProjectError('IDEMPOTENCY_CONFLICT', 'That save belongs to a different caption edit.', 409);
      }
      return {captions: current.cues, captionVersion: version};
    }
    if (version !== input.expectedVersion) throw new ProjectError('CAPTION_CONFLICT', 'Captions changed in another tab. Reload the saved captions before editing again.', 409);
    const value = {cues, version: version + 1, requestKey, updatedAt: new Date()};
    await corrections(c).updateOne({...scope, _id}, {$set: value, $setOnInsert: {sceneId: input.sceneId, clipId: clip._id}}, {session, upsert: true});
    return {captions: cues, captionVersion: value.version};
  });
}
export async function dispatchNarration(c: DatabaseConnection, job: NarrationJob, start: () => Promise<unknown>) {
  if (job.state !== 'queued') return;
  const now = new Date();
  const result = await jobs(c).updateOne({_id: job._id, state: 'queued', deadline: {$gt: now},
    $or: [{dispatchedAt: {$exists: false}}, {dispatchedAt: {$lte: new Date(now.getTime() - 20_000)}}]},
  {$set: {dispatchedAt: now}});
  if (!result.modifiedCount) return;
  try {await start();} catch { /* The owner can resume this queued job. */ }
}

async function finish(c: DatabaseConnection, job: NarrationJob, error?: NarrationError) {
  await withDatabaseTransaction(c, async session => {
    const result = await jobs(c).updateOne({_id: job._id, state: 'running'}, {$set: error
      ? {state: 'failed', message: error.message, retryable: error.retryable} : {state: 'ready'}}, {session});
    if (result.modifiedCount) await slots(c).deleteOne({_id: job.ownerId, jobId: job._id}, {session});
  });
}
function safeFailure(error: unknown) {
  if (error instanceof NarrationError) return error;
  if (error instanceof ProjectError) return new NarrationError(error.message, false);
  return new NarrationError('Narration was interrupted. Completed scenes are retained.', true);
}
async function requireCurrent(c: DatabaseConnection, job: NarrationJob) {
  const {project, storyboard} = await approvedInput(c, job.ownerId, job.projectId, job.versionId);
  if (project.mediaEpoch !== job.mediaEpoch || storyboard.hash !== job.hash) {
    throw new NarrationError('The approved storyboard or media changed.', false);
  }
}
export async function prepareNarration(c: DatabaseConnection, id: string) {
  const job = await jobs(c).findOneAndUpdate({_id: id, state: 'queued', deadline: {$gt: new Date()}},
    {$set: {state: 'running'}}, {returnDocument: 'after'});
  if (!job) return 0;
  try {
    await requireCurrent(c, job);
    const scope = scopeOf(job);
    const existing = await clips(c).find({...scope, fingerprint: {$in: job.scenes.map(scene => scene.fingerprint)}}).toArray();
    if (existing.some(clip => clip.status === 'reserved')) throw new NarrationError('A previous narration request has an unconfirmed outcome. Review ElevenLabs usage before regenerating that line.', false);
    const missing = new Map(job.scenes.filter(scene => !existing.some(clip => clip.fingerprint === scene.fingerprint))
      .map(scene => [scene.fingerprint, scene.text.length]));
    if (missing.size) {
      const storage = createR2Storage();
      storage.close();
      await requireIncludedCredits([...missing.values()].reduce((sum, count) => sum + count, 0));
    }
    return job.scenes.length;
  } catch (error) {await finish(c, job, safeFailure(error)); return 0;}
}

function object(clip: Clip, kind: 'audio' | 'alignment'): MediaObject {
  return {...scopeOf(clip), assetId: kind === 'audio' ? clip.audioId : clip.alignmentId, kind};
}
export async function narrateScene(c: DatabaseConnection, id: string, index: number) {
  const job = await jobs(c).findOne({_id: id, state: 'running', deadline: {$gt: new Date()}});
  if (!job) return false;
  const scene = job.scenes[index];
  try {
    await requireCurrent(c, job);
    const lookup = {...scopeOf(job), fingerprint: scene.fingerprint};
    let clip = await clips(c).findOne(lookup);
    if (clip?.status === 'reserved') throw new NarrationError('This narration request has an unconfirmed outcome. Review ElevenLabs usage before regenerating the line.', false);
    if (!clip) {
      const storage = createR2Storage();
      try {
        await requireIncludedCredits(scene.text.length);
        const reservation: Clip = {...lookup, _id: randomUUID(), reservedBy: id, status: 'reserved', audioId: randomUUID(), alignmentId: randomUUID()};
        await clips(c).insertOne(reservation);
        const audio = await synthesizeScene(scene.text, job.voice).catch(async (error: unknown) => {
          if (error instanceof NarrationError && error.retryable) await clips(c).deleteOne({_id: reservation._id, reservedBy: id, status: 'reserved'});
          throw error;
        });
        try {
          await storage.upload(object(reservation, 'audio'), audio.bytes);
          await storage.upload(object(reservation, 'alignment'), audio.rawAlignment);
        } catch {
          throw new NarrationError('ElevenLabs returned audio, but storage could not confirm the upload. The scene will not be sent again automatically.', false);
        }
        await clips(c).updateOne({_id: reservation._id, status: 'reserved'}, {$set: {
          status: 'ready', captions: audio.captions, words:audio.words, spokenSeconds: audio.spokenSeconds, requestedCharacters: scene.text.length,
        }});
        clip = reservation;
      } finally {storage.close();}
    }
    const linked = await jobs(c).updateOne({_id: id, state: 'running', deadline: {$gt: new Date()}}, {$set: {
      [`scenes.${index}.clipId`]: clip._id,
    }});
    if (!linked.matchedCount) return false;
    if (index + 1 === job.scenes.length) await finish(c, job);
    return true;
  } catch (error) {await finish(c, job, safeFailure(error)); return false;}
}

export async function getNarrationAudio(c: DatabaseConnection, ownerId: string, projectId: string, versionId: string, jobId: string, sceneId: string) {
  const {project} = await approvedInput(c, ownerId, projectId, versionId);
  const scope = {ownerId, projectId, mediaEpoch: project.mediaEpoch};
  const job = await jobs(c).findOne({...scope, _id: jobId, versionId});
  const clipId = job?.scenes.find(scene => scene.id === sceneId)?.clipId;
  const clip = clipId ? await clips(c).findOne({...scope, _id: clipId, status: 'ready'}) : null;
  if (!clip) throw new ProjectError('NOT_FOUND', 'Scene audio was not found.', 404);
  const storage = createR2Storage();
  try {return await storage.signRead(object(clip, 'audio'), 120);}
  finally {storage.close();}
}
