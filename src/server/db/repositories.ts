import type {Db, ClientSession} from 'mongodb';
import type {OwnerBinding} from '../auth/policy';
import {uuidPattern} from './schema';

export type ProjectRecord = {
  artLock?: {token:string;until:Date};
  storyboardMutation?: number;
  visualAssets?: import('../../lib/shots').VisualAsset[];
  visualCut?: import('../../lib/shots').VisualCut;
  _id: string; schemaVersion: 1; ownerId: string; title: string; language: 'hi-IN' | 'en-IN';
  createdAt: Date; updatedAt: Date; lastActivityAt: Date; currentRevisionId: string;
  currentRevisionNumber: number; nextRevisionNumber: number; mediaEpoch: number;
  mediaState: 'open' | 'closing' | 'cleared'; lifecycleVersion: number;
};
export type ProjectCursor = {lastActivityAt: Date; id: string};
const uuid = new RegExp(uuidPattern);
function requireUuid(value: string) {if (!uuid.test(value)) throw new Error('Invalid application identifier.');}

// The owner ID must come from requireOwner/getOwnerAccess, never a browser field.
// No generic filters or mutation methods are exposed; writes arrive in F07/F08.
export function ownerRepositories(db: Db, ownerId: string, session?: ClientSession) {
  requireUuid(ownerId);
  const projects = db.collection<ProjectRecord>('projects');
  return {
    owner: {get: () => db.collection<OwnerBinding>('owners').findOne({_id: ownerId, enabled: true}, {session})},
    projects: {
      async get(id: string) {
        requireUuid(id);
        return projects.findOne({_id: id, ownerId}, {session});
      },
      async list({limit = 20, after}: {limit?: number; after?: ProjectCursor} = {}) {
        if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('Page size must be between 1 and 100.');
        if (after) {
          requireUuid(after.id);
          if (!(after.lastActivityAt instanceof Date) || !Number.isFinite(after.lastActivityAt.getTime())) throw new Error('Invalid cursor.');
        }
        const filter = after ? {ownerId, $or: [{lastActivityAt: {$lt: after.lastActivityAt}}, {lastActivityAt: after.lastActivityAt, _id: {$lt: after.id}}]} : {ownerId};
        const rows = await projects.find(filter, {session}).sort({lastActivityAt: -1, _id: -1}).limit(limit + 1).toArray();
        const items = rows.slice(0, limit);
        const last = items.at(-1);
        return {items, next: rows.length > limit && last ? {lastActivityAt: last.lastActivityAt, id: last._id} : null};
      },
    },
  };
}
