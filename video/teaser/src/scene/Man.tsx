import React from 'react';
import {clamp, lerp} from '../lib/time';

/**
 * Stand-in for the shop owner (late 30s, wheat skin, short black hair, light trimmed beard,
 * dark olive jacket open over a plain grey tee, dark trousers, keys on a small ring in the
 * RIGHT hand). Drawn in local "character units": feet centre at (260, 2540), ~1427 units/m.
 * He faces screen-left in a three-quarter turn so the face stays readable in every shot.
 */

export type Pose = {
  phase: number; // step phase (1 per step)
  walking: number; // 0..1
  gazeX: number; // -1 (screen-left / ahead) .. 1 (screen-right / behind)
  gazeY: number; // -1 up .. 1 down
  blink: number; // 0 open .. 1 closed
  brow: number; // 0 relaxed .. 1 knitted
  jaw: number; // 0 relaxed .. 1 clenched
  breath: number; // 0..1 chest rise
  tilt: number; // head tilt deg (+ = chin down)
  key: number; // face key light 0..1.4 (from the street/shop side, screen-left)
  keyColor: string;
  rim: number; // rim light 0..1 (from behind-right)
  rimColor: string;
  reach?: {x: number; y: number; amount: number; twist: number}; // right (far) hand target
  grip: number; // 0..1 knuckles tighten on keys
};

export const defaultPose: Pose = {
  phase: 0,
  walking: 0,
  gazeX: -0.5,
  gazeY: 0,
  blink: 0,
  brow: 0,
  jaw: 0,
  breath: 0,
  tilt: 0,
  key: 0.9,
  keyColor: '#ffd2a1',
  rim: 0.6,
  rimColor: '#ffcf96',
  grip: 0,
};

const deg = (d: number) => (d * Math.PI) / 180;
const rot = (a: number, L: number) => [-L * Math.sin(a), L * Math.cos(a)] as const;

