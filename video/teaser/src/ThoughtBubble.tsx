import React from 'react';
import {clamp, ramp} from './lib/time';

/** Thought bubbles that pop out of the man's head from time to time (film time, 30 s cut). */
export type Icon = 'receipt' | 'money' | 'box' | 'chart' | 'eye' | 'bulb';
export const THOUGHTS: {start: number; end: number; icon: Icon}[] = [
  {start: 0.7, end: 2.35, icon: 'receipt'}, // «أنا بعت كام النهارده؟»
  {start: 4.2, end: 6.3, icon: 'money'}, // «غطّى مصاريف المحل؟»
  {start: 12.9, end: 15.0, icon: 'box'}, // «عندي عجز قد إيه؟»
  {start: 16.4, end: 19.0, icon: 'chart'}, // «كسبان … ولا بخسر؟»
  {start: 21.0, end: 23.4, icon: 'eye'}, // «من ورايا وأنا مش شايفها؟»
  {start: 24.6, end: 26.4, icon: 'bulb'}, // «قريبًا… كل سؤال هيكون ليه إجابة.»
];

// overshoot ease
const back = (u: number) => {
  const x = clamp(u);
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};

const IconArt: React.FC<{icon: Icon; t: number; local: number}> = ({icon, t, local}) => {
  const bob = Math.sin(t * 5) * 3;
  switch (icon) {
    case 'receipt':
      return (
        <g transform={`translate(0 ${bob})`}>
          <path d="M -34 -46 L 34 -46 L 34 40 L 24 48 L 12 40 L 0 48 L -12 40 L -24 48 L -34 40 Z" fill="#ffffff" stroke="#2b2b30" strokeWidth={4} />
          {[-30, -16, -2].map((y, i) => (
            <rect key={y} x={-22} y={y} width={i === 2 ? 24 : 44} height={6} rx={3} fill="#b8b8c0" />
          ))}
          <text x={10} y={36} fontFamily="'CairoAR'" fontWeight={800} fontSize={44} fill="#e8513b" textAnchor="middle">
            ؟
          </text>
        </g>
      );
    case 'money':
      return (
        <g transform={`translate(0 ${bob})`}>
          {[24, 12, 0, -12].map((y, i) => (
            <g key={y} transform={`translate(${i % 2 ? 4 : -4} ${y})`}>
              <ellipse cx={-14} cy={6} rx={30} ry={10} fill="#b8861f" />
              <ellipse cx={-14} cy={0} rx={30} ry={10} fill="#f2c14e" stroke="#b8861f" strokeWidth={3} />
            </g>
          ))}
          <g transform={`translate(26 ${-18 + Math.sin(local * 6) * 4})`}>
            <circle r={22} fill="#e8513b" />
            <rect x={-11} y={-3} width={22} height={6} rx={3} fill="#fff" />
          </g>
        </g>
      );
    case 'box':
      return (
        <g transform={`translate(0 ${bob})`}>
          <path d="M -40 -14 L 0 -32 L 40 -14 L 0 4 Z" fill="#e0a86a" />
          <path d="M -40 -14 L 0 4 L 0 46 L -40 28 Z" fill="#c4874a" />
          <path d="M 40 -14 L 0 4 L 0 46 L 40 28 Z" fill="#a96e36" />
          <path d="M -20 -23 L 20 -5" stroke="#8a5a2a" strokeWidth={5} />
          <g transform={`translate(30 -36) scale(${0.9 + 0.1 * Math.sin(local * 8)})`}>
            <circle r={20} fill="#e8513b" />
            <rect x={-10} y={-3} width={20} height={6} rx={3} fill="#fff" />
          </g>
        </g>
      );
    case 'chart': {
      const flip = Math.sin(local * 4.5) > 0;
      return (
        <g transform={`translate(0 ${bob})`}>
          <rect x={-40} y={10} width={16} height={30} rx={3} fill="#c7c9d1" />
          <rect x={-16} y={-6} width={16} height={46} rx={3} fill="#c7c9d1" />
          <rect x={8} y={-20} width={16} height={60} rx={3} fill="#c7c9d1" />
          <g transform={`translate(30 -12) rotate(${flip ? 0 : 180})`}>
            <path d="M 0 -26 L 18 0 L 7 0 L 7 22 L -7 22 L -7 0 L -18 0 Z" fill={flip ? '#2fbf71' : '#e8513b'} />
          </g>
        </g>
      );
    }
    case 'eye': {
      const look = Math.sin(local * 3) * 8;
      const lid = Math.max(0, Math.sin(local * 2.2 - 1)) > 0.97 ? 1 : 0;
      return (
        <g transform={`translate(0 ${bob})`}>
          <path d="M -44 0 C -24 -30 24 -30 44 0 C 24 30 -24 30 -44 0 Z" fill="#fff" stroke="#2b2b30" strokeWidth={4} />
          <circle cx={look} cy={0} r={15} fill="#2b2b30" />
          <circle cx={look - 5} cy={-5} r={4} fill="#fff" />
          {lid ? <path d="M -44 0 C -24 -30 24 -30 44 0 Z" fill="#fff" /> : null}
          <text x={34} y={-14} fontFamily="'CairoAR'" fontWeight={800} fontSize={40} fill="#e8513b" textAnchor="middle">
            ؟
          </text>
        </g>
      );
    }
    case 'bulb': {
      const glow = 0.6 + 0.4 * Math.sin(local * 7);
      return (
        <g transform={`translate(0 ${bob})`}>
          <circle cx={0} cy={-8} r={46} fill="#ffd55a" opacity={0.25 * glow} />
          <path d="M -26 -14 C -26 -44 26 -44 26 -14 C 26 2 12 10 12 22 L -12 22 C -12 10 -26 2 -26 -14 Z" fill="#ffd55a" stroke="#c99a1e" strokeWidth={3} />
          <rect x={-12} y={24} width={24} height={8} rx={3} fill="#9aa0a8" />
          <rect x={-10} y={34} width={20} height={7} rx={3} fill="#7c828a" />
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (-150 + i * 30) * (Math.PI / 180);
            return <line key={i} x1={Math.cos(a) * 40} y1={-10 + Math.sin(a) * 40} x2={Math.cos(a) * 52} y2={-10 + Math.sin(a) * 52} stroke="#ffd55a" strokeWidth={5} strokeLinecap="round" opacity={glow} />;
          })}
        </g>
      );
    }
  }
};

