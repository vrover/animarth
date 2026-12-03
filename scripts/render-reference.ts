import path from 'node:path';
import {readFile} from 'node:fs/promises';
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {buildSceneCaptions} from '../src/lib/narration';

const directory = path.resolve('artifacts/reference');
const publicDir = path.join(directory,'media');
const frame = (seconds: number) => Math.ceil(seconds*30);
async function main() {
  const clips = await Promise.all([0,1,2].map(async i => {
    const {alignment} = JSON.parse(await readFile(path.join(publicDir,i+'.json'),'utf8'));
    const text: string = alignment.characters.join('');
    function at(phrase: string) {
      const index = text.indexOf(phrase);
      if(index<0) throw new Error('Missing spoken cue: '+phrase);
      return frame(alignment.character_start_times_seconds[Array.from(text.slice(0,index)).length]);
    }
    const captions = buildSceneCaptions(text,alignment);
    return {at,captions,end:frame(captions.at(-1)!.end)};
  }));
  const harvest = clips[0].at('शुरुआत')-3;
  const prices = harvest+clips[1].end+6;
  const close = prices+clips[2].end+6;
  const frames = close+65;
  const tracks = clips.map((clip,i)=>({from:[0,harvest,prices][i],frames:[harvest,prices-harvest,close-prices][i],audio:i+'.mp3',captions:clip.captions}));
  const shots = [
    {from:0,frames:harvest,image:'field.png',zoom:1.13,dark:0,kicker:'पुणे  /  एक एकड़ का उदाहरण',beats:[
      {at:0,label:'गेंदे की खेती',value:'कमाई कितनी?'}]},
    {from:harvest,frames:prices-harvest,image:'market.png',zoom:1.17,dark:0,kicker:'कटाई से मंडी तक',beats:[
      {at:clips[1].at('चार हजार'),label:'कुल कटाई',value:'4,000 किलो'},
      {at:clips[1].at('छत्तीस सौ'),label:'छँटाई के बाद बिकने योग्य',value:'3,600 किलो'},
      {at:clips[1].at('पचपन हजार'),label:'एक एकड़ का कुल खर्च',value:'₹55,000'}]},
    {from:prices,frames:close-prices,image:'market.png',zoom:1.06,dark:.46,kicker:'एक उपज  /  दो भाव',beats:[
      {at:0,label:'बिक्री भाव',value:'₹25 / किलो'},
      {at:clips[2].at('पैंतीस हजार'),label:'₹25 / किलो पर',value:'₹35,000 मुनाफ़ा',detail:'₹90,000 बिक्री − ₹55,000 खर्च'},
      {at:clips[2].at('पंद्रह रुपये'),label:'बिक्री भाव',value:'₹15 / किलो'},
      {at:clips[2].at('एक हजार'),label:'₹15 / किलो पर',value:'₹1,000 घाटा',detail:'₹54,000 बिक्री − ₹55,000 खर्च',color:'#ffbe93'}]},
    {from:close,frames:frames-close,image:'field.png',zoom:1.08,dark:.2,kicker:'एक एकड़ का उदाहरण',beats:[
      {at:0,label:'लागत वसूलने का भाव',value:'₹15.28 / किलो',detail:'₹55,000 ÷ 3,600 किलो'}]},
  ];
  const inputProps={frames,tracks,shots};
  const serveUrl=await bundle({entryPoint:path.resolve('src/video/reference-index.tsx'),publicDir,outDir:path.join(directory,'bundle')});
  const composition=await selectComposition({serveUrl,id:'EditorialReference',inputProps});
  await renderStill({serveUrl,composition,inputProps,frame:45,output:path.join(directory,'cover.png')});
  await renderMedia({serveUrl,composition,inputProps,codec:'h264',audioCodec:'aac',pixelFormat:'yuv420p',crf:19,concurrency:3,outputLocation:path.join(directory,'marigold-reference-hi.mp4')});
  console.log('Rendered '+frames+' frames.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});

