import test from 'node:test';
import assert from 'node:assert/strict';
import type {Db} from 'mongodb';
import {ownerStore} from '../../src/server/auth/owner-store';
import type {OwnerBinding} from '../../src/server/auth/policy';

test('first verified session binds once; later identities and disabled owners cannot replace it', async () => {
  let stored: OwnerBinding | null = null;
  let writes = 0;
  const collection = {
    async findOne() {return stored;},
    async updateOne(_filter: unknown, update: {$setOnInsert: OwnerBinding}) {
      writes++;
      if (!stored) stored = update.$setOnInsert;
    },
  };
  const store = ownerStore({collection: () => collection} as unknown as Db, 'owner@example.com');
  const identity = {userId: 'auth-1', subject: 'google-1', email: 'owner@example.com', emailVerified: true};
  assert.equal(await store.authorize({...identity, emailVerified: false}), null);
  assert.equal(writes, 0);
  const owner = await store.authorize(identity);
  assert.ok(owner);
  assert.match(owner._id, /^[a-f0-9-]{36}$/);
  assert.equal(owner.schemaVersion, 1);
  assert.equal((await store.authorize(identity))?._id, owner._id);
  assert.equal(await store.authorize({...identity, subject: 'replacement'}), null);
  assert.equal((await store.get())?.authSubject, 'google-1');
  owner.enabled = false;
  assert.equal(await store.authorize(identity), null);
  assert.equal((await store.get())?.enabled, false);
});