const CLOUD =
  'M -70 20 C -100 20 -104 -20 -78 -30 C -84 -62 -44 -78 -24 -60 C -14 -88 30 -88 40 -60 C 64 -78 100 -58 88 -28 C 112 -16 104 22 76 24 C 76 52 36 60 22 44 C 6 64 -34 62 -40 40 C -60 52 -86 42 -70 20 Z';

export const ThoughtBubble: React.FC<{t: number; headX: number; headTop: number; headR: number}> = ({t, headX, headTop, headR}) => {
  const th = THOUGHTS.find((x) => t >= x.start && t < x.end + 0.25);
  if (!th) return null;
  const local = t - th.start;
  const outU = ramp(t, th.end, th.end + 0.22);
  // bubble sits above and ahead (screen-left) of the head, clamped to the frame
  const R = 1.6; // cloud scale
  const bx = clamp(headX - headR * 0.9 - 90, 230, 850);
  const by = clamp(headTop - 170, 240, 1050);
  const sx = headX - headR * 0.35;
  const sy = headTop + 30;
  const dots = [0, 1, 2].map((i) => {
    const f = (i + 1) / 4;
    const appear = back((local - i * 0.08) / 0.18);
    return {x: sx + (bx - sx) * f, y: sy + (by + 70 - sy) * f, r: (7 + i * 6) * appear};
  });
  const pop = back((local - 0.26) / 0.3);
  const s = pop * (1 - outU);
  const wob = 1 + 0.02 * Math.sin(local * 6);
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <defs>
        <filter id="bubbleShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="8" stdDeviation="12" floodColor="#000" floodOpacity="0.45" />
        </filter>
      </defs>
      <g opacity={1 - outU} filter="url(#bubbleShadow)">
        {dots.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={Math.max(0, d.r)} fill="#f6f2ea" />
        ))}
        <g transform={`translate(${bx} ${by}) scale(${R * s * wob} ${R * s / wob})`}>
          <path d={CLOUD} fill="#f6f2ea" />
          <path d={CLOUD} fill="none" stroke="#ffffff" strokeWidth={2} opacity={0.6} />
          <g transform="translate(6 -14) scale(0.9)">
            <IconArt icon={th.icon} t={t} local={local} />
          </g>
        </g>
      </g>
    </svg>
  );
};
