import 'server-only';
import {createHash, randomUUID} from 'node:crypto';
import type {ClientSession, Db} from 'mongodb';
import {isUuid, ProjectError} from '../lib/projects';
import type {EditableStoryboard, Scene, Storyboard, StoryboardRevision, SceneTarget} from '../lib/storyboard';
import type {DatabaseConnection} from './db/connection';
import {canonical} from './db/migrations';
import type {ProjectRecord} from './db/repositories';
import {withDatabaseTransaction} from './db/transactions';
import {parseStoryboard} from './gemini-plan';
import {readProject} from './projects';

type Scope = {ownerId: string; projectId: string; briefRevisionId: string};
type Head = Scope & {_id: string; versionId: string};
type Version = Scope & {_id: string; number: number; hash: string; content: EditableStoryboard; sourceJobId: string; parentId?: string; appliedProposalId?: string; createdAt: Date};
type Approval = Scope & {_id: string; hash: string; createdAt: Date};
type Command = {_id: string; ownerId: string; scope: string; idempotencyKey: string; requestHash: string;
  responseStatus: 200; responseSnapshot: {versionId: string}; createdAt: Date};
type Plan = {_id: string; ownerId: string; projectId: string; revisionId: string; state: 'succeeded'; storyboard?: Storyboard; sceneTarget?: SceneTarget; proposal?: Scene};
const digest = (value: unknown) => createHash('sha256').update(canonical(value)).digest('hex');
const conflict = () => new ProjectError('STORYBOARD_CONFLICT', 'The saved brief or storyboard changed. Reload it before saving or approving.', 409);

export async function getStoryboardVersion(db: Db, scope: Scope, id: string, session?: ClientSession) {
  const v = await db.collection<Version>('storyboardRevisions').findOne({...scope, _id: id}, {session});
  if (!v) throw new ProjectError('NOT_FOUND', 'Storyboard revision not found.', 404);
  return v;
}
async function present(db: Db, version: Version, session?: ClientSession): Promise<StoryboardRevision> {
  const approval = await db.collection<Approval>('storyboardApprovals').findOne({_id: version._id, ownerId: version.ownerId,
    projectId: version.projectId, briefRevisionId: version.briefRevisionId, hash: version.hash}, {session});
  return {id: version._id, number: version.number, briefRevisionId: version.briefRevisionId, hash: version.hash,
    content: version.content, approved: Boolean(approval),
    ...(version.appliedProposalId ? {appliedProposalId: version.appliedProposalId} : {})};
}
export async function readStoryboard(db: Db, scope: Scope, session?: ClientSession) {
  const head = await db.collection<Head>('storyboardHeads').findOne(scope, {session});
  return head ? present(db, await getStoryboardVersion(db, scope, head.versionId, session), session) : null;
}

export type Edit = {kind: 'open'; jobId: string} | {kind: 'save'; versionId: string; content: unknown} |
  {kind: 'apply'; versionId: string; jobId: string} | {kind: 'approve'; versionId: string; hash: string};

