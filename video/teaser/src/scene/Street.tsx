import React from 'react';
import {bump, clamp, manX, ramp} from '../lib/time';

/**
 * Night street in Egypt, side-on. World units = character units (ground at y = 0,
 * up is negative, ~1427 units per metre). The man walks toward -X.
 * The coffee shop «بن وتحميص» sits at X ∈ [-1700, 4300]; door on the left, window on the right.
 */

const AR = "'CairoAR', 'Cairo', sans-serif";

// seeded rng
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export type Module = {x0: number; x1: number; kind: 'warm' | 'cool' | 'shutter' | 'dark'; sign?: string; wall: string};

const SIGNS_WARM = ['عطارة', 'حلويات', 'مخبز'];
const SIGNS_COOL = ['صيدلية', 'موبايلات', 'بقالة'];

export const MODULES: Module[] = (() => {
  const out: Module[] = [];
  let x = -1900; // left edge of the shop wall
  let i = 0;
  // fixed rhythm so there is a lit storefront on the walk every ~6-9 s
  const pattern: Module['kind'][] = ['shutter', 'warm', 'dark', 'shutter', 'cool', 'dark', 'warm', 'shutter', 'dark', 'cool'];
  while (x > -120000) {
    const w = 3600 + Math.round(rnd(i) * 2400);
    const kind = pattern[i % pattern.length];
    const walls = ['#15120f', '#13110f', '#111216', '#17130f', '#121010'];
    out.push({
      x0: x - w,
      x1: x,
      kind,
      sign: kind === 'warm' ? SIGNS_WARM[i % 3] : kind === 'cool' ? SIGNS_COOL[i % 3] : undefined,
      wall: walls[i % walls.length],
    });
    x -= w + 200;
    i++;
  }
  return out;
})();

/** light that falls on a figure standing at world X (from lit storefronts behind him) */
export const storeLightAt = (X: number) => {
  let v = 0;
  // the coffee shop itself
  v = Math.max(v, bell(X, -100, 4300, 1400) * 1.0);
  for (const m of MODULES) {
    if (m.kind === 'warm' || m.kind === 'cool') v = Math.max(v, bell(X, m.x0 + 200, m.x1 - 200, 1600) * (m.kind === 'warm' ? 0.9 : 0.75));
  }
  return v;
};
export const storeColorAt = (X: number) => {
  for (const m of MODULES) if (X >= m.x0 - 1600 && X <= m.x1 + 1600 && m.kind === 'cool') return '#d7ecf2';
  return '#ffc98a';
};
const bell = (X: number, a: number, b: number, soft: number) => ramp(X, a - soft, a + soft * 0.3) * (1 - ramp(X, b - soft * 0.3, b + soft));

/** Curb-side street lamps: place one where the brief wants a cut "on the lamp post". */
export const LAMPS: number[] = (() => {
  const xs: number[] = [];
  // the brief cuts shot 02 -> 03 as he passes a lamp post (~13.95 s)
  const cutLamp = manX(13.95);
  for (let x = -6000; x > -120000; x -= 9000) if (Math.abs(x - cutLamp) > 4500) xs.push(x);
  xs.push(cutLamp);
  return xs.sort((a, b) => b - a);
})();
export const lampLightAt = (X: number) => {
  let v = 0;
  for (const L of LAMPS) v = Math.max(v, Math.exp(-(((X - L) / 2600) ** 2)));
  return v;
};

const Shutter: React.FC<{m: Module}> = ({m}) => {
  const x0 = m.x0 + 180;
  const w = m.x1 - m.x0 - 360;
  const lines = [];
  for (let y = -3500; y < 0; y += 120) lines.push(<rect key={y} x={x0} y={y} width={w} height={14} fill="#0b0b0c" opacity={0.6} />);
  return (
    <g>
      <rect x={x0} y={-3600} width={w} height={3600} fill="#26262a" />
      {lines}
      <rect x={x0} y={-3800} width={w} height={200} fill="#1c1b1d" />
    </g>
  );
};

