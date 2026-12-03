import {AbsoluteFill,Img} from 'remotion';
import type {RenderShot} from '../lib/shots';

export function ShotStage({shots,frame,duration,title}:{shots:RenderShot[];frame:number;duration:number;title:string}) {
  const i=shots.reduce((last,s,index)=>s.start<=frame ? index : last,0);
  const shot=shots[Math.max(0,i)];
  const progress=Math.min(1,Math.max(0,(frame-shot.start)/Math.max(1,(shots[i+1]?.start ?? duration)-shot.start-1)));
  const [a,b]=shot.points;
  const photo=shot.effect==='frame';
  // The image and annotations share one coordinate system, including during camera movement.
  const fit=photo ? Math.max(1080/shot.width,1920/shot.height) : Math.min(1000/shot.width,1220/shot.height);
  const scale=fit*(1+(shot.zoom-1)*(.85+.15*progress))*(photo ? 1+.04*progress : 1);
  const w=shot.width*scale,h=shot.height*scale;
  const center=(v:number,extent:number,viewport:number)=>extent<=viewport ? (viewport-extent)/2 : Math.max(viewport-extent,Math.min(0,viewport/2-v*extent));
  const x=center(photo ? a.x : (a.x+b.x)/2,w,1080);
  const y=center(photo ? a.y : (a.y+b.y)/2,h,photo ? 1920 : 1400)+(photo ? 0 : 145);
  const region={left:Math.min(a.x,b.x)*w,top:Math.min(a.y,b.y)*h,width:Math.abs(a.x-b.x)*w,height:Math.abs(a.y-b.y)*h};
  return <AbsoluteFill style={{background:'#101918',overflow:'hidden'}}>
    <div style={{position:'absolute',left:x,top:y,width:w,height:h,overflow:'hidden'}}>
      <Img src={shot.src} style={{width:'100%',height:'100%'}}/>
      {shot.effect==='highlight' && <div style={{position:'absolute',...region,border:'6px solid #ffcf71',boxShadow:'0 0 0 6000px #08131177',borderRadius:8,opacity:Math.min(1,progress*6)}}/>}
      {shot.effect==='reveal' && <div style={{position:'absolute',...region,overflow:'hidden',border:'4px solid #ffcf71'}}>
        <div style={{height:'100%',background:'#17201f',transform:'translateY('+Math.min(100,progress*135)+'%)'}}/>
      </div>}
      {shot.effect==='trace' && <svg style={{position:'absolute',inset:0}} width="100%" height="100%" viewBox={'0 0 '+w+' '+h}>
        <polyline points={shot.points.map(p=>p.x*w+','+p.y*h).join(' ')} fill="none" stroke="#ffbc4a" strokeWidth="10" strokeLinejoin="round" strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1-Math.min(1,progress*1.4)}/>
      </svg>}
    </div>
    <AbsoluteFill style={{background:'linear-gradient(to bottom,#071211aa,transparent 20%,transparent 67%,#071211cc)'}}/>
    <div dir="auto" style={{position:'absolute',top:120,left:85,right:135,color:'#fff9ed',fontSize:51,fontWeight:700,textShadow:'0 2px 12px #081210'}}>{title}</div>
  </AbsoluteFill>;
}
