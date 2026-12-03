import {interpolate} from 'remotion';

type Motion = {progress: number};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const phase = (progress: number, start: number, end: number) => interpolate(progress, [start, end], [0, 1], clamp);
const move = (from: number, to: number, amount: number) => from + (to - from) * amount;
const paper = '#FFF2D3';
const orange = '#EAB34D';
const green = '#2E6457';

function Bloom({x, y, size, muted = false}: {x: number; y: number; size: number; muted?: boolean}) {
  const petals = [[0,-13], [12,-8], [12,7], [0,13], [-12,7], [-12,-8]];
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <circle r="21" fill={muted ? '#A88F57' : '#C46B34'}/>
    {petals.map(([cx, cy]) => <circle key={`${cx}:${cy}`} cx={cx} cy={cy} r="10" fill={muted ? '#CCB075' : orange}/>)}
    <circle r="8" fill={muted ? '#B89664' : '#FFE184'}/>
  </g>;
}

function Crate({x, y, full = true, scale = 1}: {x: number; y: number; full?: boolean; scale?: number}) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M-96 0l16 75H80L96 0Z" fill="#76483D"/>
    {full && [-70,-36,0,36,70].map((left, index) =>
      <Bloom key={left} x={left} y={-10 - (index % 2) * 13} size={.9}/>)}
    <path d="M-96 0H96L80 73H-80Z" fill="#BD7A4D" stroke="#76483D" strokeWidth="5"/>
    <path d="M-91 20H91M-87 43H86" stroke="#E5A469" strokeWidth="7"/>
    <rect x="-26" y="18" width="52" height="20" rx="9" fill="#76483D"/>
  </g>;
}

export function FlowerHarvest({progress}: Motion) {
  return <>
    <rect width="896" height="620" fill="#EFD2A1"/>
    <circle cx="728" cy="122" r="65" fill="#FFE6AD"/>
    <path d="M0 322Q137 177 294 310Q471 161 633 313Q764 222 896 274V620H0Z" fill="#839B70"/>
    <path d="M0 369Q411 250 896 365V620H0Z" fill={green}/>
    <path d="M0 455Q303 334 896 430M0 538Q389 399 896 521M32 620Q460 505 896 601" fill="none" stroke="#A98B5A" strokeWidth="21"/>
    {[0, 1].map(row => <g key={row} opacity={row ? 1 : .75}>
      {[65,154,240,325,415,504,595,686,779,865].map((x, index) => {
        const y = (row ? 480 : 386) + (index % 3) * 12;
        const picked = row && index < 7 ? phase(progress, .08 + index * .065, .37 + index * .065) : 0;
        const flowerY = y - 70;
        const arc = Math.sin(picked * Math.PI) * 106;
        return <g key={x}>
          <path d={`M${x} ${y}q-6-35 0-70m0 47q-17-21-34-18m34 4q18-18 32-14`} stroke="#ABC68B" strokeWidth="6" fill="none" strokeLinecap="round"/>
          <g data-part={row && index < 7 ? 'picked-flower' : undefined} transform={`translate(${move(x, 553 + index * 24, picked)} ${move(flowerY, 480 - index % 2 * 12, picked) - arc})`}>
            <Bloom x={0} y={0} size={row ? .91 : .69}/>
          </g>
        </g>;
      })}
    </g>)}
    <path d="M482 575q165 30 386-4" stroke="#224F43" strokeWidth="25" fill="none" strokeLinecap="round"/>
    <Crate x={632} y={502} full={false} scale={1.49}/>
  </>;
}

export function ProduceWeigh({progress}: Motion) {
  const place = phase(progress, .04, .45);
  const sort = phase(progress, .49, .9);
  return <>
    <rect width="896" height="620" fill="#D5DFBC"/>
    <path d="M0 0H896V134H0Z" fill="#274F46"/>
    <path d="M0 134H896M73 134V358m750-224v224" stroke="#668D73" strokeWidth="11"/>
    <path d="M0 469H896V620H0Z" fill="#98674E"/>
    <path d="M0 469H896" stroke="#D39964" strokeWidth="27"/>
    <path d="M222 403l-61 62h330l-61-62Z" fill="#2D5F55" stroke="#1F4D46" strokeWidth="8"/>
    <circle cx="328" cy="391" r="77" fill="#26564C"/>
    <circle cx="328" cy="391" r="58" fill={paper}/>
    <path d="M280 402a50 50 0 0 1 96 0" fill="none" stroke="#B88B57" strokeWidth="8" strokeDasharray="4 10"/>
    <path data-part="scale-needle" d="M328 392l1-43" stroke="#B8533D" strokeWidth="8" strokeLinecap="round"
      transform={`rotate(${-55 + place * 111 - sort * 20} 328 391)`}/>
    <circle cx="328" cy="391" r="9" fill={green}/>
    <rect x="202" y="306" width="253" height="30" rx="12" fill="#517D69"/>
    <Crate x={328} y={move(170, 239, place)} scale={.94}/>
    <path d="M538 408H778l-34 63H565Z" fill="#B38460" stroke="#724C40" strokeWidth="6"/>
    {[0, 1, 2].map(index => {
      const shift = phase(progress, .49 + index * .07, .74 + index * .08);
      return <g key={index} data-part="sorted-produce" opacity={place}>
        <Bloom x={move(359 + index * 22, 620 + index * 30, shift)}
          y={move(214, 402 - index % 2 * 8, shift) - Math.sin(shift * Math.PI) * 92} size={.74} muted/>
      </g>;
    })}
  </>;
}

