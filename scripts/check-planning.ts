// Exercises Atlas transactions and the provider contract with isolated fixtures.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {connectDatabase, readDatabaseConfig} from '../src/server/db/connection';
import {readProject, saveProject} from '../src/server/projects';
import {acceptPlan, dispatchPlan, executePlan, latestPlan} from '../src/server/planning-jobs';
import {validateBrief} from '../src/lib/projects';
import {generatePlan, parseStoryboard} from '../src/server/gemini-plan';
import {alternatePlannerModel, defaultPlannerModel} from '../src/lib/storyboard';

const connection = await connectDatabase(readDatabaseConfig());
const owner = randomUUID();
const realFetch = globalThis.fetch;
let calls = 0;
let stage = 'draft setup';
const scene = {title: 'Evaporation', narration: 'Sunlight warms the water.', visualDescription: 'Show rising droplets.', layout: 'diagram', labels: ['Sunlight'], sourceNumbers: [1]};
const storyboard = {hook: 'Where does rain come from?', scenes: [scene, scene, scene]};
try {
  const input = validateBrief({brief: {topic: 'Water cycle', language: 'en-IN', targetSeconds: 30}, sources: [{title: 'Water notes', text: 'Water evaporates.'}]});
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
    assert.equal((init?.headers as Record<string, unknown>)['Api-Revision'], '2026-05-20');
    return Response.json({id: 'fixture', status: 'completed', model: request.model, usage: {total_tokens: 90},
      steps: [{type: 'model_output', content: [{type: 'text', text: JSON.stringify(storyboard)}]}]});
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
  console.log('Planning check passed. No AI credits used.');
} catch {
  console.error(`Planning check failed at ${stage}.`);
  process.exitCode = 1;
} finally {
  globalThis.fetch = realFetch;
  try {
    await connection.db.collection<{_id: string}>('planningSlots').deleteOne({_id: owner});
    for (const name of ['planningJobs', 'commands', 'revisions', 'projects']) {
      await connection.db.collection(name).deleteMany({ownerId: owner});
    }
  } finally {await connection.client.close();}
}
