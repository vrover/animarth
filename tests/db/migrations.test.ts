import test from 'node:test';
import assert from 'node:assert/strict';
import type {Db, Document} from 'mongodb';
import {applyFoundation, inspectSchema, migrationChecksum} from '../../src/server/db/migrations';

function fakeDatabase() {
  type Collection = {options: Document; indexes: Document[]; rows: Document[]; invalid?: boolean; duplicates?: boolean};
  const collections = new Map<string, Collection>();
  const writes: string[] = [];
  let failIndex = false;
  function ensure(name: string) {
    if (!collections.has(name)) collections.set(name, {options: {}, indexes: [{name: '_id_', key: {_id: 1}, unique: true}], rows: []});
    return collections.get(name)!;
  }
  const raw = {
    listCollections(filter: Document = {}) {
      const items = [...collections].filter(([name]) => !filter.name || filter.name === name).map(([name, item]) => ({name, type: 'collection', options: item.options}));
      return {toArray: async () => items, hasNext: async () => Boolean(items.length)};
    },
    async createCollection(name: string, options: Document) {writes.push(`create:${name}`); ensure(name).options = options;},
    async command(command: Document) {writes.push(`validator:${command.collMod}`); ensure(command.collMod).options = {validator: command.validator, validationLevel: command.validationLevel, validationAction: command.validationAction};},
    collection(name: string) {
      return {
        findOne: async (filter: Document) => collections.get(name)?.rows.find(row => row._id === filter._id) ?? null,
        listIndexes: () => ({toArray: async () => collections.get(name)?.indexes ?? []}),
        countDocuments: async () => collections.get(name)?.invalid ? 1 : 0,
        aggregate: () => ({toArray: async () => collections.get(name)?.duplicates ? [{count: 2}] : []}),
        async createIndex(key: Document, options: Document) {if (failIndex) throw new Error('interrupted'); writes.push(`index:${name}`); ensure(name).indexes.push({key, ...options});},
        async insertOne(row: Document) {const collection = ensure(name); if (collection.rows.some(item => item._id === row._id)) throw Object.assign(new Error('duplicate'), {code: 11000}); writes.push(`insert:${name}`); collection.rows.push(row);},
        async updateOne(filter: Document, update: Document) {const collection = ensure(name); if (!collection.rows.some(row => row._id === filter._id)) {writes.push(`record:${name}`); collection.rows.push({...filter, ...update.$setOnInsert});}},
        async deleteOne(filter: Document) {const collection = ensure(name); collection.rows = collection.rows.filter(row => !(row._id === filter._id && row.token === filter.token));},
      };
    },
  };
  return {db: raw as unknown as Db, collections, writes, ensure, fail: (value: boolean) => {failIndex = value;}};
}

test('planning is read-only; apply is replayable and records only verified schema', async () => {
  const fake = fakeDatabase();
  const plan = await inspectSchema(fake.db);
  assert.ok(plan.changes.length); assert.deepEqual(fake.writes, []); assert.equal(fake.collections.size, 0);
  const result = await applyFoundation(fake.db);
  assert.equal(result.recorded, true); assert.deepEqual(result.changes, []);
  const ledger = fake.collections.get('schemaMigrations')!.rows[0];
  assert.equal(ledger.checksum, migrationChecksum);
  await applyFoundation(fake.db);
  assert.equal(fake.collections.get('schemaMigrations')!.rows.length, 1);
  assert.equal(fake.collections.get('schemaMigrations')!.rows[0].appliedAt, ledger.appliedAt);
  assert.equal(fake.collections.get('schemaMigrationLocks')!.rows.length, 0);
});

test('dirty data, duplicates and conflicting indexes block migration without changing business data', async () => {
  const fake = fakeDatabase();
  const owners = fake.ensure('owners'); owners.invalid = true;
  const user = fake.ensure('user'); user.duplicates = true;
  user.indexes.push({name: 'user_email_uidx', key: {differentField: 1}, unique: true});
  const report = await inspectSchema(fake.db);
  assert.ok(report.issues.some(issue => issue.includes('fails the proposed validator')));
  assert.ok(report.issues.some(issue => issue.includes('conflicting index')));
  await assert.rejects(applyFoundation(fake.db));
  assert.equal(fake.collections.has('schemaMigrations'), false);
  assert.equal(fake.writes.some(write => write.startsWith('validator:')), false);
  const duplicateOnly = fakeDatabase(); duplicateOnly.ensure('user').duplicates = true;
  assert.ok((await inspectSchema(duplicateOnly.db)).issues.some(issue => issue.includes('duplicate keys')));
});

test('partial application can resume; checksum drift and concurrent migrators fail closed', async () => {
  const fake = fakeDatabase(); fake.fail(true);
  await assert.rejects(applyFoundation(fake.db), /interrupted/);
  assert.equal(fake.collections.has('schemaMigrations'), false);
  assert.equal(fake.collections.get('schemaMigrationLocks')!.rows.length, 0);
  fake.fail(false); await applyFoundation(fake.db);
  fake.collections.get('schemaMigrations')!.rows[0].checksum = 'edited-history';
  await assert.rejects(applyFoundation(fake.db), /checksum/);
  fake.ensure('schemaMigrationLocks').rows.push({_id: 'schema', token: 'another-runner'});
  await assert.rejects(applyFoundation(fake.db), /migration lock/);
  assert.equal(fake.collections.get('schemaMigrationLocks')!.rows[0].token, 'another-runner');
});
