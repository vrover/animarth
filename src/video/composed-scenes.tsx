import {useId} from 'react';
import type {SceneAction} from '../lib/scene-visual';
import {ExpenseLedger, FlowerHarvest, MarketDelivery, PriceCompare, ProduceWeigh} from './market-scenes';

const width = 896;
const height = 620;
const ground = 365;
const phase = (t: number, from: number, to: number) => Math.max(0, Math.min(1, (t - from) / (to - from)));
const move = (from: number, to: number, progress: number) => from + (to - from) * progress;

function Sky({warm = false, dusk = false}: {warm?: boolean; dusk?: boolean}) {
  const id = useId();
  return <>
    <defs><linearGradient id={id} x2="0" y2="1">
      <stop stopColor={dusk ? '#111D47' : warm ? '#EF9B76' : '#399FD0'}/>
      <stop offset="1" stopColor={dusk ? '#735682' : warm ? '#FCE4B5' : '#D5F5DE'}/>
    </linearGradient></defs>
    <rect width={width} height={height} fill={`url(#${id})`}/>
    <circle cx={warm ? 682 : 167} cy="117" r={dusk ? 34 : 54} fill={dusk ? '#F4DFBE' : '#FFE09A'}/>
    {!dusk && <g fill="#FFF8E4" opacity=".53">
      <path d="M556 102q13-23 41-18q18-37 55-19q17-8 37 15q29-4 35 22Z"/>
      <path d="M340 160q16-21 39-12q24-34 58 3l17 9Z"/>
    </g>}
    {dusk && [462, 531, 615, 729, 770, 804].map((x, index) => <circle key={x} cx={x} cy={50 + (index * 47) % 131} r="2.5" fill="#F8DD95"/>)}
  </>;
}

function RiceLandscape({ripe = false}: {ripe?: boolean}) {
  return <>
    <Sky warm={ripe}/>
    <path d="M0 293Q105 225 238 259Q371 196 505 261Q628 212 758 252Q835 233 896 272V400H0Z" fill="#568673"/>
    <path d="M0 324Q119 278 228 314Q344 258 462 315Q575 273 718 319Q804 263 896 314V410H0Z" fill="#376A51"/>
    <path d="M0 359Q260 332 896 358V620H0Z" fill={ripe ? '#8D633F' : '#876348'}/>
    <path d="M0 388Q444 344 896 390M0 488Q439 412 896 486M-25 618Q450 502 920 615" fill="none" stroke={ripe ? '#CB9352' : '#AE8058'} strokeWidth="14" opacity=".66"/>
  </>;
}

function RiceShoot({x, y, scale, ripe = false}: {x: number; y: number; scale: number; ripe?: boolean}) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M0 0Q-4-52 6-112M-2-20Q-27-47-56-58M0-35Q24-61 61-75" fill="none" stroke={ripe ? '#BA902F' : '#286D3E'} strokeWidth="6" strokeLinecap="round"/>
    <path d="M-2-28Q-50-38-59-63Q-17-67-2-28M2-42Q19-77 63-78Q46-45 2-42M1-63Q-36-81-38-108Q-5-103 1-63"
      fill={ripe ? '#E6AA48' : '#71C66B'}/>
    {ripe && <g fill="#F9D883" transform="rotate(25 6 -104)">
      <path d="M6-95V-155" stroke="#C39339" strokeWidth="5"/>
      {[-106, -119, -132, -145].map(at => <g key={at}>
        <ellipse cx="-2" cy={at} rx="7" ry="11" transform={`rotate(-33 -2 ${at})`}/>
        <ellipse cx="14" cy={at - 6} rx="7" ry="11" transform={`rotate(31 14 ${at - 6})`}/>
      </g>)}
    </g>}
  </g>;
}

