import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {validateBrief} from '../src/lib/projects';
import {buildSceneCaptions} from '../src/lib/narration';
import {connectDatabase, readDatabaseConfig} from '../src/server/db/connection';
import {acceptNarration, getNarrationAudio, hasOlderNarration, latestNarration, narrateScene, prepareNarration, saveCaptionCorrection} from '../src/server/narration-jobs';
import {buildPreviewTimeline} from '../src/lib/preview';
import {saveProject} from '../src/server/projects';
import {createR2Storage} from '../src/server/storage/r2';
import {editStoryboard, type Edit} from '../src/server/storyboard-store';

const connection = await connectDatabase(readDatabaseConfig());
const owner = randomUUID();
const realFetch = globalThis.fetch;
const fixtureBytes = Buffer.from('R2 content fixture');
let calls = 0;
let remaining = 10_000;
let uncertain = false;
let stage = 'approved storyboard fixture';
const scene = {title: 'पानी', narration: 'पानी गरम होता है।', visualDescription: 'धूप दिखाएँ।', layout: 'diagram', labels: ['पानी'], sourceNumbers: []};

try {
  const input = validateBrief({brief: {topic: 'जल चक्र', language: 'hi-IN', targetSeconds: 30}});
  const {project} = await saveProject(connection, owner, randomUUID(), input);
  const scope = {ownerId: owner, projectId: project.id, briefRevisionId: project.currentRevisionId};
  const {insertedId: jobId} = await connection.db.collection<{_id: string; [field: string]: unknown}>('planningJobs').insertOne({
    _id: randomUUID(), ownerId: owner, projectId: project.id, revisionId: project.currentRevisionId,
    requestKey: randomUUID(), model: 'fixture', state: 'succeeded', createdAt: new Date(), deadline: new Date(),
    storyboard: {hook: 'पानी कहाँ जाता है?', scenes: [scene, scene, {...scene, narration: 'बादल बनते हैं।'}]},
  });
  const edit = (action: Edit) => editStoryboard(connection, scope, randomUUID(), action);
  const version = await edit({kind: 'open', jobId});
  const approve = (v: typeof version) => edit({kind: 'approve', versionId: v.id, hash: v.hash});
  const accept = (v: typeof version, key = randomUUID()) => acceptNarration(connection, owner, project.id, v.id, key);
  await assert.rejects(accept(version), /Approve/);
  await approve(version);
  const read = (v: typeof version) => latestNarration(connection, owner, project.id, v.id);
  const run = async (id: string) => {
    const count = await prepareNarration(connection, id);
    for (let i = 0; i < count && await narrateScene(connection, id, i); i++) { /* Scene order is stable. */ }
  };
  globalThis.fetch = async (resource, init) => {
    const url = String(resource);
    if (url.endsWith('/v1/user/subscription')) return Response.json({character_count: 0, character_limit: remaining});
    assert.match(url, /api\.elevenlabs\.io\/v1\/text-to-speech\/.+\/with-timestamps/);
    calls++;
    const body = JSON.parse(String(init?.body));
    assert.equal(body.language_code, 'hi');
    if (uncertain) throw new Error('Simulated transport failure after submission');
    const chars = [...String(body.text)];
    return Response.json({
      audio_base64: fixtureBytes.toString('base64'),
      alignment: {
        characters: chars,
        character_start_times_seconds: chars.map((_, i) => i * 0.05),
        character_end_times_seconds: chars.map((_, i) => (i + 1) * 0.05),
      },
    });
  };

  stage = 'included allowance and approval gating';
  remaining = 0;
  await run((await accept(version))._id);
  assert.match((await read(version))?.message ?? '', /included/);
  assert.equal(calls, 0);
  remaining = 10_000;

  stage = 'per-scene generation and private audio';
  const key = randomUUID();
  const job = await accept(version, key);
  assert.equal((await accept(version, key))._id, job._id);
  await run(job._id);
  const ready = await read(version);
  assert.equal(ready?.state, 'ready');
  assert.equal(ready.scenes.length, 3);
  assert.equal(ready.scenes[0].captions[0].text, scene.narration);
  assert.equal(calls, 2);
  assert.throws(() => buildSceneCaptions('पानी', null), /does not match/);
  const link = await getNarrationAudio(connection, owner, project.id, version.id, job._id, version.content.scenes[0].id);
  const response = await realFetch(link, {headers: {Range: 'bytes=0-1'}, signal: AbortSignal.timeout(10_000)});
  assert.equal(response.status, 206);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), fixtureBytes.subarray(0, 2));
  await assert.rejects(getNarrationAudio(connection, randomUUID(), project.id, version.id, job._id, version.content.scenes[0].id));

  stage = 'caption edits and preview timeline';
  const first = ready.scenes[0];
  const corrected = first.captions.map(cue => ({...cue, text: 'सुधारा हुआ कैप्शन', start: cue.start + 0.05}));
  const captionEdit = {versionId: version.id, jobId: job._id, sceneId: first.id, expectedVersion: 0, cues: corrected};
  const keyForCaptions = randomUUID();
  const captionSaved = await saveCaptionCorrection(connection, owner, project.id, captionEdit, keyForCaptions);
  assert.equal(captionSaved.captionVersion, 1);
  assert.deepEqual(await saveCaptionCorrection(connection, owner, project.id, captionEdit, keyForCaptions), captionSaved);
  await assert.rejects(saveCaptionCorrection(connection, owner, project.id, captionEdit, randomUUID()), /another tab/);
  await assert.rejects(saveCaptionCorrection(connection, owner, project.id, {...captionEdit, expectedVersion: 1,
    cues: [{text: 'Outside the clip', start: 0, end: 181}]}, randomUUID()), /fit within/);
  assert.equal((await read(version))?.scenes[0].captions[0].text, 'सुधारा हुआ कैप्शन');
  assert.equal(calls, 2);
  const timeline = buildPreviewTimeline(version.content.scenes, ready.scenes.map((media, index) => ({
    id: media.id, src: '/mock-audio', duration: index === 0 ? 2.1 : 1.5, captions: media.captions,
  })));
  assert.equal(timeline.scenes[0].audioFrames, 63);
  assert.equal(timeline.scenes[1].from, timeline.scenes[0].durationInFrames);
  assert.equal(timeline.durationInFrames, timeline.scenes.reduce((total, entry) => total + entry.durationInFrames, 0));

  stage = 'reuse after visual edits';
  const visual = await edit({kind: 'save', versionId: version.id, content: {...version.content, scenes: version.content.scenes.map((s, i) =>
    i === 0 ? {...s, title: 'जल चक्र'} : s)}});
  await approve(visual);
  await run((await accept(visual))._id);
  assert.equal((await read(visual))?.state, 'ready');
  assert.equal((await read(visual))?.scenes[0].captionVersion, 1);
  assert.equal(calls, 2);

  stage = 'pronunciation override reuses the other scenes';
  const spoken = await edit({kind: 'save', versionId: visual.id, content: {...visual.content, scenes: visual.content.scenes.map((s, i) =>
    i === 0 ? {...s, spokenOverride: 'पा नी गरम होता है।'} : s)}});
  await approve(spoken);
  assert.equal(await hasOlderNarration(connection, owner, project.id, spoken.id), true);
  await run((await accept(spoken))._id);
  const spokenAudio = await read(spoken);
  assert.equal(spokenAudio?.state, 'ready');
  assert.equal(spokenAudio.scenes[0].captionVersion, 0);
  assert.match(spokenAudio.scenes[0].captions[0].text, /^पा नी/);
  assert.equal(calls, 3);

  stage = 'uncertain provider result blocks duplicate synthesis';
  const newText = await edit({kind: 'save', versionId: spoken.id, content: {...spoken.content, scenes: spoken.content.scenes.map((s, i) =>
    i === 0 ? {...s, narration: 'धूप से पानी उड़ता है।', spokenOverride: undefined} : s)}});
  await approve(newText);
  uncertain = true;
  await run((await accept(newText))._id);
  assert.equal((await read(newText))?.retryable, false);
  assert.equal(calls, 4);
  await run((await accept(newText))._id);
  assert.equal(calls, 4);
  console.log('Narration check passed. The provider was mocked and test media were temporary.');
} catch {
  console.error(`Narration check failed during ${stage}.`);
  process.exitCode = 1;
} finally {
  globalThis.fetch = realFetch;
  const storage = createR2Storage();
  try {
    const assets = await connection.db.collection<{projectId: string; mediaEpoch: number; audioId: string; alignmentId: string}>('narrationClips')
      .find({ownerId: owner}).toArray();
    for (const asset of assets) {
      const scope = {ownerId: owner, projectId: asset.projectId, mediaEpoch: asset.mediaEpoch};
      await storage.remove({...scope, assetId: asset.audioId, kind: 'audio'});
      await storage.remove({...scope, assetId: asset.alignmentId, kind: 'alignment'});
    }
    await connection.db.collection<{_id: string}>('narrationSlots').deleteOne({_id: owner});
    for (const name of ['captionCorrections', 'narrationClips', 'narrationJobs', 'storyboardApprovals', 'storyboardHeads', 'storyboardRevisions', 'planningJobs', 'commands', 'revisions', 'projects']) {
      await connection.db.collection(name).deleteMany({ownerId: owner});
    }
  } finally {storage.close(); await connection.client.close();}
}
