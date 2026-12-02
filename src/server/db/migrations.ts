import {createHash, randomUUID} from 'node:crypto';
import type {Db, Document, IndexDescriptionInfo} from 'mongodb';
import {foundationMigration, type IndexDefinition} from './schema';

export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  return JSON.stringify(value);
}
export const migrationChecksum = createHash('sha256').update(canonical(foundationMigration)).digest('hex');
export type SchemaReport = {migration: string; recorded: boolean; issues: string[]; changes: string[]};
type Ledger = {_id: string; checksum: string; appliedAt: Date};
type Lock = {_id: string; token: string; acquiredAt: Date};
export function indexMatches(index: IndexDescriptionInfo, definition: IndexDefinition) {
  // Index key order is significant, unlike object order within validators.
  return JSON.stringify(index.key) === JSON.stringify(definition.key) && Boolean(index.unique) === Boolean(definition.unique) &&
    index.sparse !== true && index.hidden !== true && index.partialFilterExpression === undefined && index.expireAfterSeconds === undefined && index.collation === undefined;
}

export async function inspectSchema(db: Db, definition = foundationMigration): Promise<SchemaReport> {
  const foundationMigration = definition;
  const migrationChecksum = createHash('sha256').update(canonical(definition)).digest('hex');
  const report: SchemaReport = {migration: foundationMigration.id, recorded: false, issues: [], changes: []};
  const collections = await db.listCollections({}, {nameOnly: false}).toArray();
  const names = new Set(collections.map(item => item.name));
  const ledger = names.has('schemaMigrations') ? await db.collection<Ledger>('schemaMigrations').findOne({_id: foundationMigration.id}) : null;
  report.recorded = Boolean(ledger);
  if (ledger && ledger.checksum !== migrationChecksum) report.issues.push('Migration checksum differs from the applied definition. Add a new migration instead of editing history.');
  for (const definition of foundationMigration.collections) {
    const existing = collections.find(item => item.name === definition.name);
    if (!existing) {report.changes.push(`Create ${definition.name} with its required indexes${definition.validator ? ' and validator' : ''}.`); continue;}
    if (existing.type !== 'collection') {report.issues.push(`${definition.name}: expected a collection, not a view.`); continue;}
    if (definition.validator) {
      const validator = existing.options?.validator;
      if (validator && Object.keys(validator).length && canonical(validator) !== canonical(definition.validator)) report.issues.push(`${definition.name}: existing validator differs; manual migration review required.`);
      else if (!validator || !Object.keys(validator).length || existing.options?.validationLevel !== 'strict' || existing.options?.validationAction !== 'error') report.changes.push(`Set strict validator on ${definition.name}.`);
      const invalid = await db.collection(definition.name).countDocuments({$nor: [definition.validator]}, {limit: 1, maxTimeMS: 10_000});
      if (invalid) report.issues.push(`${definition.name}: existing data fails the proposed validator. No document values are printed.`);
    }
    const indexes = await db.collection(definition.name).listIndexes().toArray();
    for (const index of definition.indexes) {
      const named = indexes.find(item => item.name === index.name);
      const sameKey = indexes.filter(item => JSON.stringify(item.key) === JSON.stringify(index.key));
      if ((named && !indexMatches(named, index)) || (sameKey.length && !sameKey.some(item => indexMatches(item, index)))) {
        report.issues.push(`${definition.name}.${index.name}: conflicting index options; no automatic drop or replacement.`);
      } else if (!sameKey.some(item => indexMatches(item, index))) {
        report.changes.push(`Create index ${definition.name}.${index.name}.`);
        if (index.unique) {
          const group = Object.fromEntries(Object.keys(index.key).map((field, i) => [`k${i}`, {$ifNull: [`$${field}`, null]}]));
          const duplicates = await db.collection(definition.name).aggregate([{$group: {_id: group, count: {$sum: 1}}}, {$match: {count: {$gt: 1}}}, {$limit: 1}, {$project: {_id: 0, count: 1}}], {maxTimeMS: 10_000}).toArray();
          if (duplicates.length) report.issues.push(`${definition.name}.${index.name}: duplicate keys exist. Resolve data explicitly before migrating.`);
        }
      }
    }
  }
  return report;
}

export async function applyFoundation(db: Db, definition = foundationMigration) {
  const foundationMigration = definition;
  const migrationChecksum = createHash('sha256').update(canonical(definition)).digest('hex');
  const locks = db.collection<Lock>('schemaMigrationLocks');
  const token = randomUUID();
  try {await locks.insertOne({_id: 'schema', token, acquiredAt: new Date()}, {writeConcern: {w: 'majority'}});}
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) throw new Error('A migration lock exists. Confirm no migration is running before an administrator clears a stale lock.');
    throw new Error('Cannot acquire database migration lock.');
  }
  try {
    const before = await inspectSchema(db, definition);
    if (before.issues.length) throw new Error(before.issues.join('\n'));
    for (const definition of foundationMigration.collections) {
      const exists = await db.listCollections({name: definition.name}, {nameOnly: true}).hasNext();
      if (!exists) await db.createCollection(definition.name, definition.validator ? {validator: definition.validator, validationLevel: 'strict', validationAction: 'error'} : {});
      else if (definition.validator) await db.command({collMod: definition.name, validator: definition.validator, validationLevel: 'strict', validationAction: 'error'});
      const indexes = await db.collection(definition.name).listIndexes().toArray();
      for (const index of definition.indexes) if (!indexes.some(existing => indexMatches(existing, index))) await db.collection(definition.name).createIndex(index.key, {name: index.name, unique: Boolean(index.unique)});
    }
    const after = await inspectSchema(db, definition);
    if (after.issues.length || after.changes.length) throw new Error('Schema verification failed; migration is not recorded as complete.');
    await db.collection<Ledger>('schemaMigrations').updateOne({_id: foundationMigration.id}, {$setOnInsert: {checksum: migrationChecksum, appliedAt: new Date()}}, {upsert: true, writeConcern: {w: 'majority'}});
    return {...after, recorded: true};
  } finally {
    await locks.deleteOne({_id: 'schema', token}, {writeConcern: {w: 'majority'}});
  }
}

// Auth checks constraints once per initialized service, without applying DDL.
export async function assertAuthIndexes(db: Db) {
  for (const collection of foundationMigration.collections.filter(item => item.name !== 'projects')) {
    const indexes = await db.collection(collection.name).listIndexes().toArray();
    if (collection.indexes.some(index => !indexes.some(existing => indexMatches(existing, index)))) throw new Error('Required authentication indexes are missing. Run npm run db:migrate.');
  }
}
