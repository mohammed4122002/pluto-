import React from 'react';
import {AbsoluteFill, Audio, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import footage from './footage.generated.json';
import {bump, clamp, FPS, KEYS_INSERT, lerp, manX, ramp, SHOTS, TL, toDesign, voActive, walkPhase} from './lib/time';
import {defaultPose, Keys, Man, mix, Pose} from './scene/Man';
import {Cam, carSweepAt, lightsOn, storeColorAt, Street} from './scene/Street';
import {EndCard} from './EndCard';
import {Captions} from './Captions';
import {ThoughtBubble} from './ThoughtBubble';
import {cutPunch, FX} from './FX';
import {Film} from './Film';


type ShotKey = keyof typeof SHOTS;
const shotAt = (t: number): ShotKey => {
  for (const k of Object.keys(SHOTS) as ShotKey[]) if (t >= SHOTS[k][0] && t < SHOTS[k][1]) return k;
  return 's09';
};

const PLATES: Record<string, string> = {
  s01: 'shot01_lock.mp4',
  s02: 'shot02_side_track.mp4',
  s03: 'shot03_three_quarter.mp4',
  s04: 'shot04_front_side.mp4',
  s05: 'shot05_face.mp4',
  s06: 'shot06_close.mp4',
  s07: 'shot07_closest.mp4',
  s08: 'shot07_closest.mp4', // the hold is the tail of the closest shot
};
const have = (f: string) => (footage as Record<string, boolean>)[f] === true;

const BLINKS = [1.25, 4.85, 8.1, 11.6, 15.0, 19.7, 22.4, 25.1, 31.7, 37.6, 39.5, 44.3, 47.0, 53.6, 55.45];
const blinkAt = (t: number) => {
  let b = 0;
  for (const s of BLINKS) b = Math.max(b, bump(t, s, s + 0.06, s + 0.09, s + 0.17));
  return b;
};

/** Camera for each shot: scale (px per unit), where the feet land on screen, and a soft zoom. */
const camFor = (k: ShotKey, t: number): {cam: Cam; zoom: number; blur: number; headY: number} => {
  const X = manX(t);
  const headAt = (s: number, headY: number) => headY + 2290 * s; // ay from desired head-centre y
  switch (k) {
    case 's01': {
      const s = 0.62;
      // face first (first two seconds), then open up so the hand on the lock reads in the same frame
      const zoom = 1.28 + 0.06 * ramp(t, 0, 1.9) - 0.34 * ramp(t, 2.3, 2.95);
      return {cam: {s, ax: 540, ay: 1900, camX: 330}, zoom, blur: 0, headY: 0};
    }
    case 's02': {
      const s = 0.85;
      return {cam: {s, ax: 610, ay: headAt(s, 690), camX: X}, zoom: 1, blur: 1.2, headY: 690};
    }
    case 's03': {
      const s = 1.45;
      return {cam: {s, ax: 600, ay: headAt(s, 700), camX: X - 40 * (t - 14.1)}, zoom: 1, blur: 5, headY: 700};
    }
    case 's04': {
      const s = lerp(1.2, 1.9, ramp(t, 26.0, 32.5));
      const hy = lerp(760, 740, ramp(t, 26, 32.5));
      return {cam: {s, ax: 570, ay: headAt(s, hy), camX: X}, zoom: 1, blur: 6, headY: hy};
    }
    case 's05': {
      const s = 2.1;
      return {cam: {s, ax: 590, ay: headAt(s, 800), camX: X}, zoom: 1, blur: 8, headY: 800};
    }
    case 's06': {
      const s = 2.3;
      // camera retreating at walking speed: background slowly grows
      return {cam: {s, ax: 590, ay: headAt(s, 790), camX: X}, zoom: 1, blur: 9, headY: 790};
    }
    default: {
      const s = 2.8;
      const hy = lerp(830, 820, ramp(t, 47.5, 52));
      return {cam: {s, ax: 600, ay: headAt(s, hy), camX: X}, zoom: 1, blur: 11, headY: hy};
    }
  }
};

const poseAt = (t: number): Pose => {
  const {phase, walking} = walkPhase(t);
  const X = manX(t);
  const L = lightsOn(t, X);
  const p: Pose = {...defaultPose, phase, walking, blink: blinkAt(t)};
  // exposure on the face stays steady: key never drops below ~0.7
  p.key = 0.72 + 0.28 * L.lamp + 0.22 * L.store + L.car;
  p.keyColor = mix('#ffd6a8', storeColorAt(X) === '#d7ecf2' ? '#e6f1f4' : '#ffd0a0', L.store);
  p.rim = 0.25 + 0.6 * L.store + L.car * 2;
  p.rimColor = storeColorAt(X) === '#d7ecf2' ? '#d9eef4' : '#ffc888';
  // breathing
  p.breath = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 0.27);

  // ---------- shot 01: lock up
  if (t < 5.2) {
    p.key = 1.05; // shop window light on cheek and eye
    p.rim = 0.75;
    p.rimColor = '#ffc27a';
    const reachIn = ramp(t, 1.7, 2.4) * (1 - ramp(t, 3.95, 4.5));
    const twist = -45 * ramp(t, 2.85, 3.1);
    const tug = 40 * bump(t, 3.62, 3.7, 3.74, 3.86);
    p.reach = {x: -440 + tug, y: 1120, amount: reachIn, twist};
    p.gazeX = lerp(-0.35, -0.75, ramp(t, 1.8, 2.4));
    p.gazeY = lerp(0.05, 0.55, ramp(t, 1.9, 2.5)) * (1 - ramp(t, 3.9, 4.3)) - 0.1 * ramp(t, 3.9, 4.3);
    p.gazeX = lerp(p.gazeX, -0.85, ramp(t, 3.9, 4.3));
    p.breath = 0.3 + 0.7 * bump(t, 3.95, 4.3, 4.4, 4.9);
    p.tilt = 4 * ramp(t, 1.9, 2.5) * (1 - ramp(t, 3.9, 4.3));
    return p;
  }
  // ---------- shot 02: «أنا بعت كام النهارده؟»
  p.gazeX = -0.7;
  p.gazeY = 0;
  if (t < 14.1) {
    const down = bump(t, 6.55, 6.85, 7.45, 7.9);
    p.gazeY = 0.65 * down;
    p.tilt = 3 * down;
    return p;
  }
  // ---------- shot 03: «… غطّى مصاريف المحل ولا لأ؟»
  if (t < 23.2) {
    p.brow = 0.35 * ramp(t, 18.0, 18.6);
    p.gazeX = lerp(-0.7, -0.55, bump(t, 18.6, 18.8, 19.5, 19.9));
    p.breath = Math.max(p.breath, bump(t, 20.25, 20.7, 20.9, 21.5));
    return p;
  }
  // ---------- shot 04: «والموظفين… سجّلوا كل البيعات؟ ولا في حاجة ما اتسجّلتش؟»
  if (t < 32.5) {
    p.brow = 0.35;
    p.gazeX = lerp(-0.7, 0.75, bump(t, 27.25, 27.45, 27.85, 28.1));
    p.jaw = 0.75 * bump(t, 29.3, 29.8, 31.0, 31.6);
    return p;
  }
  // ---------- shot 05: «طب العجز كام بالظبط؟ والفرق ده جه منين؟»
  if (t < 40) {
    p.brow = 0.5;
    p.jaw = 0.55 + 0.2 * bump(t, 34.6, 34.9, 35.4, 35.8);
    p.breath = Math.max(p.breath, bump(t, 33.05, 33.3, 33.4, 33.7));
    const down = bump(t, 35.65, 35.85, 36.25, 36.6);
    p.gazeY = 0.6 * down;
    p.tilt = 2 * down;
    return p;
  }
  // ---------- shot 06: «أنا محتاج أعرف… أنا كسبت ولا خسرت؟»
  if (t < 47.5) {
    p.brow = 0.55;
    p.jaw = 0.35;
    p.breath = Math.max(p.breath, bump(t, 42.25, 42.45, 42.55, 42.9), bump(t, 45.5, 45.8, 46, 46.5));
    p.gazeY = 0.25 * bump(t, 41.4, 41.6, 42.4, 42.6) - 0.22 * bump(t, 42.5, 42.7, 44.5, 45.2);
    return p;
  }
  // ---------- shot 07 + 08: «أنا اتسرقت… ولا إيه اللي حصل معايا؟» then the hold
  p.brow = lerp(0.6, 0.8, ramp(t, 49, 50.5));
  p.jaw = 0.45;
  p.gazeX = lerp(-0.7, 0.35, bump(t, 48.9, 49.05, 49.35, 49.6));
  p.gazeX = lerp(p.gazeX, -0.5, ramp(t, 50.2, 50.8));
  // held breath at the pause after «اتسرقت»
  p.breath = lerp(p.breath, 0.85, bump(t, 49.8, 49.95, 50.15, 50.4));
  p.grip = ramp(t, 50.2, 50.6);
  // short silence, then «قريبًا… كل سؤال هيكون ليه إجابة.»: the doubt eases, eyes lift to the road
  const settle = ramp(t, 51.85, 52.6);
  p.brow = lerp(p.brow, 0.15, settle);
  p.jaw = lerp(p.jaw, 0, settle);
  p.gazeY = -0.18 * settle;
  p.gazeX = lerp(p.gazeX, -0.65, settle);
  if (t >= 55) {
    p.breath = 0.5 + 0.12 * Math.sin((t - 55) * 5);
  }
  return p;
};

