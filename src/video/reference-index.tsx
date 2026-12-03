import React from 'react';
import {AbsoluteFill, Audio, Composition, Img, interpolate, registerRoot, Sequence, staticFile, useCurrentFrame} from 'remotion';
import '@fontsource/inter/700.css';
import '@fontsource/noto-sans-devanagari/600.css';
import '@fontsource/noto-sans-devanagari/700.css';

type Beat = {at: number; label: string; value: string; detail?: string; color?: string};
type Shot = {from: number; frames: number; image: string; kicker: string; zoom: number; dark: number; beats: Beat[]};
type Track = {from: number; frames: number; audio: string; captions: {text: string; start: number; end: number}[]};
type Props = {shots: Shot[]; tracks: Track[]; frames: number};

const ink = '#fff8ec';
const accent = '#ffbd55';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
function ShotView({shot}: {shot: Shot}) {
  const frame = useCurrentFrame();
  const beat = shot.beats.filter(b => b.at <= frame).at(-1);
  const reveal = beat ? interpolate(frame-beat.at,[0,8],[0,1],clamp) : 0;
  const scale = interpolate(frame,[0,shot.frames],[1.02,shot.zoom],clamp);
  return <AbsoluteFill style={{overflow:'hidden'}}>
    <Img src={staticFile(shot.image)} style={{width:'100%',height:'100%',objectFit:'cover',transform:'scale('+scale+')',transformOrigin:'52% 40%'}}/>
    <AbsoluteFill style={{background:'linear-gradient(180deg,rgba(4,19,16,.52),transparent 29%,rgba(4,19,16,.12) 43%,rgba(4,19,16,.96) 85%),rgba(4,19,16,'+shot.dark+')'}}/>
    <div style={{position:'absolute',top:138,left:85,color:ink,fontSize:37,fontWeight:700,borderLeft:'8px solid '+accent,paddingLeft:22}}>{shot.kicker}</div>
    {beat && <div style={{position:'absolute',left:84,right:134,bottom:495,opacity:reveal,transform:'translateY('+(1-reveal)*18+'px)'}}>
      <div style={{color:accent,fontSize:38,marginBottom:14}}>{beat.label}</div>
      <div style={{color:beat.color ?? ink,fontSize:98,lineHeight:1.33,fontWeight:700}}>{beat.value}</div>
      {beat.detail && <div style={{fontSize:43,color:ink,marginTop:12}}>{beat.detail}</div>}
    </div>}
  </AbsoluteFill>;
}
function Narration({track}: {track: Track}) {
  const time = useCurrentFrame()/30;
  const cue = track.captions.find(c => c.start<=time && time<c.end);
  return <><Audio src={staticFile(track.audio)}/>{cue && <div style={{position:'absolute',bottom:275,left:75,right:125,textAlign:'center'}}>
    <span style={{display:'inline-block',padding:'12px 24px',borderRadius:10,background:'rgba(6,18,16,.9)',fontSize:42,color:ink}}>{cue.text}</span>
  </div>}</>;
}
function Film({shots,tracks}: Props) {
  return <AbsoluteFill style={{background:'#081b17',fontFamily:'Inter, "Noto Sans Devanagari", sans-serif',fontWeight:600}}>
    {shots.map(shot=><Sequence key={shot.from} from={shot.from} durationInFrames={shot.frames}><ShotView shot={shot}/></Sequence>)}
    {tracks.map(track=><Sequence key={track.from} from={track.from} durationInFrames={track.frames}><Narration track={track}/></Sequence>)}
  </AbsoluteFill>;
}
registerRoot(()=> <Composition id="EditorialReference" width={1080} height={1920} fps={30} durationInFrames={30}
  component={Film} defaultProps={{tracks:[],shots:[],frames:30} as Props} calculateMetadata={({props})=>({durationInFrames:props.frames})}/>);
