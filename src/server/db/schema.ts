import type {Document} from 'mongodb';

export const uuidPattern = '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$';
const uuid = {bsonType: 'string', pattern: uuidPattern};
const positiveInteger = {bsonType: ['int', 'long', 'double'], minimum: 1, multipleOf: 1};
const common = {_id: uuid, schemaVersion: {enum: [1]}, createdAt: {bsonType: 'date'}, updatedAt: {bsonType: 'date'}};

export type IndexDefinition = {name: string; key: Record<string, 1 | -1>; unique?: boolean};
export type CollectionDefinition = {name: string; validator?: Document; indexes: IndexDefinition[]};

// Preserve Better Auth's collection format; only assert the indexes we depend on.
export const authCollections: CollectionDefinition[] = [
  {name: 'user', indexes: [{name: 'user_email_uidx', key: {email: 1}, unique: true}]},
  {name: 'session', indexes: [{name: 'session_token_uidx', key: {token: 1}, unique: true}, {name: 'session_userId_idx', key: {userId: 1}}]},
  {name: 'account', indexes: [{name: 'account_provider_subject_unique', key: {providerId: 1, accountId: 1}, unique: true}, {name: 'account_userId_idx', key: {userId: 1}}]},
  {name: 'verification', indexes: [{name: 'verification_identifier_idx', key: {identifier: 1}}]},
  {name: 'rateLimit', indexes: [{name: 'rateLimit_key_uidx', key: {key: 1}, unique: true}]},
];

export const ownerDefinition: CollectionDefinition = {
  name: 'owners',
  validator: {$jsonSchema: {bsonType: 'object', required: ['_id', 'schemaVersion', 'createdAt', 'updatedAt', 'slot', 'authUserId', 'authProvider', 'authSubject', 'verifiedEmail', 'enabled', 'preferences'], properties: {
    ...common, slot: {enum: ['primary']}, authUserId: {bsonType: 'string', minLength: 1}, authProvider: {enum: ['google']},
    authSubject: {bsonType: 'string', minLength: 1}, verifiedEmail: {bsonType: 'string', minLength: 3}, enabled: {bsonType: 'bool'},
    preferences: {bsonType: 'object', required: ['uiLocale', 'timeZone', 'defaultVideoLanguage'], properties: {
      uiLocale: {enum: ['en']}, timeZone: {bsonType: 'string'}, defaultVideoLanguage: {enum: ['hi-IN', 'en-IN']},
    }},
  }}},
  indexes: [
    {name: 'owner_slot_unique', key: {slot: 1}, unique: true},
    {name: 'owner_auth_user_unique', key: {authUserId: 1}, unique: true},
    {name: 'owner_google_subject_unique', key: {authProvider: 1, authSubject: 1}, unique: true},
  ],
};

export const projectDefinition: CollectionDefinition = {
  name: 'projects',
  validator: {$jsonSchema: {bsonType: 'object', required: ['_id', 'schemaVersion', 'createdAt', 'updatedAt', 'ownerId', 'title', 'language', 'currentRevisionId', 'currentRevisionNumber', 'nextRevisionNumber', 'mediaEpoch', 'mediaState', 'lifecycleVersion', 'lastActivityAt'], properties: {
    ...common, ownerId: uuid, title: {bsonType: 'string', minLength: 1, maxLength: 120}, language: {enum: ['hi-IN', 'en-IN']},
    currentRevisionId: uuid, currentRevisionNumber: positiveInteger, nextRevisionNumber: positiveInteger,
    mediaEpoch: positiveInteger, mediaState: {enum: ['open', 'closing', 'cleared']},
    lifecycleVersion: {bsonType: ['int', 'long', 'double'], minimum: 0, multipleOf: 1}, lastActivityAt: {bsonType: 'date'},
    latestCompositionId: uuid, latestExportId: uuid, cleanupJobId: uuid,
  }}},
  indexes: [{name: 'projects_owner_activity_id', key: {ownerId: 1, lastActivityAt: -1, _id: -1}}],
};

export const foundationMigration = {
  id: '0001-foundation',
  collections: [...authCollections, ownerDefinition, projectDefinition],
};
