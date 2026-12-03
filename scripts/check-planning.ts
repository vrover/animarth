// Exercises Atlas transactions and the provider contract with isolated fixtures.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {connectDatabase, readDatabaseConfig} from '../src/server/db/connection';
import {readProject, saveProject} from '../src/server/projects';
import {acceptPlan, dispatchPlan, executePlan, latestPlan} from '../src/server/planning-jobs';
import {validateBrief} from '../src/lib/projects';
import {generatePlan, parseStoryboard} from '../src/server/gemini-plan';
import {alternatePlannerModel, defaultPlannerModel} from '../src/lib/storyboard';
import {editStoryboard, readStoryboard} from '../src/server/storyboard-store';

const connection = await connectDatabase(readDatabaseConfig());
const owner = randomUUID();
const realFetch = globalThis.fetch;
let calls = 0;
let stage = 'draft setup';
const scene = {title: 'Planting', narration: 'Plant the seeds.', visualDescription: 'Show seeds landing in a paddy.', layout: 'diagram', labels: ['Planting'], sourceNumbers: [1],
  visualPlan: {version: 2, action: 'rice-sow'}};
const diagram = {...scene, title: 'The crop cycle', visualDescription: 'Use an arrow to link a seed and a plant.',
  visualPlan: {version: 1, arrangement: 'flow', elements: [{symbol: 'seed', motion: 'appear', label: ''}, {symbol: 'sprout', motion: 'grow', label: ''}]}};
