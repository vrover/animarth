import {createHash, randomUUID} from 'node:crypto';
import type {Db, ClientSession} from 'mongodb';
import {canonical} from './db/migrations';
import type {DatabaseConnection} from './db/connection';
import type {ProjectRecord} from './db/repositories';
import {withDatabaseTransaction} from './db/transactions';
import {ProjectError, type BriefInput, type DraftContent, type ProjectView} from '../lib/projects';

type Revision = {_id: string; schemaVersion: 1; ownerId: string; projectId: string; number: number; parentRevisionId?: string; origin: 'user'; contentHash: string; content: DraftContent; createdAt: Date};
type Command = {_id: string; ownerId: string; scope: string; idempotencyKey: string; requestHash: string; responseStatus: number; responseSnapshot: {projectId: string; revisionId: string}; createdAt: Date};
const hash = (input: unknown) => createHash('sha256').update(canonical(input)).digest('hex');
function view(project: ProjectRecord, revision: Revision): ProjectView {
  return {id: project._id, title: revision.content.title, language: project.language, currentRevisionId: revision._id, currentRevisionNumber: revision.number, lastActivityAt: revision.createdAt.toISOString(), content: revision.content};
}
export async function readProject(db: Db, ownerId: string, id: string, revisionId?: string, session?: ClientSession) {
  const project = await db.collection<ProjectRecord>('projects').findOne({_id: id, ownerId}, {session});
  if (!project) throw new ProjectError('NOT_FOUND', 'Project not found.', 404);
  const revision = await db.collection<Revision>('revisions').findOne({_id: revisionId ?? project.currentRevisionId, ownerId, projectId: id}, {session});
  if (!revision) throw new ProjectError('NOT_FOUND', 'Revision not found.', 404);
  return view(project, revision);
}
export async function revisionHistory(db: Db, ownerId: string, projectId: string) {
  await readProject(db, ownerId, projectId);
  return db.collection<Revision>('revisions').find({ownerId, projectId}, {projection: {_id: 1, number: 1, createdAt: 1, 'content.title': 1}}).sort({number: -1}).limit(50).toArray();
}
export async function saveProject(connection: DatabaseConnection, ownerId: string, key: string, input: BriefInput, edit?: {id: string; expectedRevisionId: string}) {
  const scope = edit ? `PATCH /api/projects/${edit.id}` : 'POST /api/projects';
  const requestHash = hash({input, ...(edit ? {expectedRevisionId: edit.expectedRevisionId} : {})});
  // Retry a competing idempotent insert once after its transaction commits.
  for (let attempt = 0; ; attempt++) {
    try {return await withDatabaseTransaction(connection, async session => {
      const {db} = connection;
      const projects = db.collection<ProjectRecord>('projects');
      const revisions = db.collection<Revision>('revisions');
      const commands = db.collection<Command>('commands');
      const existing = await commands.findOne({ownerId, scope, idempotencyKey: key}, {session});
      if (existing) {
        if (existing.requestHash !== requestHash) throw new ProjectError('IDEMPOTENCY_CONFLICT', 'This save was already used for different content.', 409);
        return {project: await readProject(db, ownerId, existing.responseSnapshot.projectId, existing.responseSnapshot.revisionId, session), status: existing.responseStatus, replayed: true};
      }
      const previous = edit ? await projects.findOne({_id: edit.id, ownerId}, {session}) : null;
      if (edit && !previous) throw new ProjectError('NOT_FOUND', 'Project not found.', 404);
      if (previous && previous.currentRevisionId !== edit!.expectedRevisionId) throw new ProjectError('REVISION_CONFLICT', 'This project changed in another tab. Your edits are still here. Review the latest version before reapplying.', 409);
      if (previous && previous.language !== input.brief.language) throw new ProjectError('LANGUAGE_LOCKED', 'Language is locked. Create a new project to use another language.', 409);
      const old = previous ? await revisions.findOne({_id: previous.currentRevisionId, projectId: previous._id, ownerId}, {session}) : null;
      if (previous && !old) throw new ProjectError('DEPENDENCY_UNAVAILABLE', 'Current revision is unavailable.', 503);
      if (old?.content.scenes.length) throw new ProjectError('FEATURE_UNAVAILABLE', 'Storyboard editing is not available in this milestone.', 409);
      const used = new Set<string>();
      const content: DraftContent = {...input, sources: input.sources.map((source, i) => {
        const exact = old?.content.sources.find(s => !used.has(s.sourceId) && s.title === source.title && s.text === source.text && s.url === source.url);
        const positional = old?.content.sources[i];
        const sourceId = exact?.sourceId ?? (positional && !used.has(positional.sourceId) ? positional.sourceId : randomUUID());
        used.add(sourceId); return {...source, sourceId};
      }), hooks: [], scenes: [], theme: old?.content.theme ?? {id: 'minimal', version: 1}, voice: null};
      const contentHash = hash(content);
      const now = new Date();
      const projectId = previous?._id ?? randomUUID();
      const same = old?.contentHash === contentHash;
      const revision: Revision = same ? old! : {_id: randomUUID(), schemaVersion: 1, ownerId, projectId, number: previous?.nextRevisionNumber ?? 1, ...(old ? {parentRevisionId: old._id} : {}), origin: 'user', contentHash, content, createdAt: now};
      const project: ProjectRecord = previous ?? {_id: projectId, schemaVersion: 1, ownerId, title: input.title, language: input.brief.language, createdAt: now, updatedAt: now, lastActivityAt: now, currentRevisionId: revision._id, currentRevisionNumber: 1, nextRevisionNumber: 2, mediaEpoch: 1, mediaState: 'open', lifecycleVersion: 0};
      if (!same) {
        await revisions.insertOne(revision, {session});
        if (previous) {
          const result = await projects.updateOne({_id: projectId, ownerId, currentRevisionId: edit!.expectedRevisionId}, {$set: {title: input.title, currentRevisionId: revision._id, currentRevisionNumber: revision.number, updatedAt: now, lastActivityAt: now}, $inc: {nextRevisionNumber: 1}}, {session});
          if (!result.modifiedCount) throw new ProjectError('REVISION_CONFLICT', 'Project changed. Your edits have been preserved.', 409);
        } else await projects.insertOne(project, {session});
      }
      const status = edit ? 200 : 201;
      await commands.insertOne({_id: randomUUID(), ownerId, scope, idempotencyKey: key, requestHash, responseStatus: status, responseSnapshot: {projectId, revisionId: revision._id}, createdAt: now}, {session});
      return {project: view(project, revision), status, replayed: false};
    });} catch (error) {
      if (attempt === 0 && error && typeof error === 'object' && 'code' in error && error.code === 11000) continue;
      throw error;
    }
  }
}
