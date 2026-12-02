import 'server-only';
import {randomUUID} from 'node:crypto';
import type {ClientSession} from 'mongodb';
import {ProjectError} from '../lib/projects';
import type {alternatePlannerModel, PlanStatus, Storyboard} from '../lib/storyboard';
import type {DatabaseConnection} from './db/connection';
import {withDatabaseTransaction} from './db/transactions';
import {defaultPlannerModel, generatePlan, type PlanResult} from './gemini-plan';
import {readProject} from './projects';

type Job = {
  _id: string; ownerId: string; projectId: string; revisionId: string; requestKey: string;
  model: string; requestedModel?: typeof alternatePlannerModel; state: PlanStatus['state']; createdAt: Date; deadline: Date;
  dispatchAt?: Date; claim?: string; completedAt?: Date; storyboard?: Storyboard; message?: string;
  provider?: PlanResult['provider'];
};
type Slot = {_id: string; jobId: string; deadline: Date};
const jobs = (connection: DatabaseConnection) => connection.db.collection<Job>('planningJobs');
const slots = (connection: DatabaseConnection) => connection.db.collection<Slot>('planningSlots');
const pending = ['queued', 'running'] as const;
const timeoutMessage = 'The planning job timed out. Your brief is safe. Check Gemini usage before retrying.';
const jobLifetimeMs = 180_000;

async function expire(connection: DatabaseConnection, ownerId: string, now: Date, session: ClientSession) {
  const expired = await slots(connection).findOneAndDelete({_id: ownerId, deadline: {$lte: now}}, {session});
  if (expired) {
    await jobs(connection).updateOne({_id: expired.jobId, ownerId, state: {$in: [...pending]}}, {
      $set: {state: 'failed', message: timeoutMessage, completedAt: now},
    }, {session});
  }
}
export function toPlanStatus(job: Job): PlanStatus {
  return {id: job._id, revisionId: job.revisionId, model: job.provider?.model ?? job.model, state: job.state,
    ...(job.storyboard ? {storyboard: job.storyboard} : {}),
    ...(job.message ? {message: job.message} : {})};
}

export async function acceptPlan(connection: DatabaseConnection, ownerId: string, projectId: string, revisionId: string, requestKey: string, requestedModel?: typeof alternatePlannerModel) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await withDatabaseTransaction(connection, async session => {
        const now = new Date();
        await expire(connection, ownerId, now, session);
        const existing = await jobs(connection).findOne({ownerId, projectId, requestKey}, {session});
        if (existing) {
          if (existing.revisionId !== revisionId || existing.requestedModel !== requestedModel) {
            throw new ProjectError('IDEMPOTENCY_CONFLICT', 'This request was already used for another revision or model.', 409);
          }
          return existing;
        }
        const project = await readProject(connection.db, ownerId, projectId, undefined, session);
        if (project.currentRevisionId !== revisionId) throw new ProjectError('REVISION_CONFLICT', 'Reload the current brief before generating.', 409);
        const slot = await slots(connection).findOne({_id: ownerId}, {session});
        if (slot) {
          const active = await jobs(connection).findOne({_id: slot.jobId, ownerId, projectId, revisionId}, {session});
          if (active) return active;
          throw new ProjectError('PLAN_ACTIVE', 'Another storyboard is generating. Try again after it finishes.', 409);
        }
        const done = await jobs(connection).findOne({ownerId, projectId, revisionId, state: 'succeeded'}, {session});
        if (done) return done;
        if (!process.env.GEMINI_API_KEY) throw new ProjectError('FEATURE_UNAVAILABLE', 'Gemini is not configured.', 503);
        const deadline = new Date(now.getTime() + jobLifetimeMs);
        const job: Job = {_id: randomUUID(), ownerId, projectId, revisionId, requestKey,
          model: requestedModel ?? (process.env.GEMINI_MODEL?.trim() || defaultPlannerModel),
          ...(requestedModel ? {requestedModel} : {}), state: 'queued', createdAt: now, deadline};
        await slots(connection).insertOne({_id: ownerId, jobId: job._id, deadline}, {session});
        await jobs(connection).insertOne(job, {session});
        return job;
      });
    } catch (error) {
      if (attempt === 0 && error && typeof error === 'object' && 'code' in error && error.code === 11000) continue;
      throw error;
    }
  }
}

export async function latestPlan(connection: DatabaseConnection, ownerId: string, projectId: string, jobId?: string) {
  const job = await jobs(connection).findOne({ownerId, projectId, ...(jobId ? {_id: jobId} : {})}, {sort: {createdAt: -1, _id: -1}});
  if (!job || job.state === 'succeeded' || job.state === 'failed' || job.deadline > new Date()) return job;
  await withDatabaseTransaction(connection, session => expire(connection, ownerId, new Date(), session));
  return jobs(connection).findOne({_id: job._id, ownerId, projectId});
}

export async function dispatchPlan(connection: DatabaseConnection, job: Job, start: () => Promise<unknown>) {
  if (job.state !== 'queued') return;
  const now = new Date();
  const selected = await jobs(connection).updateOne({_id: job._id, state: 'queued', deadline: {$gt: now},
    $or: [{dispatchAt: {$exists: false}}, {dispatchAt: {$lte: new Date(now.getTime() - 20_000)}}]},
  {$set: {dispatchAt: now}});
  if (!selected.modifiedCount) return;
  try {await start();}
  catch {
    // Reopening or polling can retry dispatch after the throttle window.
  }
}

export async function executePlan(connection: DatabaseConnection, id: string) {
  const claim = randomUUID();
  const job = await jobs(connection).findOneAndUpdate({_id: id, state: 'queued', deadline: {$gt: new Date()}},
    {$set: {state: 'running', claim}}, {returnDocument: 'after'});
  if (!job) return;
  let result: PlanResult;
  try {
    const input = await readProject(connection.db, job.ownerId, job.projectId, job.revisionId);
    result = await generatePlan(input.content, job.model);
  } catch {
    result = {message: 'Generation was interrupted. Your brief is safe. Check Gemini usage before retrying.'};
  }
  await withDatabaseTransaction(connection, async session => {
    const completedAt = new Date();
    const updated = await jobs(connection).updateOne({_id: id, claim, state: 'running', deadline: {$gt: completedAt}}, {$set: {
      completedAt,
      ...(result.provider ? {provider: result.provider} : {}),
      ...('storyboard' in result ? {state: 'succeeded', storyboard: result.storyboard} : {state: 'failed', message: result.message}),
    }}, {session});
    if (updated.modifiedCount) await slots(connection).deleteOne({_id: job.ownerId, jobId: id}, {session});
  });
}