const KeysInsert: React.FC<{t: number}> = ({t}) => {
  const u = clamp((t - KEYS_INSERT[0]) / (KEYS_INSERT[1] - KEYS_INSERT[0]));
  const X = manX(t);
  const flip = 180 * ramp(u, 0.2, 0.62);
  if (have('shot05_keys_insert.mp4')) {
    return <OffthreadVideo src={staticFile('footage/shot05_keys_insert.mp4')} style={{width: 1080, height: 1920, objectFit: 'cover'}} muted />;
  }
  const s = 2.6;
  return (
    <AbsoluteFill>
      <Street t={t} cam={{s: 1.6, ax: 540, ay: 1500 + 1300 * 1.6, camX: X}} blur={16} fgPoles={false} />
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <defs>
          <radialGradient id="handLight" cx="0.4" cy="0.45" r="0.6">
            <stop offset="0" stopColor="#ffcf9a" stopOpacity={0.25} />
            <stop offset="1" stopColor="#000" stopOpacity={0} />
          </radialGradient>
        </defs>
        <g transform={`translate(${560 - u * 30} ${880 + 10 * Math.sin(u * Math.PI)}) scale(${s})`}>
          {/* jacket cuff, coming in from the upper right (right hand, walking screen-left) */}
          <path d="M 70 -330 C 150 -320 230 -260 250 -200 L 170 -20 C 120 -40 40 -80 -10 -110 Z" fill="#2f3321" />
          <path d="M -10 -110 C 40 -80 120 -40 170 -20 L 160 10 C 110 -10 30 -50 -22 -80 Z" fill="#1b1e12" />
          {/* closed fist, side view, knuckles toward camera */}
          <g transform="rotate(-18)">
            <path d="M -60 -40 C -70 40 -50 120 0 140 C 50 150 90 120 96 60 C 100 0 80 -50 40 -70 C 0 -84 -48 -76 -60 -40 Z" fill="#a8714b" />
            <path d="M -44 -30 C -50 30 -36 90 4 110 C -10 60 -16 10 -10 -40 Z" fill="#c99067" opacity={0.55} />
            {[0, 1, 2, 3].map((i) => (
              <g key={i}>
                <path d={`M ${-50 + i * 2} ${-10 + i * 34} C ${-80 + i * 3} ${-4 + i * 34} ${-84 + i * 4} ${22 + i * 34} ${-56 + i * 4} ${28 + i * 34}`} stroke="#6a4129" strokeWidth={5} fill="none" />
                <ellipse cx={-62 + i * 3} cy={10 + i * 34} rx={22} ry={15} fill="#b47a52" />
                <ellipse cx={-68 + i * 3} cy={6 + i * 34} rx={8} ry={5} fill="#d6a07a" opacity={0.6} />
              </g>
            ))}
            {/* thumb over the index finger */}
            <path d="M 30 -60 C -10 -60 -46 -44 -60 -24 C -50 -14 -20 -20 10 -30 C 40 -36 52 -50 30 -60 Z" fill="#b97f56" />
            <path d="M -60 -24 C -54 -30 -46 -32 -40 -30" stroke="#e4b28c" strokeWidth={4} fill="none" />
          </g>
          <g transform={`translate(-70 120) scale(1, ${Math.cos((flip * Math.PI) / 180) * 0.6 + (flip > 90 ? -0.4 : 0.4)})`}>
            <Keys x={0} y={0} spin={-30 + flip * 0.3} glint={bump(u, 0.35, 0.45, 0.55, 0.7)} />
          </g>
        </g>
        <rect width={1080} height={1920} fill="url(#handLight)" />
      </svg>
    </AbsoluteFill>
  );
};

