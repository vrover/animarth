import test from 'node:test';
import assert from 'node:assert/strict';
import {validateBrief, ProjectError} from '../../src/lib/projects';
const valid = {brief: {topic: 'How solar panels work', language: 'en-IN', targetSeconds: 45}};
test('brief defaults remain generic and permit optional audience', () => {
  const result = validateBrief(valid);
  assert.equal(result.title, 'How solar panels work'); assert.equal(result.brief.audience, ''); assert.deepEqual(result.sources, []);
});
test('reject invalid fields, language, limits, and unsafe citation URLs', () => {
  for (const value of [
    {...valid, ownerId: 'injected'}, {...valid, brief: {...valid.brief, language: 'fr-FR'}},
    {...valid, brief: {...valid.brief, targetSeconds: 61}}, {...valid, brief: {...valid.brief, topic: ' '}},
    {...valid, sources: [{title: 'Reference', text: 'Fact', url: 'http://example.org'}]},
    {...valid, sources: [{title: 'Reference', text: 'Fact', url: 'https://user:password@example.org'}]},
    {...valid, sources: Array.from({length: 5}, () => ({title: 'Reference', text: 'a'.repeat(5000)}))},
  ]) assert.throws(() => validateBrief(value), ProjectError);
});
test('normalizes Unicode and measures code points', () => {
  const result = validateBrief({...valid, title: ' e\u0301 ', brief: {...valid.brief, topic: '🌱'.repeat(500)}});
  assert.equal(result.title, 'é'); assert.equal([...result.brief.topic].length, 500);
});
