import {uuidPattern, type CollectionDefinition} from './schema';
const uuid = {bsonType: 'string', pattern: uuidPattern};
export const projectMigration: {id: string; collections: CollectionDefinition[]} = {
  id: '0002-project-drafts', collections: [
    {name: 'revisions', validator: {$jsonSchema: {bsonType: 'object', required: ['_id', 'ownerId', 'projectId', 'number', 'content', 'contentHash', 'createdAt', 'schemaVersion', 'origin'], properties: {
      _id: uuid, ownerId: uuid, projectId: uuid, parentRevisionId: uuid, schemaVersion: {enum: [1]}, origin: {enum: ['user', 'planner', 'scene_regeneration']}, createdAt: {bsonType: 'date'}, number: {bsonType: ['int', 'double', 'long'], minimum: 1, multipleOf: 1}, contentHash: {bsonType: 'string', pattern: '^[a-f0-9]{64}$'}, content: {bsonType: 'object', required: ['title', 'brief', 'sources', 'hooks', 'scenes', 'theme', 'voice']},
    }}}, indexes: [{name: 'revision_project_number_unique', key: {ownerId: 1, projectId: 1, number: 1}, unique: true}]},
    {name: 'commands', validator: {$jsonSchema: {bsonType: 'object', required: ['_id', 'ownerId', 'scope', 'idempotencyKey', 'requestHash', 'responseStatus', 'responseSnapshot', 'createdAt'], properties: {_id: uuid, ownerId: uuid, idempotencyKey: uuid, scope: {bsonType: 'string'}, requestHash: {bsonType: 'string'}, responseStatus: {enum: [200, 201]}, responseSnapshot: {bsonType: 'object'}, createdAt: {bsonType: 'date'}}}}, indexes: [{name: 'command_owner_scope_key_unique', key: {ownerId: 1, scope: 1, idempotencyKey: 1}, unique: true}]},
  ],
};
