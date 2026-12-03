import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {parseIllustration} from '../../src/lib/illustration';
import {buildPreviewTimeline} from '../../src/lib/preview';
import {IllustrationStage} from '../../src/video/illustration-stage';

const layers=Array.from({length:12},(_,i)=>({path:'M0 430 L'+(60+i*12)+' '+(200+i*4)+' L360 480 Z',color:'#78543A',motion:i===7?'remove':'hold',at:.3}));
const drawing={sky:'#98B3BC',ground:'#C7A57A',layers};
test('text-only artwork survives the timeline shared by the player and MP4 worker',()=>{
  const art=parseIllustration(drawing);
  const scene={id:'a',title:'Excavation',layout:'hero' as const,labels:[],art};
  const timeline=buildPreviewTimeline([scene],[{id:'a',src:'a.mp3',duration:3,captions:[]}]);
  assert.deepEqual(timeline.scenes[0].art,art);
  assert.equal(timeline.scenes[0].shots,undefined);
  const frame=(progress:number)=>renderToStaticMarkup(createElement(IllustrationStage,{art,title:scene.title,progress}));
  assert.equal((frame(0).match(/<path /g) ?? []).length,layers.length);
  assert.doesNotMatch(frame(0),/opacity="0"/);
  assert.match(frame(.8),/opacity="0"/);
});
test('incomplete geometry and untrusted markup are rejected before storage',()=>{
  assert.throws(()=>parseIllustration({...drawing,layers:layers.slice(0,2)}));
  for(const change of [{path:'M0 0<script>'},{color:'url(https://example.com)'},{motion:'script'},{at:12}])
    assert.throws(()=>parseIllustration({...drawing,layers:[{...layers[0],...change},...layers.slice(1)]}));
});
