import test from 'node:test';
import assert from 'node:assert/strict';
import type {Db, Document} from 'mongodb';
import {createConnectionManager, readDatabaseConfig, type DatabaseConnection} from '../../src/server/db/connection';
import {ownerRepositories} from '../../src/server/db/repositories';
import {withDatabaseTransaction} from '../../src/server/db/transactions';
import {indexMatches} from '../../src/server/db/migrations';

test('connection pool shares concurrent attempts and retries after failed initialization', async () => {
  let attempts = 0; let closes = 0;
  const connection = {client: {close: async () => {closes++;}}, db: {}} as unknown as DatabaseConnection;
  const pool = createConnectionManager(async () => {attempts++; if (attempts === 1) throw new Error('offline'); return connection;});
  const config = {uri: 'mongodb://example.invalid', name: 'test'};
  const first = pool.get(config);
  assert.equal(first, pool.get(config));
  await assert.rejects(first);
  const second = pool.get(config);
  assert.equal(second, pool.get(config));
  assert.equal(await second, connection);
  assert.equal(attempts, 2);
  await pool.close(); assert.equal(closes, 1);
});

test('database configuration errors do not expose input credentials', () => {
  assert.deepEqual(readDatabaseConfig({MONGODB_URI: 'mongodb://localhost', MONGODB_DB_NAME: 'animarth'}), {uri: 'mongodb://localhost', name: 'animarth'});
  for (const name of ['', 'unsafe/name', 'unsafe.name', 'unsafe name']) assert.throws(() => readDatabaseConfig({MONGODB_URI: 'secret-not-a-uri', MONGODB_DB_NAME: name}), error => error instanceof Error && !error.message.includes('secret-not-a-uri'));
});

test('repositories scope every read and pagination branch to the authenticated owner', async () => {
  const owner = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const project = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const timestamp = new Date('2026-12-02T00:00:00Z');
  const calls: {filter: Document; options: unknown}[] = [];
  const rows = [{_id: project, lastActivityAt: timestamp}, {_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', lastActivityAt: timestamp}];
  let sort: unknown; let limit: number | undefined;
  const db = {collection: () => ({
    findOne: async (filter: Document, options: unknown) => {calls.push({filter, options}); return null;},
    find: (filter: Document, options: unknown) => {
      calls.push({filter, options});
      return {sort: (value: unknown) => {sort = value; return {limit: (value: number) => {limit = value; return {toArray: async () => rows};}};}};
    },
  })} as unknown as Db;
  const repo = ownerRepositories(db, owner);
  assert.equal(await repo.projects.get(project), null);
  assert.deepEqual(calls[0].filter, {_id: project, ownerId: owner});
  const page = await repo.projects.list({limit: 1, after: {lastActivityAt: timestamp, id: project}});
  assert.equal(calls[1].filter.ownerId, owner);
  assert.deepEqual(calls[1].filter.$or, [{lastActivityAt: {$lt: timestamp}}, {lastActivityAt: timestamp, _id: {$lt: project}}]);
  assert.deepEqual(sort, {lastActivityAt: -1, _id: -1}); assert.equal(limit, 2);
  assert.equal(page.items.length, 1); assert.deepEqual(page.next, {lastActivityAt: timestamp, id: project});
  await assert.rejects(repo.projects.list({limit: 101}));
  await assert.rejects(repo.projects.list({after: {id: project, lastActivityAt: new Date('invalid')}}));
  assert.throws(() => ownerRepositories(db, 'untrusted'));
});

test('transaction wrapper uses majority/snapshot and always ends the session', async () => {
  let ended = 0; let options: unknown;
  const session = {withTransaction: async (work: () => Promise<unknown>, value: unknown) => {options = value; return work();}, endSession: async () => {ended++;}};
  const connection = {client: {startSession: () => session}} as unknown as DatabaseConnection;
  assert.equal(await withDatabaseTransaction(connection, async active => {assert.equal(active, session); return 42;}), 42);
  assert.deepEqual(options, {readConcern: {level: 'snapshot'}, writeConcern: {w: 'majority'}, readPreference: 'primary', maxCommitTimeMS: 10_000});
  await assert.rejects(withDatabaseTransaction(connection, async () => {throw new Error('rollback');}));
  assert.equal(ended, 2);
});

test('index checks detect changed ordering, weakened uniqueness and accidental expiry', () => {
  const definition = {name: 'scope', key: {ownerId: 1, lastActivityAt: -1} as const, unique: true};
  assert.equal(indexMatches({key: definition.key, unique: true}, definition), true);
  for (const index of [{key: {lastActivityAt: -1, ownerId: 1}, unique: true}, {key: definition.key}, {key: definition.key, unique: true, expireAfterSeconds: 0}, {key: definition.key, unique: true, partialFilterExpression: {enabled: true}}]) assert.equal(indexMatches(index, definition), false);
});
