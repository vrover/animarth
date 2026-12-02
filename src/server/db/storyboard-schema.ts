import {uuidPattern, type CollectionDefinition} from './schema';

const uuid = {bsonType: 'string', pattern: uuidPattern};
const hash = {bsonType: 'string', pattern: '^[a-f0-9]{64}$'};
const date = {bsonType: 'date'};
const ownership = {_id: uuid, ownerId: uuid, projectId: uuid, briefRevisionId: uuid};
export const storyboardMigration: {id: string; collections: CollectionDefinition[]} = {
  id: '0004-storyboard-editor',
  collections: [{
    name: 'storyboardHeads',
    validator: {$jsonSchema: {bsonType: 'object', required: [...Object.keys(ownership), 'versionId'],
      properties: {...ownership, versionId: uuid}}},
    indexes: [{name: 'storyboard_head_unique', key: {ownerId: 1, projectId: 1, briefRevisionId: 1}, unique: true}],
  }, {
    name: 'storyboardRevisions',
    validator: {$jsonSchema: {bsonType: 'object',
      required: [...Object.keys(ownership), 'number', 'content', 'hash', 'createdAt', 'sourceJobId'],
      properties: {...ownership, number: {bsonType: ['int', 'long', 'double'], minimum: 1, multipleOf: 1},
        content: {bsonType: 'object', required: ['hook', 'scenes']}, hash, createdAt: date, sourceJobId: uuid, parentId: uuid}}},
    indexes: [{name: 'storyboard_revision_unique', key: {ownerId: 1, projectId: 1, briefRevisionId: 1, number: 1}, unique: true}],
  }, {
    name: 'storyboardApprovals',
    validator: {$jsonSchema: {bsonType: 'object', required: [...Object.keys(ownership), 'hash', 'createdAt'],
      properties: {...ownership, hash, createdAt: date}}},
    indexes: [],
  }],
};
