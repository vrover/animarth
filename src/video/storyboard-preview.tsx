import {AbsoluteFill, Html5Audio, Sequence, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {IllustrationStage} from './illustration-stage';
import {ShotStage} from './shot-stage';
import {brand} from '../config/brand';
import type {PreviewScene} from '../lib/preview';
import {SceneVisualStage} from './scene-visual';
import {ComposedSceneStage} from './composed-scenes';

const palette = {
  hero: {accent: '#ACB7FF', base: '#101938', glow: '#38488F'},
  steps: {accent: '#94ECD8', base: '#102D30', glow: '#22675D'},
  diagram: {accent: '#F8C68D', base: '#2F2033', glow: '#724C63'},
};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

function Marks({layout, accent, frame}: {layout: PreviewScene['layout']; accent: string; frame: number}) {
  const angle = frame * 0.8;
  return <svg viewBox="0 0 840 540" width="100%" height="100%" aria-hidden="true">
    {layout === 'hero' && <g transform={`rotate(${angle} 420 270)`}>
      <rect x="235" y="85" width="370" height="370" rx="110" fill={accent} opacity=".18"/>
      <rect x="270" y="120" width="300" height="300" rx="85" fill="none" stroke={accent} strokeWidth="3"/>
      <path d="M420 150v240M300 270h240" stroke={accent} strokeWidth="8" strokeLinecap="round"/>
    </g>}
    {layout === 'steps' && [0, 1, 2].map(i => {
      const width = interpolate(frame, [i * 6, i * 6 + 20], [15, 250 + i * 110], clamp);
      return <rect key={i} x={140 + i * 36} y={130 + i * 105} width={width} height="56" rx="22" fill={accent} opacity={0.35 + i * 0.25}/>;
    })}
    {layout === 'diagram' && <>
      <path d="M230 270H610M420 270V130M420 270v140" stroke={accent} strokeWidth="5" strokeDasharray="14 10" strokeDashoffset={-frame}/>
      {[[230,270],[420,130],[420,270],[420,410],[610,270]].map(([x,y], i) =>
        <circle key={i} cx={x} cy={y} r={i === 2 ? 58 : 32} fill={accent} opacity={i === 2 ? 1 : 0.55}/>)}
    </>}
  </svg>;
}

function SceneCard({scene, index, total, showCaptions}: {scene: PreviewScene; index: number; total: number; showCaptions: boolean}) {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const colors = palette[scene.layout];
  const y = interpolate(frame, [0, 12], [40, 0], clamp);
  const time = (frame - scene.lead) / fps;
  const caption = scene.captions.find(cue => time >= cue.start && time < cue.end);
  const composed = scene.visualPlan?.version === 2 ? scene.visualPlan : null;
  return <AbsoluteFill style={{
    background: `radial-gradient(ellipse at 80% 12%, ${colors.glow}, transparent 58%), ${colors.base}`,
    color: '#F8FAFE', fontFamily: 'Inter, "Noto Sans Devanagari", sans-serif', padding: '118px 92px',
  }}>
    {scene.shots?.length ? <ShotStage shots={scene.shots} frame={frame} duration={scene.durationInFrames} title={scene.title}/> : scene.art ? <IllustrationStage art={scene.art} progress={Math.max(0,Math.min(1,(frame-scene.lead)/scene.audioFrames))} title={scene.title}/> : <><div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 32}}>
      <strong>{brand.name}</strong><span style={{color: colors.accent}}>{index + 1} / {total}</span>
    </div>
    <div style={{marginTop: composed ? 68 : 104, transform: `translateY(${y}px)`}}>
      <div dir="auto" style={{fontSize: composed ? 66 : 78, fontWeight: 700, lineHeight: 1.28, minHeight: composed ? 174 : 208, overflowWrap: 'anywhere'}}>{scene.title}</div>
      <div style={{height: composed ? 620 : 490, marginBottom: composed ? 24 : 0}}>
        {composed ? <ComposedSceneStage action={composed.action} progress={(frame - scene.lead) / Math.max(1, scene.audioFrames - 1)}/>
          : scene.visualPlan?.version === 1 ? <SceneVisualStage plan={scene.visualPlan} accent={colors.accent} frame={frame} fps={fps}/>
          : <Marks layout={scene.layout} accent={colors.accent} frame={frame}/>}
      </div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 18}}>
        {scene.labels.map((label, i) => <div key={i} dir="auto" style={{
          fontSize: 34, lineHeight: 1.3, overflowWrap: 'anywhere', borderRadius: 20, padding: '19px 17px',
          background: '#FFFFFF13', border: `2px solid ${colors.accent}50`,
          opacity: interpolate(frame, [i * 4, i * 4 + 8], [0, 1], clamp),
        }}>{label}</div>)}
      </div>
    </div>
    </>}
    {showCaptions && caption && <div dir="auto" style={{
      position: 'absolute', bottom: 255, left: 104, right: 104, textAlign: 'center',
      background: '#080C18F0', borderRadius: 24, padding: '24px 30px', fontSize: 49, fontWeight: 600, lineHeight: 1.35,
      overflowWrap: 'anywhere',
    }}>{caption.text}</div>}
    <div style={{position: 'absolute', left: 92, right: 92, bottom: 174, display: 'flex', gap: 10}}>
      {Array.from({length: total}, (_, i) => <div key={i} style={{height: 7, background: i <= index ? colors.accent : '#FFFFFF30', flex: 1, borderRadius: 6}}/>)}
    </div>
    <Sequence from={scene.lead} durationInFrames={scene.audioFrames} layout="none">
      <Html5Audio src={scene.src} pauseWhenBuffering/>
    </Sequence>
  </AbsoluteFill>;
}

export function StoryboardPreviewComposition({scenes, showCaptions = true}: {scenes: PreviewScene[]; showCaptions?: boolean}) {
  return <AbsoluteFill>
    {scenes.map((scene, index) => <Sequence key={scene.id} name={scene.title} from={scene.from} durationInFrames={scene.durationInFrames}>
      <SceneCard scene={scene} index={index} total={scenes.length} showCaptions={showCaptions}/>
    </Sequence>)}
  </AbsoluteFill>;
}