function PaddySowing({progress}: {progress: number}) {
  const water = phase(progress, 0.36, 0.83);
  return <>
    <RiceLandscape/>
    <path data-part="spreading-water" d="M0 442Q225 396 523 410Q737 399 896 421V620H0Z" fill="#589EBA"
      opacity={water * 0.82} transform={`translate(0 ${(1 - water) * 170})`}/>
    {[95, 174, 255, 348, 441, 541, 646, 737, 810].map((x, index) => {
      const placed = phase(progress, 0.025 + index * 0.035, 0.22 + index * 0.035);
      const y = 421 + (index % 3) * 32;
      const ripple = phase(progress, 0.48 + index * 0.021, 0.68 + index * 0.021);
      return <g key={x}>
        <ellipse data-part="seed" cx={x} cy={move(218 - index * 3, y, placed * placed)} rx="10" ry="19"
          opacity={phase(progress, index * 0.029, 0.05 + index * 0.029) * (1 - water * .3)} fill="#F4CA75"
          transform={`rotate(34 ${x} ${move(218 - index * 3, y, placed * placed)})`}/>
        <ellipse cx={x} cy={y + 9} rx={12 + ripple * 28} ry={3 + ripple * 9} fill="none" stroke="#C0F0EB" strokeWidth="2.4" opacity={ripple * (1 - ripple) * 2}/>
      </g>;
    })}
    {[185, 412, 688].map((x, i) => <path key={x} d={`M${x - 68} ${575 + i * 11}q58-15 139 0`}
      fill="none" stroke="#BBEBDA" strokeWidth="4" strokeLinecap="round" opacity={water * .68}/>)}
  </>;
}

function PaddyGermination({progress}: {progress: number}) {
  return <>
    <RiceLandscape/>
    <path d="M0 373Q165 351 330 368Q566 382 896 361V620H0Z" fill="#624636"/>
    <path d="M0 419Q236 376 460 423Q611 447 896 407V620H0Z" fill="#79573E"/>
    {[75, 128, 198, 250, 304, 362, 421, 488, 575, 650, 724, 787, 852].map((x, i) =>
      <ellipse key={x} cx={x} cy={454 + (i * 27) % 156} rx={3 + i % 5} ry="3" fill="#AD8058" opacity=".64"/>)}
    {[224, 448, 672].map((x, index) => {
      const root = phase(progress, .08 + index * .05, .55 + index * .08);
      const shoot = phase(progress, .26 + index * .045, .84 + index * .04);
      return <g key={x}>
        <ellipse cx={x} cy="395" rx="10" ry="17" fill="#F4BC64" transform={`rotate(-38 ${x} 395)`}/>
        <g data-part="roots" transform={`translate(${x} 410) scale(1 ${root})`} fill="none" stroke="#EDD2A0" strokeWidth="4" strokeLinecap="round">
          <path d="M0 0Q-10 35 9 105M-1 21Q-24 38-34 77M3 47Q27 62 35 93M7 69Q-3 90-17 100"/>
        </g>
        <path d={`M${x} 386q-9-20 0-${17 * shoot}`} fill="none" stroke="#7BC56F" strokeWidth="5" opacity={shoot}/>
        <g data-part="growing-shoot"><RiceShoot x={x} y={ground + 5} scale={shoot * (index === 1 ? 1.28 : 1.05)}/></g>
      </g>;
    })}
  </>;
}

