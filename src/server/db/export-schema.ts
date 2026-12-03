import {uuidPattern, type CollectionDefinition} from './schema';

const uuid = {bsonType: 'string', pattern: uuidPattern};
const date = {bsonType: 'date'};
export const exportMigration: {id: string; collections: CollectionDefinition[]} = {
  id: '0007-video-exports',
  collections: [{
    name: 'videoExports',
    validator: {$jsonSchema: {bsonType: 'object',
      required: ['_id', 'ownerId', 'projectId', 'versionId', 'review', 'fingerprint', 'state', 'createdAt', 'deadline', 'input'],
      properties: {_id: uuid, ownerId: uuid, projectId: uuid, versionId: uuid, requestKey: uuid,
        review: {bsonType: 'object'}, fingerprint: {bsonType: 'string'}, state: {enum: ['queued', 'rendering', 'ready', 'failed']},
        input: {bsonType: 'object'}, createdAt: date, deadline: date}}},
    indexes: [
      {name: 'export_request_unique', key: {ownerId: 1, projectId: 1, requestKey: 1}, unique: true},
      {name: 'export_project_recent', key: {ownerId: 1, projectId: 1, createdAt: -1, _id: -1}},
      {name: 'export_fingerprint', key: {ownerId: 1, projectId: 1, mediaEpoch: 1, fingerprint: 1, state: 1}},
    ],
  }, {
    name: 'videoExportSlots',
    validator: {$jsonSchema: {bsonType: 'object', required: ['_id', 'jobId', 'deadline'],
      properties: {_id: uuid, jobId: uuid, deadline: date}}},
    indexes: [],
  }],
};
