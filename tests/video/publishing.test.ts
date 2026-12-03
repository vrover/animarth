import assert from 'node:assert/strict';
import test from 'node:test';
import {basicScenes} from '../../src/lib/video-export';
import {youtubeMetadata} from '../../src/lib/publication';
import {stageFromHash} from '../../src/components/project-stage-nav';

test('basic render inputs exclude old art and uploaded shots while retaining the approved motion plan',()=>{
  const visualPlan={version:2 as const,action:'flower-harvest' as const};
  const scene={id:'scene',title:'Harvest',visualDescription:'Show flowers',layout:'hero' as const,labels:['crop'],sourceNumbers:[],narration:'Harvest',
    visualPlan,shots:[],art:{sky:'#ffffff',ground:'#eeeeee',layers:[]}};
  assert.deepEqual(basicScenes([scene]),[{id:'scene',title:'Harvest',layout:'hero',labels:['crop'],visualPlan}]);
});
test('YouTube approval requires explicit privacy, audience and disclosure and enforces metadata limits',()=>{
  const m={title:'Temple',description:'Credits',visibility:'private',madeForKids:false,synthetic:true};
  assert.deepEqual(youtubeMetadata(m),m);
  for(const edit of [{visibility:undefined},{synthetic:undefined},{madeForKids:'no'},{title:''},{description:'अ'.repeat(1700)}])assert.throws(()=>youtubeMetadata({...m,...edit}));
  assert.equal(stageFromHash('#publish'),'publish');
});