function PaddyHarvest({progress}: {progress: number}) {
  const sweep = phase(progress, .14, .84);
  const bladeX = move(-138, 1000, sweep);
  return <>
    <RiceLandscape ripe/>
    {[0, 1].map(row => <g key={row} opacity={row ? 1 : .7}>
      {[67, 165, 263, 361, 459, 557, 655, 753, 851].map((x, index) => {
        const at = .14 + .7 * ((x + 138) / 1138);
        const cut = phase(progress, at, at + .17);
        const y = row ? 546 + (index % 2) * 16 : 436 + (index % 2) * 11;
        return <g key={x} data-part={cut > 0 ? 'cut-stalk' : 'standing-rice'}>
          {cut > 0 && <path d={`M${x} ${y}l-3 -19m5 17l4-16`} stroke="#CB9957" strokeWidth="5" strokeLinecap="round"/>}
          <g transform={`translate(${x + 35 * cut} ${y}) rotate(${-84 * cut})`} opacity={1 - cut * .86}>
            <RiceShoot x={0} y={0} ripe scale={row ? 1.3 : .88}/>
          </g>
        </g>;
      })}
    </g>)}
    {sweep > 0 && sweep < 1 && <g data-part="cutting-blade" transform={`translate(${bladeX} 475)`}>
      <path d="M-72 1Q-3-21 33-12L70 1Q46 26 13 25Z" fill="#C1D7D5" stroke="#F6EEE1" strokeWidth="4"/>
      <path d="M-67 4l-53 44" stroke="#593C3C" strokeWidth="18" strokeLinecap="round"/>
      <path d="M-40-15h-49M-30-30h-37" stroke="#FBC271" strokeWidth="4" strokeLinecap="round"/>
    </g>}
    {[120, 261, 410].map((x, i) => <g key={x} data-part="harvest-bundle" transform={`translate(${x} ${563 + (i % 2) * 24}) rotate(${i % 2 ? -12 : 9})`}
      opacity={phase(progress, .43 + i * .11, .6 + i * .13)}>
      <path d="M-52 15L47-11M-48 7L50-17M-39 21L43-4" stroke="#E5B655" strokeWidth="8" strokeLinecap="round"/>
      <ellipse cx="43" cy="-13" rx="25" ry="12" fill="#F9D987"/>
      <path d="M-19 13l-8-19" stroke="#885944" strokeWidth="7" strokeLinecap="round"/>
    </g>)}
  </>;
}

function SolarPanel({x, y, scale, glow}: {x: number; y: number; scale: number; glow: number}) {
  return <g data-part="solar-panel" transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M24 125v31m151-31v31" stroke="#244257" strokeWidth="16"/>
    <path d="M38 0H210L180 130H0Z" fill="#B5E2EE"/>
    <path d="M43 9H199L172 120H11Z" fill={glow > .45 ? '#2D9BC0' : '#235D87'}/>
    <path d="M78 12L46 117m76-105L91 117m75-105l-27 105M31 43h160M21 82h160" stroke="#89C7D7" strokeWidth="3"/>
    <path d="M55 23h134l-8 20H52Z" fill="#D0F2FF" opacity={glow * .8}/>
  </g>;
}

function EnergyCable({x1, x2, y, progress}: {x1: number; x2: number; y: number; progress: number}) {
  return <g>
    <path data-part="cable" d={`M${x1} ${y}H${x2}`} stroke="#152B4D" strokeWidth="13" fill="none" strokeLinecap="round"/>
    <path d={`M${x1} ${y}H${move(x1, x2, progress)}`} stroke="#8EE6CF" strokeWidth="5" fill="none"/>
    {[0, .15, .3].map(offset => {
      const location = (progress * 2.15 - offset + 1) % 1;
      return <circle key={offset} data-part="energy-pulse" cx={move(x1, x2, location)} cy={y} r="8" fill="#F7E487" opacity={progress ? .95 : 0}/>;
    })}
  </g>;
}

function Battery({x, y, fill}: {x: number; y: number; fill: number}) {
  return <g data-part="battery" transform={`translate(${x} ${y})`}>
    <rect x="48" y="-10" width="42" height="14" rx="5" fill="#A4DCD9"/>
    <rect width="138" height="170" rx="21" fill="#153D57" stroke="#B3DDDB" strokeWidth="6"/>
    <rect x="15" y={154 - 138 * fill} width="108" height={138 * fill} rx="9" fill="#64DDB3"/>
    <path d="M77 37L45 87h26l-8 46l36-56H73Z" fill="#FFEDAE"/>
  </g>;
}

