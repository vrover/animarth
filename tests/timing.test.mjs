import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildTimeline} from '../scripts/timing.mjs';
const make=(text)=>({characters:[...text],character_start_times_seconds:[...text].map((_,i)=>i*0.05),character_end_times_seconds:[...text].map((_,i)=>(i+1)*0.05)});
test('Hindi captions preserve combining characters and use provider timing',()=>{
 const scenes=[{narration:'मिट्टी स्वस्थ रहती है।'},{narration:'फसल बदलें।'}];
 const text=scenes.map(s=>s.narration).join('\n');
 const result=buildTimeline({scenes},make(text));
 assert.equal(result.scenes[0].captions[0].text,scenes[0].narration);
 assert.equal(result.scenes[0].captions[0].start,0.4);
 assert.equal(result.scenes[0].durationInFrames,result.scenes[1].from);
 assert.equal(result.scenes[1].from+result.scenes[1].durationInFrames,result.durationInFrames);
});
test('mismatched and malformed alignments fail instead of inventing timings',()=>{
 assert.throws(()=>buildTimeline({scenes:[{narration:'क'}]},make('ख')),/does not match/);
 const bad=make('क');bad.character_end_times_seconds=[-1];
 assert.throws(()=>buildTimeline({scenes:[{narration:'क'}]},bad),/Invalid/);
});
