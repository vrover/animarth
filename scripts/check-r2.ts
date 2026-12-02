import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createR2Storage, type MediaObject} from '../src/server/storage/r2';

const ref: MediaObject = {
  ownerId: randomUUID(), projectId: randomUUID(), mediaEpoch: 1, assetId: randomUUID(), kind: 'alignment',
};
const body = Buffer.from(JSON.stringify({check: randomUUID()}));
const storage = createR2Storage();
let stage = 'upload';
try {
  const written = await storage.upload(ref, body);
  stage = 'retry';
  assert.deepEqual(await storage.upload(ref, body), written);
  await assert.rejects(storage.upload(ref, Buffer.from('{}')), /does not match/);

  stage = 'presigned download';
  const link = await storage.signRead(ref, 60);
  const response = await fetch(link, {signal: AbortSignal.timeout(10_000)});
  assert.equal(response.status, 200);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), body);

  stage = 'private access';
  const unsigned = new URL(link);
  unsigned.search = '';
  const privateResponse = await fetch(unsigned, {signal: AbortSignal.timeout(10_000)});
  await privateResponse.body?.cancel();
  assert.ok([400, 401, 403].includes(privateResponse.status));

  stage = 'deletion';
  await storage.remove(ref);
  await storage.remove(ref);
  const deleted = await fetch(link, {signal: AbortSignal.timeout(10_000)});
  await deleted.body?.cancel();
  assert.equal(deleted.status, 404);
  console.log('R2 adapter check passed. Temporary object deleted.');
} catch {
  console.error(`R2 adapter check failed during ${stage}.`);
  process.exitCode = 1;
  try {await storage.remove(ref);}
  catch {console.error('Could not clean up the isolated R2 test object.');}
} finally {
  storage.close();
}
