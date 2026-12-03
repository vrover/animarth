import type {CollectionDefinition} from './schema';

export const captionMigration: {id: string; collections: CollectionDefinition[]} = {
  id: '0006-caption-corrections',
  collections: [{
    name: 'captionCorrections',
    validator: {$jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'ownerId', 'projectId', 'mediaEpoch', 'sceneId', 'clipId', 'version', 'cues', 'requestKey', 'updatedAt'],
      properties: {
        _id: {bsonType: 'string'}, ownerId: {bsonType: 'string'}, projectId: {bsonType: 'string'},
        sceneId: {bsonType: 'string'}, clipId: {bsonType: 'string'}, mediaEpoch: {bsonType: ['int', 'long', 'double'], minimum: 1},
        version: {bsonType: ['int', 'long', 'double'], minimum: 1}, cues: {bsonType: 'array'}, requestKey: {bsonType: 'string'},
        updatedAt: {bsonType: 'date'},
      },
    }},
    indexes: [{name: 'caption_corrections_project_epoch', key: {ownerId: 1, projectId: 1, mediaEpoch: 1}}],
  }],
};
