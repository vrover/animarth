import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPreviewTimeline} from '../../src/lib/preview';
import {parseShots,shotStarts,usedImages,type Shot} from '../../src/lib/shots';

const assetId='11111111-1111-4111-8111-111111111111';
const shot:Shot={assetId,effect:'trace',cue:'',zoom:1,points:[{x:.1,y:.2},{x:.8,y:.9}]};
test('placements reference project assets and stay inside the original image',()=>{
  assert.deepEqual(parseShots([shot],new Set([assetId])),[shot]);
  for(const invalid of [{zoom:Infinity},{points:[{x:-1,y:0},{x:0,y:0}]},{effect:'custom'},{assetId:'/private/image'}])
    assert.throws(()=>parseShots([{...shot,...invalid}]));
  assert.throws(()=>parseShots([shot],new Set()));
  assert.throws(()=>parseShots(Array(5).fill(shot)));
  assert.deepEqual(usedImages([{shots:[shot,shot]},{}]),[assetId]);
});
test('spoken cues cross caption boundaries and use recorded word timing',()=>{
  const shots=[shot,{...shot,cue:'प्रवेश द्वार'}, {...shot,cue:'missing'}];
  const captions=[{text:'अब',start:0,end:.4},{text:'प्रवेश',start:1.2,end:1.5},{text:'द्वार',start:1.7,end:2}];
  const starts=shotStarts(shots,captions,4);
  assert.deepEqual(starts.slice(0,2),[0,1.2]);
  assert.ok(Math.abs(starts[2]-2.6)<.001);
});
test('preview and worker resolve the same edits to the same frames with different media URLs',()=>{
  const scene={id:'s',title:'Route',layout:'diagram' as const,labels:[],shots:[shot,{...shot,cue:'go'}]};
  const audio={id:'s',duration:3,captions:[{text:'caption edit',start:0,end:2}],words:[{text:'go',start:.8,end:1}]};
  const render=(prefix:string)=>buildPreviewTimeline([scene],[{...audio,src:prefix+'audio'}],[{id:assetId,name:'Plan',width:600,height:420,src:prefix+'image'}]).scenes[0];
  assert.equal(render('/api/').shots![1].start,28);
  assert.deepEqual(render('/api/').shots!.map(s=>s.start),render('/files/').shots!.map(s=>s.start));
  assert.throws(()=>buildPreviewTimeline([scene],[{...audio,src:'audio'}]));
});
