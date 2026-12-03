import {AbsoluteFill} from 'remotion';
import type {Illustration} from '../lib/illustration';

export function IllustrationStage({art,progress,title}:{art:Illustration;progress:number;title:string}) {
  return <AbsoluteFill style={{background:art.ground}}>
    <svg viewBox="0 0 360 640" width="100%" height="100%" aria-label={title}>
      <defs><linearGradient id="scene-sky" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor={art.sky}/><stop offset="100%" stopColor={art.ground}/></linearGradient></defs>
      <rect width="360" height="640" fill="url(#scene-sky)"/>
      <g transform={'translate(180 308) scale('+(1+.045*progress)+') translate(-180 -308)'}>
        {art.layers.map((layer,i)=>{
          const reveal=Math.min(1,Math.max(0,(progress-layer.at)/.20));
          const draw=layer.motion==='draw';
          return <path key={i} d={layer.path} fill={draw?'none':layer.color} stroke={draw?layer.color:'none'}
            strokeWidth={draw?2:0} strokeLinecap="round" strokeLinejoin="round" pathLength={1}
            strokeDasharray={draw?1:undefined} strokeDashoffset={draw?1-reveal:undefined}
            opacity={layer.motion==='remove'?1-reveal:layer.motion==='appear'?reveal:1}/>;
        })}
      </g>
    </svg>
    <div dir="auto" style={{position:'absolute',left:75,right:115,top:115,color:'white',fontSize:50,fontWeight:700,textShadow:'0 2px 10px #18232b'}}>{title}</div>
  </AbsoluteFill>;
}
