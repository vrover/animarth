import {bundle} from '@remotion/bundler';
import {renderMedia,renderStill,selectComposition} from '@remotion/renderer';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import type {VideoProps} from '../src/video/types';
const root=process.cwd();
const props:VideoProps=JSON.parse(await readFile('artifacts/sample/timeline.json','utf8'));
await mkdir('artifacts/sample/stills',{recursive:true});
const serveUrl=await bundle({entryPoint:path.join(root,'src/video/index.tsx'),publicDir:path.join(root,'public')});
const composition=await selectComposition({serveUrl,id:'Explainer',inputProps:props});
for(const scene of props.scenes) {
 const frame=Math.min(scene.from+Math.floor(scene.durationInFrames/2),props.durationInFrames-1);
 await renderStill({serveUrl,composition,inputProps:props,frame,output:path.join(root,`artifacts/sample/stills/scene-${scene.index+1}.png`),imageFormat:'png'});
}
if(!process.argv.includes('--stills-only')) {
 let last=-1;
 await renderMedia({serveUrl,composition,inputProps:props,codec:'h264',audioCodec:'aac',pixelFormat:'yuv420p',crf:18,concurrency:2,outputLocation:path.join(root,'artifacts/sample/animarth-crop-rotation-hi.mp4'),onProgress:({progress})=>{const p=Math.floor(progress*10);if(p!==last){last=p;console.log(`Rendering ${p*10}%`);}}});
 await writeFile('artifacts/sample/render-report.json',JSON.stringify({renderedAt:new Date().toISOString(),width:props.width,height:props.height,fps:props.fps,frames:props.durationInFrames,seconds:props.durationInFrames/props.fps,codec:'h264',audioCodec:'aac',output:'animarth-crop-rotation-hi.mp4'},null,2));
 console.log('Sample render complete.');
}
