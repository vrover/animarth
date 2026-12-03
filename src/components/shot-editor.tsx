'use client';
import {useState} from 'react';
import {defaultPoints,effects,type Shot,type VisualAsset} from '../lib/shots';
import {Button} from './ui';

export function ShotEditor({shots,assets,url,onChange,onSave,onDiscard,dirty,busy}:{shots:Shot[];assets:VisualAsset[];url:string;
  onChange:(v:Shot[])=>void;onSave:()=>void;onDiscard:()=>void;dirty:boolean;busy:boolean}) {
  const [selection,select]=useState(0);
  const [vertex,setVertex]=useState(0);
  const index=Math.min(selection,shots.length-1);
  const shot=shots[index], asset=assets.find(a=>a.id===shot?.assetId);
  const point=Math.min(vertex,(shot?.points.length ?? 1)-1);
  function change(value:Partial<Shot>){onChange(shots.map((s,i)=>i===index ? {...s,...value} : s));}
  function position(x:number,y:number){change({points:shot.points.map((p,i)=>i===point ? {x,y} : p)});}
  return <fieldset disabled={busy} className="brief-fields"><legend>Visual shots</legend>
    <div className="draft-actions">{shots.map((_,i)=><Button key={i} variant={index===i?'primary':'secondary'} onClick={()=>{select(i);setVertex(0);}}>Shot {i+1}</Button>)}
      <Button variant="secondary" disabled={!assets.length || shots.length>=4} onClick={()=>{
        onChange([...shots,{assetId:assets[0].id,cue:'',effect:'frame',zoom:1,points:defaultPoints}]);select(shots.length);setVertex(0);
      }}>Add shot</Button></div>
    {!assets.length && <p className="helper">Upload images under Brief to create visual shots.</p>}
    {shot && asset && <>
      <div className="field-pair"><label>Image<select value={shot.assetId} onChange={e=>change({assetId:e.target.value})}>{assets.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <label>Motion<select value={shot.effect} onChange={e=>{change({effect:e.target.value as Shot['effect'],points:e.target.value==='trace'?shot.points:shot.points.slice(0,2)});setVertex(0);}}>{effects.map(e=><option key={e}>{e}</option>)}</select></label></div>
      {index>0 && <label>Start on spoken phrase<input value={shot.cue} maxLength={120} placeholder="Leave blank to space shots evenly" onChange={e=>change({cue:e.target.value})}/></label>}
      <label>Zoom · {shot.zoom.toFixed(1)}×<input type="range" min="1" max="3" step=".1" value={shot.zoom} onChange={e=>change({zoom:Number(e.target.value)})}/></label>
      <p className="helper">{shot.effect==='frame'?'Choose the camera focal point.':shot.effect==='trace'?'Choose a route point, then click its location on the image.':'Place two opposite corners of the region.'}</p>
      <div className="placement" style={{aspectRatio:asset.width+'/'+asset.height}} onClick={e=>{
        const r=e.currentTarget.getBoundingClientRect();position((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
      }}>
        <img alt={asset.name} src={url+'?image='+asset.id}/>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          {shot.effect==='trace' && <polyline points={shot.points.map(p=>p.x*100+','+p.y*100).join(' ')} fill="none" stroke="gold" strokeWidth="3" vectorEffect="non-scaling-stroke"/>}
          {['highlight','reveal'].includes(shot.effect) && <rect x={100*Math.min(shot.points[0].x,shot.points[1].x)} y={100*Math.min(shot.points[0].y,shot.points[1].y)} width={100*Math.abs(shot.points[0].x-shot.points[1].x)} height={100*Math.abs(shot.points[0].y-shot.points[1].y)} fill="#ffcc4422" stroke="gold" vectorEffect="non-scaling-stroke"/>}
        </svg>
        {shot.points.slice(0,shot.effect==='frame'?1:shot.effect==='trace'?10:2).map((p,i)=><span key={i} style={{left:p.x*100+'%',top:p.y*100+'%',background:i===point?'#ffd36b':'white'}}>{i+1}</span>)}
      </div>
      <div className="draft-actions">
      <label>Active point<select value={point} onChange={e=>setVertex(Number(e.target.value))}>{shot.points.slice(0,shot.effect==='frame'?1:shot.effect==='trace'?10:2).map((_,i)=><option key={i} value={i}>{i+1}</option>)}</select></label>
      {shot.effect==='trace' && <Button variant="secondary" disabled={shot.points.length>=10} onClick={()=>{change({points:[...shot.points,{x:.5,y:.5}]});setVertex(shot.points.length);}}>Add route point</Button>}
      {shot.effect==='trace' && shot.points.length>2 && <Button variant="ghost" onClick={()=>{change({points:shot.points.filter((_,i)=>i!==point)});setVertex(0);}}>Remove point</Button>}</div>
      <div className="field-pair">{(['x','y'] as const).map(axis=><label key={axis}>{axis.toUpperCase()} position (%)<input type="range" min={0} max={100} value={Math.round(shot.points[point][axis]*100)} onChange={e=>{const p={...shot.points[point],[axis]:Number(e.target.value)/100};position(p.x,p.y);}}/></label>)}</div>
      <Button variant="ghost" onClick={()=>{onChange(shots.filter((_,i)=>i!==index));select(0);setVertex(0);}}>Remove shot</Button>
    </>}
    {dirty && <div className="draft-actions"><Button onClick={onSave}>Save visual changes</Button><Button variant="ghost" onClick={onDiscard}>Discard changes</Button></div>}
  </fieldset>;
}