const hex = (h: string) => {
  if (h.startsWith('rgb')) return (h.match(/[\d.]+/g) ?? ['0', '0', '0']).slice(0, 3).map(Number);
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const mix = (a: string, b: string, t: number) => {
  const A = hex(a);
  const B = hex(b);
  const c = A.map((v, i) => Math.round(lerp(v, B[i], clamp(t))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

/** two-bone IK; returns elbow & hand */
const ik = (sx: number, sy: number, tx: number, ty: number, l1: number, l2: number, bend: number) => {
  let dx = tx - sx;
  let dy = ty - sy;
  let d = Math.hypot(dx, dy);
  const max = l1 + l2 - 1;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  const a = Math.atan2(dy, dx);
  const cosB = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const b = Math.acos(cosB) * bend;
  const ex = sx + l1 * Math.cos(a + b);
  const ey = sy + l1 * Math.sin(a + b);
  return {ex, ey, hx: sx + dx, hy: sy + dy};
};

const SKIN = {lit: '#d7a074', mid: '#a8724c', dark: '#4f3121'};
const OLIVE = {lit: '#5d6339', mid: '#3c4026', dark: '#1d2013'};
const TEE = {lit: '#8a8d90', mid: '#64676b', dark: '#35373a'};

const Limb: React.FC<{pts: number[][]; w1: number; w2: number; color: string}> = ({pts, w1, w2, color}) => (
  <g strokeLinecap="round" strokeLinejoin="round" fill="none" stroke={color}>
    <path d={`M${pts[0][0]} ${pts[0][1]} L${pts[1][0]} ${pts[1][1]}`} strokeWidth={w1} />
    <path d={`M${pts[1][0]} ${pts[1][1]} L${pts[2][0]} ${pts[2][1]}`} strokeWidth={w2} />
  </g>
);

const Hand: React.FC<{x: number; y: number; a: number; skin: string; grip: number}> = ({x, y, a, skin, grip}) => (
  <g transform={`translate(${x} ${y}) rotate(${(a * 180) / Math.PI})`}>
    <ellipse cx={0} cy={28} rx={44 - grip * 4} ry={56 - grip * 8} fill={skin} />
    <path d={`M-30 50 Q -26 ${92 - grip * 30} -4 ${96 - grip * 34} Q 22 ${92 - grip * 30} 30 50 Z`} fill={skin} />
    <path d={`M-30 58 Q 0 ${70 - grip * 6} 30 58`} stroke="rgba(0,0,0,0.25)" strokeWidth={3} fill="none" />
  </g>
);

export const Keys: React.FC<{x: number; y: number; spin: number; glint: number}> = ({x, y, spin, glint}) => (
  <g transform={`translate(${x} ${y}) rotate(${spin})`}>
    <circle cx={0} cy={0} r={34} fill="none" stroke="#b9b6ad" strokeWidth={7} />
    <g fill="#c9c3b2" stroke="#6e6a60" strokeWidth={2}>
      <path d="M8 30 l12 120 l14 0 l2 -20 l8 0 l2 -14 l-8 0 l0 -14 l8 0 l-2 -14 l-8 0 l-10 -60 z" />
      <path d="M-16 28 l-34 110 l12 4 l10 -16 l8 4 l6 -14 l-8 -4 l4 -12 l8 2 l2 -12 l-8 -2 l14 -56 z" fill="#b8925a" />
      <path d="M26 20 l70 84 l10 -8 l-6 -16 l8 -6 l-8 -10 l-8 6 l-8 -10 l8 -6 l-10 -10 l-6 6 l-36 -40 z" />
    </g>
    <circle cx={14} cy={70} r={6 + glint * 10} fill="#fff6e0" opacity={0.25 + glint * 0.6} />
  </g>
);

export const Head: React.FC<{pose: Pose}> = ({pose}) => {
  const {gazeX, gazeY, blink, brow, jaw, key, keyColor, rim, rimColor} = pose;
  const kk = clamp(key, 0, 1);
  // flat, cel-shaded palette (wheat skin) — exposure stays steady, light only tints it
  const skin = mix('#a8724e', mix('#d39a6e', keyColor, 0.18), 0.45 + 0.55 * kk);
  const skinShade = mix('#7a4d33', '#9c6644', 0.5 * kk);
  const skinDeep = '#5b3824';
  const hair = '#151010';
  const hairHi = mix('#2e2522', keyColor, 0.12);
  const beard = '#2a1c16';
  const gx = clamp(gazeX, -1, 1);
  const gy = clamp(gazeY, -1, 1);
  const lid = clamp(blink + Math.max(0, gy) * 0.35, 0, 1);
  const bk = clamp(brow);
  const jw = clamp(jaw);

  const HEAD = 'M 222 74 C 314 72 374 148 374 248 C 374 330 334 402 272 434 C 246 448 206 450 180 438 C 116 408 80 330 80 248 C 80 148 132 76 222 74 Z';
  const HAIR =
    'M 80 236 C 66 122 142 42 238 40 C 326 38 390 98 386 192 C 385 232 378 262 368 286 L 352 286 C 354 236 342 198 316 178 C 284 156 238 158 200 148 C 154 138 112 168 98 236 Z';
  const EAR = 'M 352 232 C 386 222 400 262 388 296 C 380 318 360 324 348 314 Z';
  const eyes = [
    {cx: 232, cy: 262, rx: 21, ry: 15, ir: 11, gxs: 8},
    {cx: 146, cy: 262, rx: 15, ry: 13, ir: 9, gxs: 5},
  ];
  return (
    <g>
      <defs>
        <clipPath id="headClip">
          <path d={HEAD} />
        </clipPath>
        {eyes.map((e, i) => (
          <clipPath key={i} id={`eye${i}`}>
            <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} />
          </clipPath>
        ))}
      </defs>

      {/* rim light */}
      <g transform="translate(7 -3)" opacity={rim}>
        <path d={HEAD} fill={rimColor} />
        <path d={HAIR} fill={rimColor} />
        <path d={EAR} fill={rimColor} />
      </g>

      {/* neck */}
      <path d="M 184 400 L 182 520 L 312 520 L 316 380 Z" fill={skinShade} />
      <path d="M 184 410 C 220 446 270 446 316 404 L 316 450 C 270 476 220 470 184 446 Z" fill={skinDeep} opacity={0.55} />

      {/* ear */}
      <path d={EAR} fill={skinShade} />
      <path d="M 360 250 C 378 250 382 280 368 296" stroke={skinDeep} strokeWidth={6} fill="none" strokeLinecap="round" />

      {/* head */}
      <path d={HEAD} fill={skin} />
      <g clipPath="url(#headClip)">
        {/* cel shadow: near side of the face, turned away from the key light */}
        <path d="M 286 120 C 340 170 352 250 340 320 C 330 380 300 420 262 448 L 400 448 L 400 100 Z" fill={skinShade} />
        {/* soft blush / warmth on the lit cheek */}
        <ellipse cx={150} cy={308} rx={34} ry={20} fill="#c9714f" opacity={0.18} />
        {/* trimmed beard (solid, stylised) */}
        <path
          d="M 370 300 C 366 372 326 432 252 448 C 208 456 162 442 132 408 C 116 390 106 372 102 356 C 130 384 168 394 200 392 C 252 388 306 356 344 304 Z"
          fill={beard}
          opacity={0.8}
        />
        {/* sideburn */}
        <path d="M 340 236 L 356 236 L 358 300 L 340 296 Z" fill={beard} opacity={0.92} />
      </g>

      {/* nose: simple shape pointing toward screen-left */}
      <path d="M 192 248 C 184 284 168 302 152 310 C 160 324 186 326 204 316 C 206 296 202 270 192 248 Z" fill={skinShade} />
      <path d="M 152 310 C 160 324 186 326 204 316" stroke={skinDeep} strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.6} />

      {/* mustache + mouth */}
      <path d="M 134 340 C 158 322 212 320 240 336 C 220 346 200 344 188 342 C 172 346 154 348 134 340 Z" fill={beard} />
      <path
        d={`M ${160 + jw * 4} ${360 - jw} Q ${188} ${368 - jw * 6} ${218 - jw * 4} ${358 - jw}`}
        stroke="#6b3324"
        strokeWidth={7 - jw * 2}
        fill="none"
        strokeLinecap="round"
      />

      {/* eyes */}
      {eyes.map((e, i) => {
        const ix = e.cx + gx * e.gxs;
        const iy = e.cy + gy * 4;
        return (
          <g key={i}>
            <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill="#f3ece2" />
            <g clipPath={`url(#eye${i})`}>
              <circle cx={ix} cy={iy} r={e.ir} fill="#3b2314" />
              <circle cx={ix} cy={iy} r={e.ir * 0.55} fill="#0b0605" />
              <circle cx={ix - e.ir * 0.35} cy={iy - e.ir * 0.4} r={e.ir * 0.3} fill="#ffffff" />
              {/* upper lid: drops with blink / looking down */}
              <rect x={e.cx - e.rx - 2} y={e.cy - e.ry - 2} width={e.rx * 2 + 4} height={4 + lid * (e.ry * 2 + 2)} fill={skin} />
            </g>
            <path
              d={`M ${e.cx - e.rx - 2} ${e.cy - 2 + lid * e.ry} Q ${e.cx} ${e.cy - e.ry - 6 + lid * (e.ry * 2 + 4)} ${e.cx + e.rx + 2} ${e.cy - 4 + lid * e.ry}`}
              stroke={hair}
              strokeWidth={i === 0 ? 5 : 4}
              fill="none"
              strokeLinecap="round"
            />
          </g>
        );
      })}

      {/* brows: solid, rounded; inner heads lower and pull together when knitted */}
      <g transform={`rotate(${-6 + bk * 14} ${208} ${226})`}>
        <rect x={204 - bk * 4} y={218 + bk * 6} width={62} height={14} rx={7} fill={hair} />
      </g>
      <g transform={`rotate(${8 - bk * 14} ${170} ${228})`}>
        <rect x={120} y={220 + bk * 6} width={50 + bk * 4} height={12} rx={6} fill={hair} />
      </g>

      {/* hair */}
      <path d={HAIR} fill={hair} />
      <path d="M 150 96 C 196 66 270 62 330 96 C 290 84 210 82 150 96 Z" fill={hairHi} />
      <path d="M 120 128 C 150 100 186 88 216 86" stroke={hairHi} strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.7} />
    </g>
  );
};

export const Man: React.FC<{pose: Pose; showKeys?: boolean}> = ({pose, showKeys = true}) => {
  const {phase, walking, breath, tilt, rim, rimColor, key} = pose;
  const sw = Math.sin(Math.PI * phase);
  const cw = Math.cos(Math.PI * phase);
  const bob = 16 * walking * Math.abs(sw);
  const k = clamp(key, 0, 1.2);
  const olive = mix(OLIVE.dark, OLIVE.mid, 0.4 + 0.6 * k);
  const oliveLit = mix(OLIVE.mid, OLIVE.lit, k);
  const tee = mix(TEE.dark, TEE.mid, 0.4 + 0.6 * k);
  const pants = '#16171b';
  const skin = mix(SKIN.dark, SKIN.mid, 0.5 + 0.5 * k);

  // legs
  const A = deg(24) * walking;
  const leg = (px: number, side: 1 | -1) => {
    const th = side * A * sw;
    const knee = -deg(6 + 34 * Math.max(0, side * cw)) * walking - deg(3);
    const [kx, ky] = rot(th, 600);
    const [fx, fy] = rot(th + knee, 620);
    return {p: [[px, 1260], [px + kx, 1260 + ky], [px + kx + fx, 1260 + ky + fy]], a: th + knee};
  };
  const near = leg(330, 1);
  const far = leg(200, -1);

  // arms (near = his LEFT, toward camera; far = his RIGHT with keys)
  const armSwing = deg(16) * walking;
  const nearArm = (() => {
    const a1 = -armSwing * sw;
    const [ex, ey] = rot(a1, 470);
    const [hx, hy] = rot(a1 + deg(12 + 8 * walking), 430);
    return [[395, 520], [395 + ex, 520 + ey], [395 + ex + hx, 520 + ey + hy]];
  })();
  let farArm: number[][];
  let handA = 0;
  if (pose.reach && pose.reach.amount > 0.001) {
    const r = pose.reach;
    const restA = armSwing * sw;
    const [rex, rey] = rot(restA, 470);
    const [rhx, rhy] = rot(restA + deg(14), 430);
    const rest = {hx: 125 + rex + rhx, hy: 520 + rey + rhy};
    const tx = lerp(rest.hx, r.x, r.amount);
    const ty = lerp(rest.hy, r.y, r.amount);
    const s = ik(125, 520, tx, ty, 470, 430, 1);
    farArm = [[125, 520], [s.ex, s.ey], [s.hx, s.hy]];
    handA = Math.atan2(s.hy - s.ey, s.hx - s.ex) - Math.PI / 2 + deg(r.twist);
  } else {
    const a1 = armSwing * sw;
    const [ex, ey] = rot(a1, 470);
    const [hx, hy] = rot(a1 + deg(14 + 6 * walking), 430);
    farArm = [[125, 520], [125 + ex, 520 + ey], [125 + ex + hx, 520 + ey + hy]];
    handA = a1 + deg(14);
  }
  const nearHandA = Math.atan2(nearArm[2][1] - nearArm[1][1], nearArm[2][0] - nearArm[1][0]) - Math.PI / 2;

  const JACKET =
    'M 112 500 C 150 470 196 460 232 466 L 300 466 C 352 474 402 492 424 532 C 444 600 450 720 444 880 L 436 1300 L 92 1300 L 84 900 C 78 760 82 600 112 500 Z';
  const TEE_P = 'M 168 478 L 266 474 C 262 700 258 1000 254 1262 L 152 1262 C 146 1000 150 720 168 478 Z';

  const body = (silhouette?: string) => {
    const f = (c: string) => silhouette ?? c;
    return (
      <g>
        {/* far arm behind torso */}
        <Limb pts={farArm} w1={100} w2={88} color={f(mix(OLIVE.dark, olive, 0.5))} />
        <Hand x={farArm[2][0]} y={farArm[2][1]} a={handA} skin={f(mix(SKIN.dark, skin, 0.6))} grip={pose.grip} />
        {/* legs */}
        <Limb pts={far.p} w1={124} w2={104} color={f('#101114')} />
        <ellipse cx={far.p[2][0] - 26} cy={far.p[2][1] + 22} rx={88} ry={34} transform={`rotate(${(far.a * 180) / Math.PI} ${far.p[2][0]} ${far.p[2][1]})`} fill={f('#0d0b0a')} />
        <Limb pts={near.p} w1={130} w2={110} color={f(pants)} />
        <ellipse cx={near.p[2][0] - 28} cy={near.p[2][1] + 22} rx={92} ry={36} transform={`rotate(${(near.a * 180) / Math.PI} ${near.p[2][0]} ${near.p[2][1]})`} fill={f('#1a1411')} />
        {/* torso */}
        <g transform={`translate(0 ${-breath * 6}) `}>
          <path d={JACKET} fill={f(olive)} />
          <path d={TEE_P} fill={f(tee)} />
          {!silhouette && (
            <>
              {/* lapels / open front edges */}
              <path d="M 168 478 C 150 720 146 1000 152 1262 L 120 1262 C 118 1000 124 720 150 490 Z" fill={oliveLit} opacity={0.55} />
              <path d="M 266 474 C 262 700 258 1000 254 1262 L 286 1262 C 292 1000 296 700 300 480 Z" fill={OLIVE.dark} opacity={0.8} />
              <path d="M 232 466 L 270 470 L 262 560 Z" fill={OLIVE.dark} />
              <path d="M 168 480 C 170 452 176 438 186 432 L 200 470 Z" fill={oliveLit} />
              <path d="M 262 474 C 280 440 296 424 312 420 C 330 440 340 470 344 492 Z" fill={olive} />
              <path d="M 196 470 C 220 482 250 482 270 470" stroke={TEE.dark} strokeWidth={8} fill="none" />
              <path d="M 196 470 L 170 480 L 186 560 Z" fill={oliveLit} opacity={0.6} />
              {/* pocket & seam */}
              <path d="M 300 960 L 410 950" stroke={OLIVE.dark} strokeWidth={6} />
              <path d="M 424 532 C 440 700 444 900 436 1300" stroke={OLIVE.dark} strokeWidth={10} fill="none" opacity={0.6} />
              <path d="M 92 1300 L 436 1300" stroke={OLIVE.dark} strokeWidth={14} />
            </>
          )}
        </g>
        {/* near arm in front */}
        <Limb pts={nearArm} w1={108} w2={94} color={f(olive)} />
        {!silhouette && <path d={`M ${nearArm[0][0] + 30} ${nearArm[0][1]} L ${nearArm[1][0] + 30} ${nearArm[1][1]}`} stroke={OLIVE.dark} strokeWidth={22} strokeLinecap="round" opacity={0.5} />}
        <Hand x={nearArm[2][0]} y={nearArm[2][1]} a={nearHandA} skin={f(skin)} grip={0} />
      </g>
    );
  };

  return (
    <g transform={`translate(0 ${bob})`}>
      {/* rim light silhouette */}
      <g transform="translate(9 -4)" opacity={rim * 0.85}>
        {body(rimColor)}
      </g>
      {body()}
      {showKeys && (
        <Keys x={farArm[2][0] - 10} y={farArm[2][1] + 70} spin={-20 + 25 * Math.sin(phase * Math.PI * 0.5)} glint={0.3 * rim} />
      )}
      <g transform={`translate(0 ${-breath * 8}) rotate(${tilt} 230 470)`}>
        <Head pose={pose} />
      </g>
      <g transform={`translate(0 ${-breath * 6})`}>
        <path d="M 176 490 C 210 520 290 520 324 490 L 330 540 L 170 540 Z" fill={tee} />
        <path d="M 176 490 C 210 520 290 520 324 490 L 328 504 C 292 538 208 538 172 504 Z" fill={mix(TEE.dark, tee, 0.6)} />
        <path d="M 150 520 C 150 496 160 482 174 476 L 196 532 L 164 560 Z" fill={oliveLit} />
        <path d="M 324 472 C 344 478 360 496 366 520 L 338 560 L 320 524 Z" fill={olive} />
      </g>
    </g>
  );
};
