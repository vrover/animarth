import {uuidPattern, type CollectionDefinition} from './schema';

const uuid = {bsonType: 'string', pattern: uuidPattern};
const date = {bsonType: 'date'};
const string = {bsonType: 'string'};
export const narrationMigration: {id: string; collections: CollectionDefinition[]} = {
  id: '0005-scene-narration',
  collections: [{
    name: 'narrationJobs',
    validator: {$jsonSchema: {bsonType: 'object',
      required: ['_id', 'ownerId', 'projectId', 'versionId', 'briefRevisionId', 'requestKey', 'state', 'voice', 'scenes', 'deadline', 'createdAt'],
      properties: {_id: uuid, ownerId: uuid, projectId: uuid, versionId: uuid, briefRevisionId: uuid, requestKey: uuid,
        state: {enum: ['queued', 'running', 'ready', 'failed']}, voice: {bsonType: 'object'}, scenes: {bsonType: 'array'},
        deadline: date, createdAt: date}}},
    indexes: [
      {name: 'narration_request_unique', key: {ownerId: 1, projectId: 1, requestKey: 1}, unique: true},
      {name: 'narration_version_recent', key: {ownerId: 1, projectId: 1, versionId: 1, createdAt: -1, _id: -1}},
    ],
  }, {
    name: 'narrationSlots',
    validator: {$jsonSchema: {bsonType: 'object', required: ['_id', 'jobId', 'deadline'],
      properties: {_id: uuid, jobId: uuid, deadline: date}}},
    indexes: [],
  }, {
    name: 'narrationClips',
    validator: {$jsonSchema: {bsonType: 'object',
      required: ['_id', 'ownerId', 'projectId', 'mediaEpoch', 'fingerprint', 'reservedBy', 'status', 'audioId', 'alignmentId'],
      properties: {_id: uuid, ownerId: uuid, projectId: uuid, fingerprint: string, reservedBy: uuid, audioId: uuid, alignmentId: uuid,
        status: {enum: ['reserved', 'ready']}}}},
    indexes: [{name: 'narration_clip_cache_unique', key: {ownerId: 1, projectId: 1, mediaEpoch: 1, fingerprint: 1}, unique: true}],
  }],
};
