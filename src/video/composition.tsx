import React from 'react';
import {AbsoluteFill,Audio,Sequence,staticFile,useCurrentFrame,useVideoConfig,interpolate,spring} from 'remotion';
import '@fontsource/noto-sans-devanagari/400.css';
import '@fontsource/noto-sans-devanagari/600.css';
import '@fontsource/noto-sans-devanagari/700.css';
import {brand} from '../config/brand';
import type {Scene, VideoProps} from './types';

const c={bg:'#112E27',paper:'#F4EFDC',green:'#BDE59B',muted:'#ABC4B5',gold:'#EDBD68'};
const clamp={extrapolateLeft:'clamp',extrapolateRight:'clamp'} as const;
const font='"Noto Sans Devanagari", sans-serif';

function Plant({x=0,y=0,kind='grain',scale=1}:{x?:number;y?:number;kind?:string;scale?:number}) {
 const f=useCurrentFrame();const grow=interpolate(f,[8,38],[0.1,1],clamp);
 return <g transform={`translate(${x} ${y}) scale(${scale})`}><g transform={`scale(1 ${grow})`}>
  <path d="M0 0 Q-12 -85 0 -195" fill="none" stroke={kind==='grain'?c.gold:c.green} strokeWidth="8" strokeLinecap="round"/>
  {[0,1,2,3].map(i=><g key={i} transform={`translate(0 ${-65-i*30})`}>
   <ellipse cx="-22" cy="-12" rx={kind==='grain'?12:27} ry="23" fill={kind==='grain'?c.gold:c.green} transform="rotate(-42 -22 -12)"/>
   <ellipse cx="22" cy="-12" rx={kind==='grain'?12:27} ry="23" fill={kind==='grain'?c.gold:c.green} transform="rotate(42 22 -12)"/>
  </g>)}
 </g></g>;
}

function Field({legume=false}:{legume?:boolean}) {
 return <svg width="760" height="530" viewBox="0 0 760 530" aria-label="Illustration of crops growing in soil">
  <ellipse cx="380" cy="400" rx="325" ry="66" fill="#203F32"/>
  <path d="M65 347 Q380 267 695 347 L695 417 Q380 505 65 417Z" fill="#70513B"/>
  <path d="M65 347 Q380 267 695 347 Q380 437 65 347" fill="#9A7350"/>
  {[150,260,380,500,610].map((x,i)=><Plant key={x} x={x} y={354+(i%2)*20} kind={legume&&i%2===0?'legume':'grain'} scale={0.75+(i%2)*0.15}/>)}
  {[150,270,410,530,640].map(x=><path key={x} d={`M${x} 375 l-12 26 m12 -26 l15 20`} stroke="#CFA879" strokeWidth="3" fill="none"/>)}
 </svg>;
}

function Hero({scene}:{scene:Scene}) {
 const final=scene.index===4;
 return <div style={{display:'flex',alignItems:'center',flexDirection:'column'}}>
  <div style={{marginTop:42,background:'#1B3D30',border:'2px solid #456349',borderRadius:36,width:820,height:560,display:'flex',alignItems:'center',justifyContent:'center',position:'relative'}}>
   <Field legume={final}/>
   <div style={{position:'absolute',bottom:25,color:c.green,fontSize:28,letterSpacing:1}}>{final?'स्थानीय समझ • बेहतर योजना':'एक खेत • बदलती फसलें'}</div>
  </div>
  <div style={{display:'flex',gap:12,marginTop:40,width:820}}>{scene.labels.map((label,i)=><div key={i} style={{flex:1,fontSize:28,textAlign:'center',padding:'24px 8px 18px',borderTop:`3px solid ${i===1?c.gold:c.green}`,color:c.paper}}>{label}</div>)}</div>
 </div>;
}

function Diagram({scene}:{scene:Scene}) {
 const f=useCurrentFrame(); const soil=scene.index===2;
 return <div style={{marginTop:38,display:'flex',alignItems:'center',flexDirection:'column'}}>
  <div style={{height:470,width:820,borderRadius:36,background:'#1B3D30',position:'relative',display:'flex',alignItems:'center',justifyContent:'center'}}>
   {soil?<><Field legume/><div style={{position:'absolute',left:45,top:38,color:c.green,border:'2px solid #71935E',padding:'8px 22px',borderRadius:30,fontSize:28}}>दलहनी फसलें</div></>:<svg width="760" height="440" viewBox="0 0 760 440">
    <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="5" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6Z" fill={c.green}/></marker></defs>
    <path d="M270 130 Q380 40 490 130 M490 310 Q380 400 270 310" fill="none" stroke={c.green} strokeWidth="7" strokeDasharray="12 9" strokeDashoffset={-f} markerEnd="url(#arrow)"/>
    <circle cx="210" cy="225" r="115" fill="#314A34"/><circle cx="550" cy="225" r="115" fill="#314A34"/>
    <Plant x={210} y={300} scale={0.72}/><Plant x={550} y={300} kind="legume" scale={0.72}/>
   </svg>}
  </div>
  <div style={{width:820,marginTop:28}}>{scene.labels.map((label,i)=><div key={i} style={{display:'flex',alignItems:'center',gap:22,marginTop:14,fontSize:35,opacity:interpolate(f,[18+i*10,30+i*10],[0,1],clamp)}}><div style={{width:40,height:40,borderRadius:20,background:i===1?c.gold:c.green,color:c.bg,textAlign:'center',fontFamily:'sans-serif',fontSize:24,lineHeight:'40px'}}>{i+1}</div>{label}</div>)}</div>
 </div>;
}