const LitFront: React.FC<{m: Module; t: number}> = ({m, t}) => {
  const warm = m.kind === 'warm';
  const c1 = warm ? '#e6a560' : '#d9eef3';
  const c2 = warm ? '#6a3a19' : '#5d7480';
  const x0 = m.x0 + 200;
  const w = m.x1 - m.x0 - 400;
  const flick = warm ? 1 : 0.96 + 0.04 * Math.sin(t * 37 + m.x0);
  const id = `g${Math.abs(m.x0)}`;
  return (
    <g opacity={flick}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={c1} stopOpacity={0.95} />
          <stop offset="1" stopColor={c2} stopOpacity={0.9} />
        </linearGradient>
      </defs>
      <rect x={x0} y={-3500} width={w} height={3500} fill={`url(#${id})`} />
      {/* shelves and goods, silhouetted */}
      {[-2900, -2200, -1500].map((y) => (
        <g key={y}>
          <rect x={x0 + 120} y={y} width={w - 240} height={40} fill="#2b1a10" opacity={0.6} />
          {Array.from({length: Math.floor((w - 300) / 260)}).map((_, j) => (
            <rect key={j} x={x0 + 160 + j * 260} y={y - 220 - (j % 3) * 40} width={170} height={220 + (j % 3) * 40} rx={20} fill="#2a1d14" opacity={0.45} />
          ))}
        </g>
      ))}
      <rect x={x0 + w * 0.55} y={-1500} width={420} height={1500} fill="#000" opacity={0.25} />
      {/* frame */}
      <rect x={x0} y={-3500} width={w} height={3500} fill="none" stroke="#0e0c0b" strokeWidth={70} />
      {/* sign */}
      <rect x={x0} y={-4200} width={w} height={620} fill="#100d0b" />
      <text x={x0 + w / 2} y={-3740} fill={c1} fontFamily={AR} fontSize={360} textAnchor="middle" direction="rtl" opacity={0.85}>
        {m.sign}
      </text>
    </g>
  );
};

const UpperFloors: React.FC<{m: Module; showLit: boolean}> = ({m, showLit}) => {
  const out = [];
  const cols = Math.max(1, Math.floor((m.x1 - m.x0) / 1500));
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < cols; c++) {
      const lit = showLit && rnd(m.x0 * 0.01 + r * 7 + c * 13) > 0.72;
      const x = m.x0 + 350 + c * 1500;
      const y = -6600 - r * 3000;
      out.push(
        <g key={`${r}-${c}`}>
          <rect x={x} y={y} width={800} height={1500} fill={lit ? '#7a5534' : '#0a0a0c'} opacity={lit ? 0.75 : 1} />
          <rect x={x - 60} y={y + 1500} width={920} height={80} fill="#1d1a17" />
        </g>,
      );
    }
  return <>{out}</>;
};