export async function editStoryboard(connection: DatabaseConnection, scope: Scope, key: string, edit: Edit) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await withDatabaseTransaction(connection, async session => {
        const {db} = connection;
        const commands = db.collection<Command>('commands');
        const command = {ownerId: scope.ownerId, scope: `POST /api/projects/${scope.projectId}/storyboard`, idempotencyKey: key};
        const requestHash = digest({briefRevisionId: scope.briefRevisionId, edit});
        const previous = await commands.findOne(command, {session});
        if (previous) {
          if (previous.requestHash !== requestHash) throw new ProjectError('IDEMPOTENCY_CONFLICT', 'This request was already used for a different change.', 409);
          return present(db, await getStoryboardVersion(db, scope, previous.responseSnapshot.versionId, session), session);
        }
        // Lock the same project record that brief saves update, so approval cannot race a brief edit.
        const guarded = await db.collection<ProjectRecord>('projects').updateOne({
          _id: scope.projectId, ownerId: scope.ownerId, currentRevisionId: scope.briefRevisionId,
        }, {$inc: {storyboardMutation: 1}}, {session});
        if (!guarded.matchedCount) throw conflict();
        const brief = await readProject(db, scope.ownerId, scope.projectId, scope.briefRevisionId, session);
        const heads = db.collection<Head>('storyboardHeads');
        const versions = db.collection<Version>('storyboardRevisions');
        const head = await heads.findOne(scope, {session});
        const now = new Date();
        let version: Version;
        if (edit.kind === 'open') {
          if (head) version = await getStoryboardVersion(db, scope, head.versionId, session);
          else {
            const plan = await db.collection<Plan>('planningJobs').findOne({
              _id: edit.jobId, projectId: scope.projectId, ownerId: scope.ownerId, revisionId: scope.briefRevisionId,
              state: 'succeeded', sceneTarget: {$exists: false},
            }, {session});
            if (!plan?.storyboard) throw new ProjectError('NOT_FOUND', 'Generated storyboard not found.', 404);
            const original = parseStoryboard(plan.storyboard, brief.content.sources.length);
            const content = {...original, scenes: original.scenes.map(scene => ({...scene, id: randomUUID()}))};
            version = {...scope, _id: randomUUID(), number: 1, content, hash: digest(content), sourceJobId: plan._id, createdAt: now};
            await versions.insertOne(version, {session});
            await heads.insertOne({...scope, _id: randomUUID(), versionId: version._id}, {session});
          }
        } else {
          if (!head || head.versionId !== edit.versionId) throw conflict();
          version = await getStoryboardVersion(db, scope, head.versionId, session);
          if (edit.kind === 'approve') {
            if (edit.hash !== version.hash) throw conflict();
            await db.collection<Approval>('storyboardApprovals').updateOne({_id: version._id}, {
              $setOnInsert: {...scope, hash: version.hash, createdAt: now},
            }, {upsert: true, session});
          } else {
            let raw = edit.kind === 'save' ? edit.content : version.content;
            if (edit.kind === 'apply') {
              const job = await db.collection<Plan>('planningJobs').findOne({
                _id: edit.jobId, ownerId: scope.ownerId, projectId: scope.projectId, revisionId: scope.briefRevisionId,
                state: 'succeeded', 'sceneTarget.versionId': version._id,
              }, {session});
              if (!job?.proposal || !job.sceneTarget || !version.content.scenes.some(scene => scene.id === job.sceneTarget?.sceneId)) throw conflict();
              raw = {...version.content, scenes: version.content.scenes.map(scene =>
                scene.id === job.sceneTarget?.sceneId ? {...job.proposal!, id: scene.id} : scene)};
            }
            const content = validateEdit(raw, version.content, brief.content.sources.length);
            const project=await db.collection<ProjectRecord>('projects').findOne({_id:scope.projectId,ownerId:scope.ownerId},{session,projection:{visualAssets:1}});
            const ids=new Set(project?.visualAssets?.map(a=>a.id));
            if(content.scenes.some(s=>s.shots?.some(shot=>!ids.has(shot.assetId)))) throw new ProjectError('INVALID_SHOTS','Select images from this project.');
            const hash = digest(content);
            if (hash !== version.hash) {
              version = {...version, _id: randomUUID(), parentId: version._id, number: version.number + 1, content, hash, createdAt: now,
                ...(edit.kind === 'apply' ? {appliedProposalId: edit.jobId} : {})};
              await versions.insertOne(version, {session});
              await heads.updateOne({...scope, _id: head._id}, {$set: {versionId: version._id}}, {session});
            }
          }
        }
        await commands.insertOne({...command, _id: randomUUID(), requestHash, responseStatus: 200,
          responseSnapshot: {versionId: version._id}, createdAt: now}, {session});
        return present(db, version, session);
      });
    } catch (error) {
      if (attempt === 0 && error && typeof error === 'object' && 'code' in error && error.code === 11000) continue;
      throw error;
    }
  }
}

function validateEdit(raw: unknown, prior: EditableStoryboard, sourceCount: number): EditableStoryboard {
  try {
    const parsed = parseStoryboard(raw, sourceCount);
    const ids = (raw as EditableStoryboard).scenes.map(scene => scene.id);
    const existing = new Set(prior.scenes.map(scene => scene.id));
    if (ids.length !== existing.size || new Set(ids).size !== ids.length || !ids.every(id => isUuid(id) && existing.has(id))) throw new Error();
    const scenes = parsed.scenes.map((scene, index) => {
      const rawOverride = (raw as EditableStoryboard).scenes[index].spokenOverride;
      if (rawOverride !== undefined && (typeof rawOverride !== 'string' || [...rawOverride].length > 600)) throw new Error();
      const spokenOverride = rawOverride?.trim().normalize('NFC');
      return {...scene, id: ids[index], ...(spokenOverride && spokenOverride !== scene.narration ? {spokenOverride} : {})};
    });
    if (scenes.reduce((sum, scene) => sum + [...(scene.spokenOverride ?? scene.narration)].length, 0) > 3000) throw new Error();
    return {...parsed, scenes};
  } catch {
    throw new ProjectError('VALIDATION_FAILED', 'Keep the existing scenes and check the text and source limits before saving.');
  }
}