function Steps({scene}:{scene:Scene}) {
 const f=useCurrentFrame();const {fps}=useVideoConfig();
 return <div style={{width:820,margin:'50px auto 0'}}>{scene.labels.map((label,i)=>{
  const enter=spring({frame:f-i*10,fps,config:{damping:18}});
  return <div key={i} style={{transform:`translateX(${(1-enter)*60}px)`,opacity:enter,display:'flex',alignItems:'center',gap:30,height:185,borderRadius:30,background:'#234333',marginBottom:24,padding:'15px 32px',border:'1px solid #476348'}}>
   <div style={{width:88,height:88,borderRadius:26,background:i===1?c.gold:c.green,color:c.bg,display:'grid',placeItems:'center',fontSize:43,fontFamily:'sans-serif'}}>0{i+1}</div>
   <div style={{fontSize:43,fontWeight:600,flex:1}}>{label}</div>
  </div>;
 })}<div style={{fontSize:30,color:c.muted,marginTop:32,textAlign:'center'}}>असर फसल और स्थानीय हालात पर निर्भर है</div></div>;
}

// New versioned layouts can be registered here without changing the timeline or provider code.
export const layoutRegistry = {'hero':Hero,'diagram':Diagram,'steps':Steps};

function SceneView({scene}:{scene:Scene}) {
 const f=useCurrentFrame();const {fps}=useVideoConfig();
 const enter=spring({frame:f,fps,config:{damping:22}});
 const Layout=layoutRegistry[scene.layout];
 return <AbsoluteFill style={{padding:'260px 100px 0',opacity:interpolate(f,[0,8],[0,1],clamp),transform:`translateY(${(1-enter)*25}px)`}}>
  <div style={{fontSize:28,color:c.green,fontWeight:600,marginBottom:30}}>{scene.eyebrow}</div>
  <div style={{fontWeight:700,fontSize:74,lineHeight:1.38,letterSpacing:-1,minHeight:210,maxWidth:830}}>{scene.title}</div>
  <Layout scene={scene}/>
 </AbsoluteFill>;
}

export function Explainer(props:VideoProps) {
 const f=useCurrentFrame(); const t=f/props.fps;
 const caption=props.scenes.flatMap(s=>s.captions).find(c=>t>=c.start&&t<=c.end+0.08);
 const active=props.scenes.findIndex(s=>f>=s.from&&f<s.from+s.durationInFrames);
 return <AbsoluteFill style={{background:c.bg,color:c.paper,fontFamily:font}}>
  <AbsoluteFill style={{background:'radial-gradient(ellipse at 90% 10%, #30543B 0%, transparent 55%)'}}/>
  <div style={{position:'absolute',top:135,left:100,right:140,display:'flex',justifyContent:'space-between',alignItems:'center'}}>
   <span style={{fontFamily:'sans-serif',fontSize:34,fontWeight:600,letterSpacing:1}}>{brand.name}<span style={{color:c.green}}>↗</span></span>
   <span style={{fontSize:26,color:c.muted}}>खेती की समझ</span>
  </div>
  {props.scenes.map((scene,i)=><Sequence key={i} from={scene.from} durationInFrames={scene.durationInFrames}><SceneView scene={scene}/></Sequence>)}
  <Sequence from={props.audioStartFrame}><Audio src={staticFile(props.audioSrc)}/></Sequence>
  <div style={{position:'absolute',left:100,right:140,top:1480,minHeight:150,display:'flex',alignItems:'center',justifyContent:'center'}}>
   {caption&&<div style={{borderRadius:22,background:'#081C17',padding:'23px 30px 16px',textAlign:'center',fontSize:45,fontWeight:600,lineHeight:1.55}}>{caption.words.map((w,i)=><span key={i} style={{color:t>=w.start&&t<=w.end+0.04?c.gold:c.paper}}>{w.text}{i<caption.words.length-1?' ':''}</span>)}</div>}
  </div>
  <div style={{position:'absolute',left:100,right:140,top:1730,display:'flex',gap:12}}>{props.scenes.map((_,i)=><div key={i} style={{height:5,flex:1,borderRadius:3,background:i<=active?c.green:'#365044'}}/>)}</div>
  <div style={{position:'absolute',top:1770,left:100,right:140,display:'flex',justifyContent:'space-between',fontSize:22,color:c.muted}}><span>सामान्य जानकारी • स्थानीय सलाह ज़रूरी</span><span style={{fontFamily:'sans-serif'}}>Voice: ElevenLabs</span></div>
 </AbsoluteFill>;
}
