import timeline from '../timeline.json';

export const FPS = 30;
export const TOTAL_FRAMES = timeline.durationInFrames; // 25.00 s
export const TL = timeline;

/** 30 s cut → shot-design timebase (played at real speed, offset per segment). */
export const toDesign = (t: number) => {
  for (const [a, b, off] of TL.segments) if (t >= a && t < b) return t + off;
  return t + TL.segments[TL.segments.length - 1][2];
};

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};
/** 0 → 1 between t0 and t1 (smoothstep) */
export const ramp = (t: number, t0: number, t1: number) => smooth((t - t0) / (t1 - t0));
/** bump: rises t0→t1, holds, falls t2→t3 */
export const bump = (t: number, t0: number, t1: number, t2: number, t3: number) =>
  ramp(t, t0, t1) * (1 - ramp(t, t2, t3));

/** Shot windows (seconds). Picture windows are fixed by the brief. */
export const SHOTS = {
  s01: [0, 5.2],
  s02: [5.2, 14.1],
  s03: [14.1, 23.2],
  s04: [23.2, 32.5],
  s05: [32.5, 40.0],
  s06: [40.0, 47.5],
  s07: [47.5, 55.0],
  s08: [55.0, 56.0],
  s09: [56.0, 60.0],
} as const;

export const KEYS_INSERT = [33.95, 34.75] as const; // < 1 s on the hand

/** Walk phase from the same step list the footsteps stem was built from. */
const steps: number[] = TL.steps;
export const walkPhase = (t: number): { phase: number; walking: number } => {
  if (t < steps[0]) return { phase: 0, walking: 0 };
  const last = steps[steps.length - 1];
  if (t >= last) {
    return { phase: steps.length - 1, walking: 1 - ramp(t, last, last + 0.5) };
  }
  let i = 0;
  while (i < steps.length - 1 && steps[i + 1] <= t) i++;
  const frac = (t - steps[i]) / (steps[i + 1] - steps[i]);
  return { phase: i + frac, walking: ramp(t, steps[0] - 0.25, steps[0] + 0.1) };
};

/** Man's world X (units = character units, ~1427 per metre). He walks towards -X (screen left). */
const SPEED = 1900;
const X_START = 450;
const DT = 1 / 120;
const X_TABLE: number[] = (() => {
  const out: number[] = [];
  let x = X_START;
  for (let i = 0; i <= 60 / DT + 1; i++) {
    const s = i * DT;
    out.push(x);
    if (s >= 4.3) {
      const accel = ramp(s, 4.3, 5.4);
      // slow-down after 48.5 s matches the widening step gaps of the footsteps stem
      const slow = 1 - 0.78 * ramp(s, 48.5, 53.0);
      const stop = 1 - ramp(s, 52.4, 53.0);
      x -= SPEED * accel * slow * stop * DT;
    }
  }
  return out;
})();
export const manX = (t: number) => {
  const f = clamp(t, 0, 60) / DT;
  const i = Math.floor(f);
  return lerp(X_TABLE[i], X_TABLE[i + 1] ?? X_TABLE[i], f - i);
};

/** VO line active (0..1 envelope, with short pre/post roll) */
export const voActive = (t: number) => {
  let v = 0;
  for (const l of TL.vo) {
    v = Math.max(v, bump(t, l.start - 0.35, l.start, l.start + l.duration, l.start + l.duration + 0.5));
  }
  return v;
};