/** «بن وتحميص» */
export const CoffeeShop: React.FC<{t: number}> = ({t}) => {
  const doorX0 = -1700;
  const doorX1 = -200;
  const winX0 = -60;
  const winX1 = 4300;
  const jars = [];
  for (const [row, y] of [[0, -3000], [1, -2480]] as const) {
    for (let j = 0; j < 17; j++) {
      const x = winX0 + 160 + j * 250;
      const fill = ['#3a1f0f', '#5a3319', '#2c170b', '#6b4422'][(j + row) % 4];
      jars.push(
        <g key={`${row}-${j}`}>
          <rect x={x} y={y - 300} width={180} height={300} rx={26} fill="#c8b9a0" opacity={0.18} />
          <rect x={x + 12} y={y - 230} width={156} height={220} rx={20} fill={fill} />
          {/* beans texture */}
          {[0, 1, 2, 3, 4].map((b) => (
            <ellipse key={b} cx={x + 40 + ((b * 37) % 110)} cy={y - 60 - b * 34} rx={14} ry={9} fill="#1c0e06" opacity={0.6} />
          ))}
          <rect x={x + 20} y={y - 340} width={140} height={46} rx={10} fill="#8c6a3e" />
        </g>,
      );
    }
  }
  return (
    <g>
      {/* building wall */}
      <rect x={-1900} y={-16000} width={6400} height={16000} fill="#1a1410" />
      <UpperFloors m={{x0: -1900, x1: 4500, kind: 'dark', wall: ''}} showLit />
      {/* sign: بن وتحميص */}
      <rect x={-1800} y={-4500} width={6200} height={900} fill="#3a2214" />
      <rect x={-1800} y={-4500} width={6200} height={900} fill="none" stroke="#24150c" strokeWidth={40} />
      <text x={1300} y={-3800} fill="#ffd9a0" fontFamily={AR} fontSize={560} textAnchor="middle" direction="rtl" style={{filter: 'drop-shadow(0 0 60px rgba(255,180,90,0.9))'}}>
        بن وتحميص
      </text>
      {/* window interior: warm */}
      <defs>
        <linearGradient id="shopIn" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#8a5226" />
          <stop offset="0.5" stopColor="#5c3317" />
          <stop offset="1" stopColor="#2a160a" />
        </linearGradient>
        <radialGradient id="shopLamp" cx="0.5" cy="0.1" r="0.7">
          <stop offset="0" stopColor="#ffd59c" stopOpacity={0.55} />
          <stop offset="1" stopColor="#ffd59c" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="glassRefl" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={0} />
          <stop offset="0.48" stopColor="#fff" stopOpacity={0} />
          <stop offset="0.5" stopColor="#fff" stopOpacity={0.07} />
          <stop offset="0.6" stopColor="#fff" stopOpacity={0} />
        </linearGradient>
      </defs>
      <rect x={winX0} y={-3500} width={winX1 - winX0} height={2700} fill="url(#shopIn)" />
      <rect x={winX0} y={-3500} width={winX1 - winX0} height={2700} fill="url(#shopLamp)" />
      {/* darker back wall zone behind the head height so the face reads */}
      <rect x={winX0} y={-2300} width={winX1 - winX0} height={700} fill="#2a170b" opacity={0.55} />
      {/* shelves with jars */}
      <rect x={winX0 + 100} y={-3000} width={winX1 - winX0 - 200} height={40} fill="#3b2412" />
      <rect x={winX0 + 100} y={-2480} width={winX1 - winX0 - 200} height={40} fill="#3b2412" />
      {jars}
      {/* counter */}
      <rect x={winX0} y={-1350} width={winX1 - winX0} height={550} fill="#4a2a14" />
      <rect x={winX0} y={-1380} width={winX1 - winX0} height={60} fill="#7a4a24" />
      {/* coffee grinder */}
      <g transform="translate(60 -1380)">
        <path d="M 40 0 L 220 0 L 200 -120 L 60 -120 Z" fill="#2a2a2c" />
        <rect x={70} y={-560} width={120} height={440} rx={18} fill="#8f2c18" />
        <rect x={84} y={-540} width={26} height={400} rx={10} fill="#c4533a" opacity={0.6} />
        <path d="M 40 -860 L 220 -860 L 160 -560 L 100 -560 Z" fill="#cbd3d6" opacity={0.55} />
        <path d="M 60 -800 L 200 -800 L 160 -600 L 100 -600 Z" fill="#3a1d0c" />
        <rect x={190} y={-360} width={70} height={36} fill="#9a9a9a" />
        <circle cx={130} cy={-300} r={22} fill="#e6c08a" />
      </g>
      {/* scale */}
      <g transform="translate(920 -1380)">
        <rect x={0} y={-60} width={300} height={60} rx={8} fill="#b8b8b0" />
        <rect x={20} y={-80} width={260} height={24} rx={6} fill="#d5d5cc" />
        <rect x={90} y={-200} width={120} height={120} rx={10} fill="#2b2b2d" />
        <rect x={104} y={-176} width={92} height={40} fill="#3df58a" opacity={0.35} />
      </g>
      {/* paper bags of beans */}
      <g transform="translate(1500 -1380)">
        <path d="M 0 0 L 180 0 L 170 -300 L 10 -300 Z" fill="#b48a5a" />
        <path d="M 220 0 L 380 0 L 372 -260 L 228 -260 Z" fill="#9c7448" />
      </g>
      {/* window frame */}
      <rect x={winX0} y={-3500} width={winX1 - winX0} height={2700} fill="url(#glassRefl)" />
      <rect x={winX0} y={-3500} width={winX1 - winX0} height={2700} fill="none" stroke="#4a2c1a" strokeWidth={90} />
      <rect x={winX0 - 40} y={-800} width={winX1 - winX0 + 80} height={800} fill="#2b1a10" />
      {/* door: wood + glass (lit less) */}
      <rect x={doorX0} y={-3500} width={doorX1 - doorX0} height={3500} fill="#3d2414" />
      <rect x={doorX0 + 160} y={-3300} width={doorX1 - doorX0 - 320} height={2500} fill="#4a2a12" />
      <rect x={doorX0 + 160} y={-3300} width={doorX1 - doorX0 - 320} height={2500} fill="url(#shopLamp)" opacity={0.7} />
      <rect x={doorX0 + 160} y={-3300} width={doorX1 - doorX0 - 320} height={2500} fill="url(#glassRefl)" />
      {/* handle + lock (right edge of the door) */}
      <rect x={-420} y={-1700} width={40} height={360} rx={18} fill="#c9a86a" />
      <circle cx={-300} cy={-1400} r={34} fill="#d8c08a" />
      <rect x={-306} y={-1416} width={12} height={34} fill="#20150c" />
      {/* warm spill on the pavement */}
      <ellipse cx={1500} cy={140} rx={3600} ry={420} fill="#ffb36b" opacity={0.10 + 0.01 * Math.sin(t)} />
    </g>
  );
};

export type Cam = {s: number; ax: number; ay: number; camX: number};

