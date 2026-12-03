import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {buildPreviewTimeline} from '../../src/lib/preview';
import {parseSceneVisual} from '../../src/lib/scene-visual';
import {SceneVisualStage} from '../../src/video/scene-visual';
import {ComposedSceneStage} from '../../src/video/composed-scenes';

test('preview carries topic-specific symbols and motion for scenes with the same layout', () => {
  const common = {title: 'Process', narration: 'Here is a process.', visualDescription: 'Two elements.', layout: 'diagram' as const, sourceNumbers: [], labels: []};
  const evaporation = parseSceneVisual({arrangement: 'cluster', elements: [
    {symbol: 'sun', motion: 'pulse', label: 'धूप'}, {symbol: 'droplet', motion: 'rise', label: 'वाष्प'},
  ]});
  const electricity = parseSceneVisual({arrangement: 'flow', elements: [
    {symbol: 'panel', motion: 'appear', label: ''}, {symbol: 'battery', motion: 'grow', label: 'Storage'},
  ]});
  const timeline = buildPreviewTimeline([
    {...common, id: 'evaporation', visualPlan: evaporation}, {...common, id: 'electricity', visualPlan: electricity},
  ], ['evaporation', 'electricity'].map(id => ({id, src: '/audio', duration: 2, captions: []})));
  const markup = (index: number, frame: number) => {
    const plan = timeline.scenes[index].visualPlan;
    assert.equal(plan?.version, 1);
    return renderToStaticMarkup(createElement(SceneVisualStage, {plan, accent: '#ddd', frame, fps: 30}));
  };
  assert.match(markup(0, 25), /lucide-sun/);
  assert.match(markup(0, 25), /lucide-droplet/);
  assert.match(markup(0, 25), /वाष्प/);
  assert.match(markup(0, 25), /translateY\(-38px\)/);
  assert.match(markup(1, 25), /lucide-battery/);
  assert.doesNotMatch(markup(1, 25), /lucide-droplet/);
  assert.match(markup(1, 25), /stroke-dasharray="9 7"/);
});

test('composed actions change the setting during playback without relying on labels or captions', () => {
  const still = (action: Parameters<typeof ComposedSceneStage>[0]['action'], progress: number) =>
    renderToStaticMarkup(createElement(ComposedSceneStage, {action, progress}));
  assert.match(still('rice-sow', .88), /data-part="spreading-water"[^>]*opacity="0.82"/);
  assert.match(still('rice-germinate', .9), /data-part="roots"[^>]*scale\(1 1\)/);
  assert.match(still('rice-harvest', 0), /data-part="standing-rice"/);
  assert.doesNotMatch(still('rice-harvest', 1), /data-part="standing-rice"/);
  assert.match(still('rice-harvest', .55), /data-part="cutting-blade"/);
  assert.match(still('solar-capture', .7), /data-part="sunbeam"/);
  assert.match(still('solar-charge', 1), /data-part="battery"/);
  assert.match(still('solar-power', 0), /data-part="house-window"[^>]*fill="#39475D"/);
  assert.match(still('solar-power', 1), /data-part="house-window"[^>]*fill="#FFDA83"/);
});

test('new plans must choose a known composed action or explicitly choose diagram', () => {
  assert.deepEqual(parseSceneVisual({action: 'rice-harvest'}, true), {version: 2, action: 'rice-harvest'});
  assert.throws(() => parseSceneVisual({action: 'arbitrary-animation'}, true), /unsupported/i);
  assert.throws(() => parseSceneVisual({arrangement: 'focus', elements: []}, true), /choose/i);
  assert.throws(() => parseSceneVisual({action: 'solar-charge', arrangement: 'flow'}, true), /unsupported/i);
});

test('farm and market plans render distinct animated scenes in the shared composition', () => {
  const scenes = [
    ['flower-harvest', 'picked-flower'],
    ['produce-weigh', 'scale-needle'],
    ['market-delivery', 'market-truck'],
    ['expense-ledger', 'ledger-entry'],
    ['price-compare', 'price-tag'],
  ] as const;
  for (const [action, part] of scenes) {
    const plan = parseSceneVisual({action}, true);
    assert.equal(plan.version, 2);
    const marker = new RegExp(`data-part="${part}"[^>]*`);
    const partAt = (progress: number) => renderToStaticMarkup(createElement(ComposedSceneStage, {action: plan.action, progress})).match(marker)?.[0];
    const start = partAt(0);
    const end = partAt(1);
    assert.ok(start && end, `${action} renders ${part}`);
    assert.notEqual(start, end, `${part} changes during playback`);
  }
});

test('visual plans reject unsupported assets and incompatible arrangements', () => {
  const element = {symbol: 'sun', motion: 'rise', label: ''};
  assert.throws(() => parseSceneVisual({arrangement: 'focus', elements: [{...element, symbol: 'https://example.com/a.svg'}]}), /supported symbol/);
  assert.throws(() => parseSceneVisual({arrangement: 'cycle', elements: [element]}), /needs 3–4/);
  assert.throws(() => parseSceneVisual({version: 2, arrangement: 'focus', elements: [element]}), /version/);
});
