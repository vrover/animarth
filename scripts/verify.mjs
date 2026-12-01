import {spawnSync} from 'node:child_process';
import {readdir,stat} from 'node:fs/promises';
import path from 'node:path';
import {readJson,writeJson,out} from './common.mjs';
const packages=await readdir('node_modules/@remotion');
const compositor=packages.find(p=>p.startsWith(`compositor-${process.platform}-${process.arch}`));
if(!compositor) throw new Error('No matching Remotion compositor package');
const ffprobe=path.resolve('node_modules/@remotion',compositor,process.platform==='win32'?'ffprobe.exe':'ffprobe');
function probe(file) {
 const result=spawnSync(ffprobe,['-v','error','-show_streams','-show_format','-of','json',file],{encoding:'utf8'});
 if(result.status!==0) throw new Error(`Media probe failed: ${result.stderr}`);
 return JSON.parse(result.stdout);
}
const timeline=await readJson(`${out}/timeline.json`);
const output=`${out}/animarth-crop-rotation-hi.mp4`;
const movie=probe(output);
const audio=probe('public/generated/narration.mp3');
const videoStream=movie.streams.find(s=>s.codec_type==='video');
const audioStream=movie.streams.find(s=>s.codec_type==='audio');
if(videoStream?.codec_name!=='h264'||videoStream.width!==1080||videoStream.height!==1920||videoStream.r_frame_rate!=='30/1'||audioStream?.codec_name!=='aac') throw new Error('Unexpected export format');
const duration=Number(movie.format.duration);
if(Math.abs(duration-timeline.durationInFrames/timeline.fps)>0.15) throw new Error('Export duration disagrees with timeline');
if(Number(audio.format.duration)+timeline.audioStartFrame/timeline.fps>duration+0.05) throw new Error('Export truncates narration');
for(const scene of timeline.scenes) {
 if(scene.durationInFrames<=0) throw new Error('Empty scene');
 for(const caption of scene.captions) if(caption.start<0||caption.end<caption.start||caption.end>duration) throw new Error('Caption outside video');
}
const report={checkedAt:new Date().toISOString(),videoCodec:videoStream.codec_name,audioCodec:audioStream.codec_name,width:videoStream.width,height:videoStream.height,fps:videoStream.r_frame_rate,seconds:duration,narrationSeconds:Number(audio.format.duration),bytes:(await stat(output)).size,scenes:timeline.scenes.length,captions:timeline.scenes.flatMap(s=>s.captions).length};
await writeJson(`${out}/verification.json`,report);
console.log(JSON.stringify(report,null,2));
