import {
  Atom, Battery, BookOpen, Bug, Building2, CalendarDays, ChartNoAxesColumn, Check, CircleHelp, Clock, Cloud,
  CloudRain, Coins, Droplet, Earth, Factory, Fish, Flame, FlaskConical, Flower2, Grid2X2, Heart, House, Layers,
  Leaf, Lightbulb, Magnet, Microscope, Monitor, Mountain, Origami, Package, Pencil, Plug, Settings, Shapes,
  Shield, Smartphone, Snowflake, Sprout, Sun, Target, Thermometer, TreeDeciduous, TriangleAlert, Truck,
  UserRound, UsersRound, Waves, Wheat, Wind, Zap, type LucideIcon,
} from 'lucide-react';
import {interpolate} from 'remotion';
import type {DiagramVisual, VisualMotion, VisualSymbol} from '../lib/scene-visual';

const icons: Record<VisualSymbol, LucideIcon> = {
  sun: Sun, cloud: Cloud, rain: CloudRain, droplet: Droplet, water: Waves, wind: Wind, snow: Snowflake,
  flame: Flame, thermometer: Thermometer, mountain: Mountain, earth: Earth, field: Layers, seed: Origami,
  sprout: Sprout, leaf: Leaf, tree: TreeDeciduous, wheat: Wheat, flower: Flower2, insect: Bug, fish: Fish,
  heart: Heart, person: UserRound, group: UsersRound, house: House, building: Building2, factory: Factory,
  truck: Truck, book: BookOpen, pencil: Pencil, lightbulb: Lightbulb, computer: Monitor, phone: Smartphone,
  panel: Grid2X2, battery: Battery, plug: Plug, bolt: Zap, gear: Settings, atom: Atom, flask: FlaskConical,
  microscope: Microscope, magnet: Magnet, chart: ChartNoAxesColumn, coins: Coins, shield: Shield,
  check: Check, warning: TriangleAlert, clock: Clock, calendar: CalendarDays, target: Target, package: Package,
  question: CircleHelp, concept: Shapes,
};

const stage = {width: 896, height: 490};
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
type Point = {x: number; y: number};

function position(plan: DiagramVisual, index: number): Point {
  const count = plan.elements.length;
  if (plan.arrangement === 'focus') return {x: 448, y: 235};
  if (plan.arrangement === 'cycle') {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / count;
    return {x: 448 + 300 * Math.cos(angle), y: 230 + 148 * Math.sin(angle)};
  }
  if (plan.arrangement === 'cluster' && count === 4) return {x: index % 2 === 0 ? 250 : 646, y: index < 2 ? 110 : 340};
  if (plan.arrangement === 'cluster' && count === 3) return [{x: 248, y: 145}, {x: 648, y: 145}, {x: 448, y: 335}][index];
  return {x: 110 + (676 * index) / (count - 1), y: 235};
}

export function motionTransform(motion: VisualMotion, elapsed: number, fps: number) {
  const enter = interpolate(elapsed, [0, Math.max(1, fps * 0.6)], [0, 1], clamp);
  const t = Math.max(0, elapsed) / fps;
  if (motion === 'rise') return `translateY(${38 - 76 * enter}px)`;
  if (motion === 'fall') return `translateY(${-38 + 76 * enter}px)`;
  if (motion === 'grow') return `scale(${0.35 + enter * 0.65})`;
  if (motion === 'pulse') return `scale(${1 + Math.sin(t * Math.PI * 2) * enter * 0.09})`;
  if (motion === 'drift') return `translateX(${Math.sin(t * Math.PI) * enter * 26}px)`;
  if (motion === 'spin') return `rotate(${t * 52}deg)`;
  return 'none';
}

function Connector({from, to, gap, accent, frame}: {from: Point; to: Point; gap: number; accent: string; frame: number}) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const x = (to.x - from.x) / distance;
  const y = (to.y - from.y) / distance;
  const inset = Math.min(gap, distance * 0.34);
  const end = {x: to.x - x * inset, y: to.y - y * inset};
  const left = {x: end.x - x * 18 - y * 10, y: end.y - y * 18 + x * 10};
  const right = {x: end.x - x * 18 + y * 10, y: end.y - y * 18 - x * 10};
  return <g fill="none" stroke={accent} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity=".75">
    <path d={`M${from.x + x * inset},${from.y + y * inset} L${end.x},${end.y}`} strokeDasharray="9 7" strokeDashoffset={-frame}/>
    <path d={`M${left.x},${left.y} L${end.x},${end.y} L${right.x},${right.y}`}/>
  </g>;
}

export function SceneVisualStage({plan, accent, frame, fps}: {plan: DiagramVisual; accent: string; frame: number; fps: number}) {
  const positions = plan.elements.map((_, index) => position(plan, index));
  const size = plan.arrangement === 'focus' ? 222 : plan.elements.length >= 4 ? 104 : 132;
  const connections = plan.arrangement === 'flow' ? positions.slice(1).map((to, i) => [positions[i], to] as const)
    : plan.arrangement === 'cycle' ? positions.map((from, i) => [from, positions[(i + 1) % positions.length]] as const) : [];
  return <div style={{height: stage.height, width: '100%', position: 'relative'}}>
    <svg viewBox={`0 0 ${stage.width} ${stage.height}`} width="100%" height="100%" aria-hidden="true" style={{position: 'absolute', inset: 0}}>
      {plan.arrangement === 'compare' && <line x1="448" x2="448" y1="96" y2="392" stroke={accent} strokeWidth="3" opacity=".32"/>}
      {connections.map(([from, to], i) => <Connector key={i} from={from} to={to} gap={size * 0.54 + 15} accent={accent} frame={frame}/>)}
    </svg>
    {plan.elements.map((element, index) => {
      const Icon = icons[element.symbol];
      const elapsed = frame - index * (plan.arrangement === 'flow' || plan.arrangement === 'cycle' ? 7 : 3);
      const opacity = interpolate(elapsed, [0, Math.max(1, fps * 0.3)], [0, 1], clamp);
      const point = positions[index];
      return <div key={index} style={{
        position: 'absolute', left: `${point.x / stage.width * 100}%`, top: point.y, width: plan.arrangement === 'focus' ? 360 : 198,
        transform: 'translate(-50%, -50%)', textAlign: 'center', opacity,
      }}>
        <div style={{width: size + 18, height: size + 18, margin: 'auto', borderRadius: 28, display: 'grid', placeItems: 'center',
          background: `${accent}14`, transform: motionTransform(element.motion, elapsed, fps)}}>
          <Icon size={size * 0.72} strokeWidth={1.45} color={accent} aria-hidden="true"/>
        </div>
        {element.label && <div dir="auto" style={{position: 'absolute', top: size + 32, width: '100%', fontSize: 25, fontWeight: 600,
          lineHeight: 1.15, overflowWrap: 'anywhere'}}>{element.label}</div>}
      </div>;
    })}
  </div>;
}
