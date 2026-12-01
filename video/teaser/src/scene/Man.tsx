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
  const k = clamp(key, 0, 1.4);
  const skinLit = mix(SKIN.mid, mix(SKIN.lit, keyColor, 0.25), k);
  const skinMid = mix(SKIN.dark, SKIN.mid, 0.35 + 0.55 * Math.min(k, 1));
  const skinShadow = mix('#1a0f0a', SKIN.dark, 0.6 + 0.4 * Math.min(k, 1));
  const gx = clamp(gazeX, -1, 1);
  const gy = clamp(gazeY, -1, 1);
  const lid = clamp(blink + Math.max(0, gy) * 0.35, 0, 1);
  const bk = clamp(brow);
  const jw = clamp(jaw);
  const FACE =
    'M 178 92 C 146 104 130 140 128 182 C 127 200 126 212 122 224 C 128 240 128 256 121 276 L 108 304 C 110 314 120 318 133 316 C 131 328 133 338 139 350 C 138 370 145 392 166 410 C 205 428 252 402 288 350 C 296 330 300 314 302 300 C 326 240 322 150 284 106 C 256 82 210 80 178 92 Z';
  const HAIR =
    'M 140 150 C 138 100 180 64 236 64 C 302 64 344 110 338 188 C 336 222 330 248 322 264 C 316 238 308 216 298 206 C 302 172 290 142 262 130 C 222 114 180 128 140 150 Z';
  const eyeN = 'M 186 241 C 196 231 216 231 229 240 C 217 249 198 250 186 241 Z';
  const eyeF = 'M 136 243 C 141 236 152 236 159 242 C 151 248 142 248 136 243 Z';
  return (
    <g>
      <defs>
        <clipPath id="faceClip">
          <path d={FACE} />
        </clipPath>
        <clipPath id="eyeN">
          <path d={eyeN} />
        </clipPath>
        <clipPath id="eyeF">
          <path d={eyeF} />
        </clipPath>
        <linearGradient id="faceShade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={skinLit} />
          <stop offset="0.45" stopColor={skinLit} />
          <stop offset="0.72" stopColor={skinMid} />
          <stop offset="1" stopColor={skinShadow} />
        </linearGradient>
        <radialGradient id="cheekLight" cx="0.38" cy="0.52" r="0.35">
          <stop offset="0" stopColor={keyColor} stopOpacity={0.22 * k} />
          <stop offset="1" stopColor={keyColor} stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* rim (behind-right light) */}
      <g transform="translate(7 -3)" opacity={rim}>
        <path d={FACE} fill={rimColor} />
        <path d={HAIR} fill={rimColor} />
        <path d="M 292 250 C 318 238 330 262 322 292 C 316 318 300 322 290 312 Z" fill={rimColor} />
      </g>
      {/* neck */}
      <path d="M 180 380 L 176 486 L 292 486 L 286 340 Z" fill={skinShadow} />
      <path d="M 180 392 L 178 470 L 214 476 L 210 410 Z" fill={skinMid} opacity={0.55} />
      {/* face */}
      <path d={FACE} fill="url(#faceShade)" />
      <g clipPath="url(#faceClip)">
        <rect x={100} y={80} width={240} height={360} fill="url(#cheekLight)" />
        {/* jaw / under-chin shadow */}
        <path d="M 150 400 C 200 430 260 400 300 330 L 320 430 L 140 440 Z" fill={skinShadow} opacity={0.55} />
        {/* eye socket shade */}
        <ellipse cx={208} cy={236} rx={30} ry={16} fill={skinShadow} opacity={0.16} />
        {/* cheekbone highlight */}
        <ellipse cx={190} cy={282} rx={30} ry={14} fill={skinLit} opacity={0.35 * k} />
        {/* nose side shadow */}
        <path d="M 150 314 C 160 300 170 276 174 248 C 180 280 178 302 162 322 Z" fill={skinShadow} opacity={0.35} />
        {/* masseter tension */}
        <path d="M 262 318 C 272 340 270 360 258 378" stroke={skinShadow} strokeWidth={6} fill="none" opacity={0.15 + jw * 0.45} />
        {/* stubble + trimmed beard */}
        <path
          d="M 136 340 C 150 344 170 344 200 340 C 232 334 262 316 294 300 C 292 340 262 396 215 416 C 190 424 165 416 152 400 C 140 384 136 366 139 352 Z"
          fill="#1e1510"
          opacity={0.38}
        />
        <path d="M 294 296 C 300 270 300 240 296 222 L 286 224 C 290 250 290 274 286 300 Z" fill="#1e1510" opacity={0.55} />
        <path d={`M 133 ${326} C 150 ${319} 176 ${322} 194 ${331} C 178 336 150 334 134 331 Z`} fill="#140d09" opacity={0.65} />
      </g>
      {/* hair */}
      <path d={HAIR} fill="#0c0908" />
      <path d="M 160 120 C 200 96 260 92 300 120" stroke="#2a2420" strokeWidth={5} fill="none" opacity={0.5} />
      {/* ear */}
      <path d="M 292 250 C 318 238 330 262 322 292 C 316 318 300 322 290 312 Z" fill={skinMid} />
      <path d="M 300 262 C 312 262 314 282 306 296" stroke={skinShadow} strokeWidth={4} fill="none" />
      {/* nose ridge + nostril */}
      <path d="M 172 236 C 162 258 130 288 113 302" stroke={skinLit} strokeWidth={4} fill="none" opacity={0.35 + 0.3 * k} />
      <path d="M 126 312 C 134 305 146 305 151 313 C 146 320 136 320 130 318" stroke={skinShadow} strokeWidth={4} fill="none" />
      {/* mouth */}
      <path
        d={`M ${146 + jw * 2} ${353 - jw} C 160 ${357 - jw * 2} 178 ${357 - jw * 2} ${196 - jw * 4} ${352 - jw}`}
        stroke="#3b221a"
        strokeWidth={4}
        fill="none"
        strokeLinecap="round"
      />
      <path d={`M 152 362 C 165 ${368 - jw * 2} 182 ${368 - jw * 2} 192 362`} stroke={skinLit} strokeWidth={3} fill="none" opacity={0.3} />
      {/* eyes */}
      {[
        {path: eyeN, clip: 'url(#eyeN)', cx: 207, cy: 240, r: 7.5, gxs: 9, w: [186, 229]},
        {path: eyeF, clip: 'url(#eyeF)', cx: 148, cy: 242, r: 5.5, gxs: 5.5, w: [136, 159]},
      ].map((e, i) => (
        <g key={i}>
          <path d={e.path} fill="#d8cfc4" />
          <g clipPath={e.clip}>
            <circle cx={e.cx + gx * e.gxs} cy={e.cy + gy * 3} r={e.r} fill="#2b1a10" />
            <circle cx={e.cx + gx * e.gxs} cy={e.cy + gy * 3} r={e.r * 0.48} fill="#070403" />
            <circle cx={e.cx + gx * e.gxs - e.r * 0.35} cy={e.cy + gy * 3 - e.r * 0.4} r={e.r * 0.28} fill="#fffaf0" opacity={0.95} />
            {/* upper lid */}
            <rect x={e.w[0] - 4} y={e.cy - 14} width={e.w[1] - e.w[0] + 8} height={4 + lid * 18} fill={skinMid} />
          </g>
          <path d={e.path} fill="none" stroke="#1a100b" strokeWidth={i === 0 ? 2.5 : 2} />
          <path
            d={`M ${e.w[0]} ${e.cy + 1 - 9 + lid * 9} Q ${(e.w[0] + e.w[1]) / 2} ${e.cy - 11 + lid * 14} ${e.w[1]} ${e.cy - 8 + lid * 9}`}
            stroke="#120a07"
            strokeWidth={i === 0 ? 3.5 : 2.5}
            fill="none"
          />
        </g>
      ))}
      {/* brows: inner ends drop & draw together when knitted */}
      <path
        d={`M ${184 - bk * 2} ${220 + bk * 5} C 198 ${210 + bk * 2} 220 208 238 214`}
        stroke="#0f0a08"
        strokeWidth={8}
        fill="none"
        strokeLinecap="round"
      />
      <path d={`M 134 222 C 140 214 152 ${212 + bk * 2} ${162 + bk * 2} ${216 + bk * 5}`} stroke="#0f0a08" strokeWidth={6} fill="none" strokeLinecap="round" />
      <path d="M 176 226 C 178 222 180 220 182 222" stroke={skinShadow} strokeWidth={2} fill="none" opacity={bk * 0.8} />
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
    </g>
  );
};