export const Street: React.FC<{
  t: number;
  cam: Cam;
  blur?: number;
  dim?: number;
  carSweep?: number; // 0..1 headlight sweep across the walls
  fgPoles?: boolean;
}> = ({t, cam, blur = 0, dim = 0, carSweep = 0, fgPoles = true}) => {
  const {s, ax, ay, camX} = cam;
  const visL = camX + (0 - ax) / s - 6000;
  const visR = camX + (1080 - ax) / s + 6000;
  const mods = MODULES.filter((m) => m.x1 > visL && m.x0 < visR);
  const lamps = LAMPS.filter((L) => L > visL && L < visR);
  const tile = 1400;
  const tiles = [];
  for (let x = Math.floor(visL / tile) * tile; x < visR; x += tile) tiles.push(x);
  // foreground poles at parallax 1.35 (closer to camera)
  const P = 1.35;
  const fg = LAMPS.filter((L) => {
    const sx = ax + (L - camX) * s * P;
    return sx > -800 && sx < 1880;
  });
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: blur ? `blur(${blur}px)` : undefined}}>
      <rect width={1080} height={1920} fill="#07090d" />
      <g transform={`translate(${ax} ${ay}) scale(${s}) translate(${-camX} 0)`}>
        {mods.map((m) => (
          <g key={m.x0}>
            <rect x={m.x0 - 100} y={-16000} width={m.x1 - m.x0 + 200} height={16000} fill={m.wall} />
            <UpperFloors m={m} showLit />
            {m.kind === 'shutter' && <Shutter m={m} />}
            {m.kind === 'dark' && <rect x={m.x0 + 300} y={-3300} width={m.x1 - m.x0 - 600} height={3300} fill="#0b0a0a" />}
            {(m.kind === 'warm' || m.kind === 'cool') && <LitFront m={m} t={t} />}
            {(m.kind === 'warm' || m.kind === 'cool') && (
              <ellipse cx={(m.x0 + m.x1) / 2} cy={160} rx={(m.x1 - m.x0) * 0.7} ry={500} fill={m.kind === 'warm' ? '#ffb36b' : '#cfe8f0'} opacity={0.09} />
            )}
          </g>
        ))}
        {visR > -2000 && visL < 4600 && <CoffeeShop t={t} />}
        {/* pavement */}
        <rect x={visL} y={0} width={visR - visL} height={6000} fill="#17161a" />
        {tiles.map((x) => (
          <rect key={x} x={x} y={0} width={10} height={2200} fill="#0c0c0e" opacity={0.6} />
        ))}
        <rect x={visL} y={0} width={visR - visL} height={30} fill="#232226" />
        {/* lamp glow on pavement */}
        {lamps.map((L) => (
          <ellipse key={L} cx={L} cy={700} rx={3400} ry={900} fill="#ffc483" opacity={0.08} />
        ))}
        {/* passing headlights sweeping across the walls */}
        {carSweep > 0 && (
          <rect x={camX - 9000 + 18000 * carSweep} y={-6000} width={5000} height={6000} fill="#fff1d6" opacity={0.08 * Math.sin(Math.PI * carSweep)} style={{filter: 'blur(40px)'}} />
        )}
      </g>
      {/* far street lights / shop signs down the road, out of focus in the close shots */}
      {blur >= 5 &&
        Array.from({length: 26}).map((_, i) => {
          const span = 1500;
          const base = i * 173 + rnd(i + 3) * 120;
          const x = ((((base - camX * 0.05) % span) + span) % span) - 210;
          const y = 160 + rnd(i + 11) * 1100;
          const r = 34 + rnd(i + 19) * 70;
          const warm = rnd(i + 5) > 0.35;
          return <circle key={i} cx={x} cy={y} r={r} fill={warm ? '#ffbf7a' : '#cfe6f2'} opacity={0.10 + rnd(i + 7) * 0.16} />;
        })}
      {/* foreground curb poles, closer to camera */}
      {fgPoles && (
        <g transform={`translate(${ax} ${ay}) scale(${s * P}) translate(${-camX} 0)`}>
          {fg.map((L) => (
            <g key={L}>
              <rect x={L - 90} y={-20000} width={180} height={21000} fill="#050506" />
              <rect x={L - 90} y={-20000} width={36} height={21000} fill="#3a2b1e" opacity={0.6} />
            </g>
          ))}
        </g>
      )}
      {dim > 0 && <rect width={1080} height={1920} fill="#000" opacity={clamp(dim)} />}
    </svg>
  );
};

export const carSweepAt = (t: number) => {
  if (t > 18.6 && t < 22.8) return (t - 18.6) / 4.2;
  if (t > 36.8 && t < 41.2) return (t - 36.8) / 4.4;
  return 0;
};

export const lightsOn = (t: number, X: number) => {
  const store = storeLightAt(X);
  const lamp = lampLightAt(X);
  const car = bump(t, 19.2, 20.4, 21.2, 22.6) * 0.15;
  return {store, lamp, car};
};