const storyboard = {hook: 'How does rice grow?', scenes: [scene, scene, diagram]};
const providerStoryboard = {...storyboard, scenes: [scene, scene, {...diagram, visualPlan: {...diagram.visualPlan, action: 'diagram'}}]};
try {
  const input = validateBrief({brief: {topic: 'Rice cultivation', language: 'en-IN', targetSeconds: 30}, sources: [{title: 'Cultivation notes', text: 'Rice plants grow from seeds.'}]});
  const {project} = await saveProject(connection, owner, randomUUID(), input);
  const key = randomUUID();
  stage = 'acceptance and idempotency';
  const accepts = await Promise.all([
    acceptPlan(connection, owner, project.id, project.currentRevisionId, key),
    acceptPlan(connection, owner, project.id, project.currentRevisionId, key),
  ]);
  const job = accepts[0];
  assert.equal(job.model, process.env.GEMINI_MODEL?.trim() || defaultPlannerModel);
  assert.equal(accepts[1]._id, job._id);
  assert.equal(await latestPlan(connection, randomUUID(), project.id, job._id), null);
  let dispatches = 0;
  const dispatch = () => dispatchPlan(connection, job, async () => {dispatches++;});
  await Promise.all([dispatch(), dispatch()]);
  assert.equal(dispatches, 1);

  stage = 'provider contract and claim deduplication';
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://generativelanguage.googleapis.com/v1beta/interactions');
    calls++;
    const request = JSON.parse(String(init?.body));
    assert.equal(request.store, false);
    assert.ok(request.response_format.schema.properties.scenes.items.required.includes('visualPlan'));
    assert.equal((init?.headers as Record<string, unknown>)['Api-Revision'], '2026-05-20');
    return Response.json({id: 'fixture', status: 'completed', model: request.model, usage: {total_tokens: 90},
      steps: [{type: 'model_output', content: [{type: 'text', text: JSON.stringify(providerStoryboard)}]}]});
  };
  assert.throws(() => parseStoryboard(storyboard, 0), /references/);
  const changed = await saveProject(connection, owner, randomUUID(), {...input, title: 'Newer brief'}, {id: project.id, expectedRevisionId: project.currentRevisionId});
  await Promise.all([executePlan(connection, job._id), executePlan(connection, job._id)]);
  assert.equal(calls, 1);
  const complete = await latestPlan(connection, owner, project.id);
  assert.equal(complete?.state, 'succeeded');
  assert.deepEqual(complete.storyboard, storyboard);
  assert.equal(complete.revisionId, project.currentRevisionId);
  assert.equal(complete.provider?.totalTokens, 90);
  assert.equal((await readProject(connection.db, owner, project.id)).currentRevisionId, changed.project.currentRevisionId);

  stage = 'Gemini capacity recovery';
  const providerFixture = globalThis.fetch;
  let attempts = 0;
  globalThis.fetch = async (...args) => {
    attempts++;
    return attempts <= 2 ? Response.json({error: {status: 'UNAVAILABLE'}}, {status: 503}) : providerFixture(...args);
  };
  const recovered = await generatePlan(changed.project.content, job.model);
  assert.equal(attempts, 3);
  assert.ok('storyboard' in recovered);

  stage = 'Gemini capacity error after retry limit';
  attempts = 0;
  globalThis.fetch = async () => {
    attempts++;
    return Response.json({}, {status: 503});
  };
  const unavailable = await generatePlan(changed.project.content, job.model);
  assert.equal(attempts, 3);
  assert.ok('message' in unavailable);
  assert.match(unavailable.message, /temporarily unavailable/);

  stage = 'Gemini Retry-After beyond the job budget';
  attempts = 0;
  globalThis.fetch = async () => {
    attempts++;
    return Response.json({}, {status: 503, headers: {'Retry-After': '120'}});
  };
  await generatePlan(changed.project.content, job.model);
  assert.equal(attempts, 1);

  stage = 'provider failure and slot release';
  globalThis.fetch = async () => Response.json({}, {status: 429});
  const newer = await acceptPlan(connection, owner, project.id, changed.project.currentRevisionId, randomUUID());
  await executePlan(connection, newer._id);
  assert.match((await latestPlan(connection, owner, project.id, newer._id))?.message ?? '', /quota/);
  stage = 'explicit alternate model';
  const alternateKey = randomUUID();
  const alternate = await acceptPlan(connection, owner, project.id, changed.project.currentRevisionId, alternateKey, alternatePlannerModel);
  assert.equal(alternate.model, alternatePlannerModel);
  assert.equal((await acceptPlan(connection, owner, project.id, changed.project.currentRevisionId, alternateKey, alternatePlannerModel))._id, alternate._id);
  await assert.rejects(acceptPlan(connection, owner, project.id, changed.project.currentRevisionId, alternateKey), /another revision or model/);
  globalThis.fetch = async (...args) => {
    assert.equal(JSON.parse(String(args[1]?.body)).model, alternatePlannerModel);
    return providerFixture(...args);
  };
  await executePlan(connection, alternate._id);
  const alternateResult = await latestPlan(connection, owner, project.id, alternate._id);
  assert.equal(alternateResult?.state, 'succeeded');
  assert.equal(alternateResult.provider?.model, alternatePlannerModel);

  stage = 'editable storyboard and exact approval';
  const scope = {ownerId: owner, projectId: project.id, briefRevisionId: changed.project.currentRevisionId};
  const original = await editStoryboard(connection, scope, randomUUID(), {kind: 'open', jobId: alternate._id});
  assert.deepEqual(original.content.scenes[0].visualPlan, scene.visualPlan);
  const edit = {kind: 'save', versionId: original.id, content: {...original.content,
    hook: 'From seed to rice', scenes: [...original.content.scenes].reverse()}} as const;
  const saveKey = randomUUID();
  const saved = await editStoryboard(connection, scope, saveKey, edit);
  assert.equal(saved.number, 2);
  assert.equal(saved.content.scenes[0].id, original.content.scenes.at(-1)?.id);
  assert.equal((await editStoryboard(connection, scope, saveKey, edit)).id, saved.id);
  await assert.rejects(editStoryboard(connection, scope, randomUUID(), {kind: 'approve', versionId: original.id, hash: original.hash}), /changed/);
  await assert.rejects(editStoryboard(connection, scope, randomUUID(), {kind: 'approve', versionId: saved.id, hash: original.hash}), /changed/);
  assert.equal((await editStoryboard(connection, scope, randomUUID(), {kind: 'approve', versionId: saved.id, hash: saved.hash})).approved, true);
  assert.equal(await readStoryboard(connection.db, {...scope, ownerId: randomUUID()}), null);

  stage = 'scene regeneration and explicit apply';
  const target = {versionId: saved.id, sceneId: saved.content.scenes[1].id, direction: 'Explain the cycle in everyday words.'};
  const candidate = {...scene, title: 'A seed sprouts', narration: 'The roots grow down and a shoot grows up.',
    visualDescription: 'Show roots growing below the soil and a shoot emerging.', visualPlan: {version: 2, action: 'rice-germinate'}};
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    assert.equal(JSON.parse(body.input).selectedSceneId, target.sceneId);
    assert.equal(body.response_format.schema.properties.scenes, undefined);
    return Response.json({status: 'completed', steps: [{type: 'model_output', content: [{type: 'text', text: JSON.stringify(candidate)}]}]});
  };
  const proposal = await acceptPlan(connection, owner, project.id, scope.briefRevisionId, randomUUID(), undefined, target);
  await executePlan(connection, proposal._id);
  assert.equal((await latestPlan(connection, owner, project.id, undefined, true))?.proposal?.title, candidate.title);
  assert.equal((await latestPlan(connection, owner, project.id))?._id, alternate._id);
  assert.equal((await readStoryboard(connection.db, scope))?.id, saved.id);
  const applied = await editStoryboard(connection, scope, randomUUID(), {kind: 'apply', versionId: saved.id, jobId: proposal._id});
  assert.equal(applied.approved, false);
  assert.deepEqual(applied.content.scenes[1], {...candidate, id: target.sceneId});
  assert.deepEqual(applied.content.scenes[0], saved.content.scenes[0]);
  assert.deepEqual(applied.content.scenes[2], saved.content.scenes[2]);
  await assert.rejects(editStoryboard(connection, scope, randomUUID(), {kind: 'apply', versionId: applied.id, jobId: proposal._id}), /changed/);
  await saveProject(connection, owner, randomUUID(), {...input, title: 'Brief changed again'}, {id: project.id, expectedRevisionId: scope.briefRevisionId});
  await assert.rejects(editStoryboard(connection, scope, randomUUID(), {kind: 'approve', versionId: applied.id, hash: applied.hash}), /changed/);
  console.log('Planning check passed. No AI credits used.');
} catch {
  console.error(`Planning check failed at ${stage}.`);
  process.exitCode = 1;
} finally {
  globalThis.fetch = realFetch;
  try {
    await connection.db.collection<{_id: string}>('planningSlots').deleteOne({_id: owner});
    for (const name of ['storyboardApprovals', 'storyboardRevisions', 'storyboardHeads', 'planningJobs', 'commands', 'revisions', 'projects']) {
      await connection.db.collection(name).deleteMany({ownerId: owner});
    }
  } finally {await connection.client.close();}
}