/** head centre / top / radius on screen, for the thought bubbles */
const headOnScreen = (t: number) => {
  const k = shotAt(t);
  if (k === 's09' || (k === 's05' && t >= KEYS_INSERT[0] && t < KEYS_INSERT[1])) return null;
  const {cam, zoom} = camFor(k, t);
  const X = manX(t);
  const fx = cam.ax + (X - cam.camX) * cam.s;
  const faceX = fx + (220 - 260) * cam.s;
  const faceY = cam.ay + (250 - 2540) * cam.s;
  return {x: faceX, top: faceY + (40 - 250) * cam.s * zoom, r: 150 * cam.s * zoom};
};

const Scene: React.FC<{t: number; tc: number}> = ({t, tc}) => {
  const k = shotAt(t);
  if (k === 's09') return <EndCard t={t} />;
  if (k === 's05' && t >= KEYS_INSERT[0] && t < KEYS_INSERT[1]) return <KeysInsert t={t} />;
  const plate = PLATES[k];
  if (plate && have(plate)) {
    // frame (in the 30 s cut) where this plate's own 0 s would fall
    const startFrame = Math.round((tc - (t - SHOTS[k === 's08' ? 's07' : k][0])) * FPS);
    return (
      <AbsoluteFill>
        <Sequence from={startFrame} layout="none">
          <OffthreadVideo src={staticFile(`footage/${plate}`)} muted style={{width: 1080, height: 1920, objectFit: 'cover'}} />
        </Sequence>
      </AbsoluteFill>
    );
  }
  const {cam, zoom, blur} = camFor(k, t);
  const pose = poseAt(t);
  const X = manX(t);
  const fx = cam.ax + (X - cam.camX) * cam.s;
  const faceX = fx + (220 - 260) * cam.s;
  const faceY = cam.ay + (250 - 2540) * cam.s;
  const dim = k === 's08' ? 0.25 * ramp(t, 55, 56) : 0;
  const bgZoom = k === 's06' ? 1 + 0.05 * ramp(t, 40, 47.5) : 1;
  return (
    <AbsoluteFill style={{transform: `scale(${zoom})`, transformOrigin: `${faceX}px ${faceY}px`}}>
      <AbsoluteFill style={{transform: `scale(${bgZoom})`, transformOrigin: `${faceX}px ${faceY}px`}}>
        <Street t={t} cam={cam} blur={blur} carSweep={carSweepAt(t)} fgPoles={k === 's02' || k === 's01'} />
      </AbsoluteFill>
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <g transform={`translate(${fx} ${cam.ay}) scale(${cam.s}) translate(-260 -2540)`}>
          <Man pose={pose} />
        </g>
      </svg>
      {/* foreground lamp post on the 02→03 cut is drawn by Street (fgPoles) under the man; redraw a soft one above */}
      {dim > 0 && <AbsoluteFill style={{background: '#000', opacity: dim}} />}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ audio mix
const dbToGain = (db: number) => Math.pow(10, db / 20);

const streetDb = (t: number) => {
  const v = voActive(t);
  let db = lerp(-9, -18, v); // 14-20 dB under the VO while a line plays
  const F = TL.film;
  db -= 2 * ramp(t, TL.segments[4][0], TL.segments[5][0]); // closer, quieter in the last questions
  db -= 3 * bump(t, F.l6pause[0], F.l6pause[0] + 0.08, F.l6pause[1], F.l6pause[1] + 0.15); // eases on the pause in line 6
  db = lerp(db, -60, ramp(t, F.card - 0.8, F.card)); // near-silence at the cut to black
  return t >= F.card ? -120 : db;
};
const stepsDb = (t: number) => {
  const v = voActive(t);
  return t >= TL.film.card ? -120 : lerp(-11, -16, v) - 2 * ramp(t, TL.segments[5][0], TL.film.card - 0.5);
};

const AudioMix: React.FC = () => (
  <>
    <Audio src={staticFile(TL.stems.street)} volume={(f) => dbToGain(streetDb(f / FPS))} />
    <Audio src={staticFile(TL.stems.footsteps)} volume={(f) => dbToGain(stepsDb(f / FPS))} />
    {TL.sfx.map((s) => (
      <Sequence key={s.id} from={Math.round(s.start * FPS)} durationInFrames={Math.round(((s as {dur?: number}).dur ?? 2) * FPS)} layout="none">
        <Audio src={staticFile(s.file)} volume={dbToGain(s.gain_db)} />
      </Sequence>
    ))}
    {TL.vo.map((v) => (
      <Sequence key={v.id} from={Math.round(v.start * FPS)} durationInFrames={Math.ceil(v.duration * FPS) + 2} layout="none">
        <Audio src={staticFile(v.file)} volume={1} />
      </Sequence>
    ))}
  </>
);

export const Teaser: React.FC = () => {
  const frame = useCurrentFrame();
  const tc = frame / FPS; // time in the 30 s cut
  const t = toDesign(tc); // shot-design time
  const endCard = t >= SHOTS.s09[0];
  const head = headOnScreen(t);
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <AbsoluteFill style={{transform: `scale(${cutPunch(tc)})`}}>
        <Scene t={t} tc={tc} />
      </AbsoluteFill>
      {!endCard && <FX tc={tc} />}
      {!endCard && head && <ThoughtBubble t={tc} headX={head.x} headTop={head.top} headR={head.r} />}
      {!endCard && <Film frame={frame} />}
      {!endCard && <Captions t={tc} />}
      <AudioMix />
    </AbsoluteFill>
  );
};