function House({x, y, glow}: {x: number; y: number; glow: number}) {
  return <g data-part="house" transform={`translate(${x} ${y})`}>
    <path d="M18 108H250V305H18Z" fill="#DEBF9C"/>
    <path d="M0 125L134 0l139 125l-18 17L134 36L18 143Z" fill="#A4554C"/>
    <path d="M39 124L134 43l95 81Z" fill="#F0D6B8"/>
    <rect x="106" y="202" width="64" height="103" rx="4" fill="#794F52"/>
    {[38, 195].map(left => <g key={left}>
      <rect x={left - 18} y="149" width="79" height="94" rx="16" fill="#FFD982" opacity={glow * .34}/>
      <rect data-part="house-window" x={left} y="168" width="42" height="56" rx="5" fill={glow > .3 ? '#FFDA83' : '#39475D'} stroke="#655666" strokeWidth="4"/>
      <path d={`M${left + 21} 171v50m-18-25h36`} stroke="#86738A" strokeWidth="3"/>
    </g>)}
  </g>;
}

function SolarLandscape({dusk = false}: {dusk?: boolean}) {
  return <>
    <Sky dusk={dusk}/>
    <path d="M0 462Q140 370 325 446Q525 352 747 435Q830 389 896 430V620H0Z" fill={dusk ? '#283D56' : '#6A9E85'}/>
    <path d="M0 525Q340 460 896 518V620H0Z" fill={dusk ? '#203047' : '#407F69'}/>
  </>;
}

function SunlightCapture({progress}: {progress: number}) {
  const hit = phase(progress, .24, .85);
  return <>
    <SolarLandscape/>
    <House x={503} y={294} glow={0}/>
    <path d="M471 435L640 305l170 130H471Z" fill="#AA655B"/>
    <SolarPanel x={533} y={304} scale={.92} glow={hit}/>
    {[0, 1, 2, 3].map(index => {
      const amount = phase(progress, .035 + index * .055, .36 + index * .09);
      const x1 = 190 + index * 22, y1 = 140 + index * 7, x2 = 562 + index * 29, y2 = 340 + index * 5;
      return <path key={index} data-part="sunbeam" d={`M${x1} ${y1}L${move(x1, x2, amount)} ${move(y1, y2, amount)}`}
        stroke="#FFE5A1" strokeWidth={9 - index} strokeLinecap="round" opacity={.68}/>;
    })}
  </>;
}

function SolarCharging({progress}: {progress: number}) {
  const transfer = phase(progress, .12, .82);
  return <>
    <SolarLandscape/>
    <path d="M43 443H853v39H43Z" fill="#80685D"/>
    <SolarPanel x={111} y={229} scale={1.3} glow={1}/>
    <EnergyCable x1={325} x2={678} y={406} progress={transfer}/>
    <Battery x={672} y={254} fill={phase(progress, .27, .94) * .9}/>
  </>;
}

function StoredPower({progress}: {progress: number}) {
  const transfer = phase(progress, .12, .91);
  return <>
    <SolarLandscape dusk/>
    <EnergyCable x1={257} x2={556} y={433} progress={transfer}/>
    <Battery x={123} y={269} fill={move(.92, .58, transfer)}/>
    <House x={541} y={209} glow={phase(progress, .39, .76)}/>
  </>;
}

const scenes = {
  'rice-sow': PaddySowing,
  'rice-germinate': PaddyGermination,
  'rice-harvest': PaddyHarvest,
  'solar-capture': SunlightCapture,
  'solar-charge': SolarCharging,
  'solar-power': StoredPower,
  'flower-harvest': FlowerHarvest,
  'produce-weigh': ProduceWeigh,
  'market-delivery': MarketDelivery,
  'expense-ledger': ExpenseLedger,
  'price-compare': PriceCompare,
} satisfies Record<SceneAction, (props: {progress: number}) => React.JSX.Element>;

export function ComposedSceneStage({action, progress}: {action: SceneAction; progress: number}) {
  const Scene = scenes[action];
  return <svg data-visual-action={action} viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" aria-hidden="true"
    style={{display: 'block', borderRadius: 34, overflow: 'hidden'}}>
    <Scene progress={phase(progress, 0, 1)}/>
  </svg>;
}