export function MarketDelivery({progress}: Motion) {
  const arrive = phase(progress, .04, .57);
  const unload = phase(progress, .56, .94);
  return <>
    <rect width="896" height="620" fill="#F0DEB2"/>
    <circle cx="140" cy="118" r="56" fill="#FFE7AF"/>
    {[108,354,600].map((left, index) => <g key={left} transform={`translate(${left} ${126 + (index % 2) * 12})`}>
      <path d="M0 108H210V355H0Z" fill={index % 2 ? '#54817B' : '#326957'}/>
      <rect x="25" y="166" width="160" height="159" rx="5" fill="#20483D"/>
      <path d="M0 108L31 53H179L210 108v30H0Z" fill="#E9AF60"/>
      <path d="M43 138v-30l18-55h31l-10 55v30m43 0v-30l-9-55h31l17 55v30" fill="#FCDEA0"/>
      <path d="M13 296H197" stroke="#A5704E" strokeWidth="19" strokeLinecap="round"/>
      <Crate x={67} y={260} scale={.42}/><Crate x={141} y={263} scale={.42}/>
    </g>)}
    <path d="M0 480H896V620H0Z" fill="#9D735C"/>
    <path d="M0 567H896" stroke="#DBB68B" strokeWidth="7" strokeDasharray="44 28"/>
    <g data-part="market-truck" transform={`translate(${move(-365, 140, arrive)} 446)`}>
      <path d="M0-94H198V-50h65l46 47v70H0Z" fill="#366C63" stroke="#224B47" strokeWidth="7"/>
      <path d="M213-32h42l30 32h-72Z" fill="#C9DED0"/>
      <path d="M0 0H199v47H0Z" fill="#DDA166" stroke="#805B49" strokeWidth="7"/>
      {[46,251].map(left => <g key={left}><circle cx={left} cy="62" r="29" fill="#283E3D"/><circle cx={left} cy="62" r="12" fill="#C0A089"/></g>)}
    </g>
    <Crate x={move(-280, 237, arrive)} y={420} scale={.74}/>
    <g data-part="unloaded-crate" opacity={unload} transform={`translate(${move(328, 527, unload)} ${460 - Math.sin(unload * Math.PI) * 66})`}>
      <Crate x={0} y={0} scale={.68}/>
    </g>
  </>;
}

export function ExpenseLedger({progress}: Motion) {
  return <>
    <rect width="896" height="620" fill="#294E47"/>
    <path d="M0 155H896M0 475H896M176 0V620M745 0V620" stroke="#4E6E57" strokeWidth="9" opacity=".55"/>
    <rect x="155" y="87" width="460" height="485" rx="26" fill="#193E39"/>
    <rect x="133" y="65" width="460" height="485" rx="26" fill={paper}/>
    <rect x="180" y="107" width="132" height="19" rx="8" fill="#B77B48"/>
    {[170,226,282,338,394].map((y, i) => {
      const entry = phase(progress, .08 + .11 * i, .23 + .11 * i);
      return <g key={y} data-part="ledger-entry" opacity={entry}>
        <circle cx="190" cy={y} r="9" fill="#BD875F"/>
        <rect x="218" y={y - 7} width={184 * entry} height="14" rx="7" fill="#546D58"/>
        <rect x="491" y={y - 7} width={43 * entry} height="14" rx="7" fill="#B58150"/>
      </g>;
    })}
    <path d="M180 436H541" stroke="#B69362" strokeWidth="4" strokeDasharray="5 9"/>
    <rect x="181" y="459" width={360 * phase(progress, .61, .89)} height="56" rx="15" fill="#DFA658"/>
    {[0,1,2,3,4].map(index => <ellipse key={index} data-part="ledger-coin" cx="724" cy={493 - 25 * index}
      rx="83" ry="24" fill={index % 2 ? '#D39951' : '#EFB962'} stroke="#9A663D" strokeWidth="5"
      opacity={phase(progress, .17 + index * .11, .27 + index * .11)}/>)}
  </>;
}

export function PriceCompare({progress}: Motion) {
  return <>
    <rect width="896" height="620" fill="#253C42"/>
    <rect x="37" y="47" width="397" height="526" rx="30" fill="#A35D49"/>
    <rect x="462" y="47" width="397" height="526" rx="30" fill="#3F7665"/>
    {[235,660].map((x, index) => {
      const reveal = phase(progress, .2 + index * .2, .55 + index * .2);
      return <g key={x}>
        <path d={`M${x - 170} 438H${x + 170}`} stroke="#F0CC88" strokeWidth="7" opacity=".8"/>
        <Crate x={x} y={326} scale={1.5}/>
        <g data-part="price-tag" transform={`translate(${x} ${move(98, 204, reveal)}) rotate(${move(index ? 17 : -17, 0, reveal)})`} opacity={reveal}>
          <path d="M-94-52H58l56 52l-56 52H-94Z" fill={paper}/>
          <circle cx="78" cy="0" r="8" fill={index ? '#3F7665' : '#A35D49'}/>
          <path d="M-68-14H34m-102 28H12" stroke="#B77E4F" strokeWidth="10" strokeLinecap="round"/>
        </g>
      </g>;
    })}
    <circle cx="448" cy="483" r="43" fill={paper}/>
    <path d="M428 472h40l-11-10m11 32h-40l11 10" fill="none" stroke={green} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
  </>;
}
