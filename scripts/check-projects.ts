// Automated Atlas integration check. Synthetic ownership isolates all test documents.
// Only documents carrying this run's fresh owner UUID are removed in finally.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {connectDatabase, readDatabaseConfig} from '../src/server/db/connection';
import {readProject, saveProject, revisionHistory} from '../src/server/projects';
import {validateBrief, ProjectError} from '../src/lib/projects';
const owner = randomUUID();
const connection = await connectDatabase(readDatabaseConfig());
try {
  const input = validateBrief({brief: {topic: 'Automated project persistence check', language: 'hi-IN', targetSeconds: 45}});
  const key = randomUUID();
  const first = await saveProject(connection, owner, key, input);
  const replay = await saveProject(connection, owner, key, input);
  assert.equal(first.project.id, replay.project.id); assert.equal(replay.replayed, true);
  assert.equal(await connection.db.collection('projects').countDocuments({ownerId: owner}), 1);
  await assert.rejects(saveProject(connection, owner, key, {...input, title: 'Different'}), (e: unknown) => e instanceof ProjectError && e.code === 'IDEMPOTENCY_CONFLICT');
  await assert.rejects(readProject(connection.db, randomUUID(), first.project.id), (e: unknown) => e instanceof ProjectError && e.status === 404);
  const edit = {id: first.project.id, expectedRevisionId: first.project.currentRevisionId};
  await assert.rejects(saveProject(connection, owner, randomUUID(), {...input, brief: {...input.brief, language: 'en-IN'}}, edit), (e: unknown) => e instanceof ProjectError && e.code === 'LANGUAGE_LOCKED');
  const writes = await Promise.allSettled([
    saveProject(connection, owner, randomUUID(), {...input, title: 'First edit'}, edit),
    saveProject(connection, owner, randomUUID(), {...input, title: 'Competing edit'}, edit),
  ]);
  assert.equal(writes.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(writes.filter(r => r.status === 'rejected' && r.reason.code === 'REVISION_CONFLICT').length, 1);
  const current = await readProject(connection.db, owner, first.project.id);
  assert.equal(current.currentRevisionNumber, 2);
  assert.equal((await revisionHistory(connection.db, owner, first.project.id)).length, 2);
  const original = await readProject(connection.db, owner, first.project.id, first.project.currentRevisionId);
  assert.equal(original.title, input.title);
  const {hooks: _hooks, scenes: _scenes, theme: _theme, voice: _voice, ...raw} = current.content;
  const same = validateBrief({...raw, sources: raw.sources.map(({sourceId: _id, ...source}) => source)});
  const noChange = await saveProject(connection, owner, randomUUID(), same, {id: current.id, expectedRevisionId: current.currentRevisionId});
  assert.equal(noChange.project.currentRevisionNumber, 2);
  console.log('PASS: atomic persistence, replay, changed-key conflict, ownership, language lock, concurrent writes, immutable history, semantic no-op.');
} catch {
  console.error('Project integration check failed. Database details and document content are suppressed.'); process.exitCode = 1;
} finally {
  try {
    for (const name of ['commands', 'revisions', 'projects']) await connection.db.collection(name).deleteMany({ownerId: owner});
    console.log('Removed this run’s isolated test records.');
  } finally {await connection.client.close();}
}
