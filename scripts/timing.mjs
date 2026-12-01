export function buildTimeline(plan, alignment, fps=30) {
  const text = plan.scenes.map(s=>s.narration).join('\n');
  const chars = alignment?.characters;
  const starts = alignment?.character_start_times_seconds;
  const ends = alignment?.character_end_times_seconds;
  if (!Array.isArray(chars) || chars.join('')!==text || chars.length!==starts?.length || chars.length!==ends?.length) throw new Error('Original-text alignment does not match narration');
  const charTimes=[];
  chars.forEach((char,i)=>{
    if (!Number.isFinite(starts[i])||!Number.isFinite(ends[i])||starts[i]<0||ends[i]<starts[i]||(i>0 && starts[i]<starts[i-1])) throw new Error('Invalid alignment timestamps');
    for(let j=0;j<char.length;j++) charTimes.push({start:starts[i],end:ends[i]});
  });
  const lead=0.4;
  let offset=0;
  const scenes = plan.scenes.map((scene,index)=>{
    const begin=offset; const end=begin+scene.narration.length; offset=end+1;
    const words = [...scene.narration.matchAll(/\S+/gu)].map(m=>({text:m[0],start:charTimes[begin+m.index].start+lead,end:charTimes[begin+m.index+m[0].length-1].end+lead}));
    const captions=[];
    let group=[];
    const flush=()=>{if(group.length) {captions.push({text:group.map(w=>w.text).join(' '),start:group[0].start,end:group.at(-1).end,words:group});group=[];}};
    for(const word of words) { if(group.length && (group.map(w=>w.text).join(' ').length+word.text.length+1>38 || group.length>=5)) flush(); group.push(word); if(/[।!?]$/.test(word.text)) flush(); }
    flush();
    return {...scene,index,from:index===0?0:Math.floor((charTimes[begin].start+lead)*fps),captions};
  });
  const durationInFrames=Math.ceil((ends.at(-1)+lead+0.8)*fps);
  scenes.forEach((scene,i)=>scene.durationInFrames=(scenes[i+1]?.from??durationInFrames)-scene.from);
  return {schemaVersion:1,fps,width:1080,height:1920,durationInFrames,audioStartFrame:Math.round(lead*fps),scenes};
}
