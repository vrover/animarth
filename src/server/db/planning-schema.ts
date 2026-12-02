import {uuidPattern, type CollectionDefinition} from './schema';

const uuid = {bsonType: 'string', pattern: uuidPattern};
export const planningMigration: {id: string; collections: CollectionDefinition[]} = {
  id: '0003-storyboard-planning',
  collections: [{
    name: 'planningJobs',
    validator: {$jsonSchema: {
      bsonType: 'object',
      required: ['_id', 'ownerId', 'projectId', 'revisionId', 'requestKey', 'model', 'state', 'createdAt', 'deadline'],
      properties: {
        _id: uuid, ownerId: uuid, projectId: uuid, revisionId: uuid, requestKey: uuid,
        model: {bsonType: 'string'}, state: {enum: ['queued', 'running', 'succeeded', 'failed']},
        createdAt: {bsonType: 'date'}, deadline: {bsonType: 'date'},
      },
    }},
    indexes: [
      {name: 'planning_request_unique', key: {ownerId: 1, projectId: 1, requestKey: 1}, unique: true},
      {name: 'planning_project_recent', key: {ownerId: 1, projectId: 1, createdAt: -1, _id: -1}},
    ],
  }, {
    name: 'planningSlots',
    validator: {$jsonSchema: {bsonType: 'object', required: ['_id', 'jobId', 'deadline'],
      properties: {_id: uuid, jobId: uuid, deadline: {bsonType: 'date'}}}},
    indexes: [],
  }],
};
