import React from 'react';
import {AbsoluteFill} from 'remotion';
import {bump, clamp, ramp} from './lib/time';
import timeline from './timeline.json';

const F = timeline.film;

const rnd = (i: number) => {
  const x = Math.sin(i * 91.7 + 17.3) * 43758.5453;
  return x - Math.floor(x);
};

export const CUTS: number[] = F.cuts;

/** short push-in that settles after each cut (film time) */
export const cutPunch = (tc: number) => {
  let p = 0;
  for (const c of CUTS) if (tc >= c && tc < c + 0.35) p = 1 - ramp(tc, c, c + 0.35);
  return 1 + 0.035 * p;
};

const HEART = [F.heart, F.heart + 0.82, F.heart + 1.64];

/** dust in the street light, tension vignette (line 6), warm hope light («قريبًا…») */
export const FX: React.FC<{tc: number}> = ({tc}) => {
  const tension = ramp(tc, F.tension[0], F.tension[0] + 0.8) * (1 - ramp(tc, F.tension[1] + 0.1, F.tension[1] + 0.6));
  let beat = 0;
  for (const h of HEART) beat = Math.max(beat, bump(tc, h, h + 0.04, h + 0.08, h + 0.3), 0.7 * bump(tc, h + 0.22, h + 0.26, h + 0.3, h + 0.5));
  const hope = ramp(tc, F.hope, F.hope + 1.0) * (1 - ramp(tc, F.card - 0.3, F.card));
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {/* dust motes */}
      <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {Array.from({length: 46}).map((_, i) => {
          const sp = 14 + rnd(i) * 30;
          const x = (rnd(i + 1) * 1200 + tc * sp * (rnd(i + 2) > 0.5 ? 1 : -1) + Math.sin(tc * 0.7 + i) * 20) % 1200 - 60;
          const y = (rnd(i + 3) * 2100 - tc * (8 + rnd(i + 4) * 22)) % 2100;
          const r = 1.5 + rnd(i + 5) * 4;
          const tw = 0.35 + 0.65 * Math.abs(Math.sin(tc * (0.8 + rnd(i + 6)) + i));
          return <circle key={i} cx={(x + 1200) % 1200} cy={(y + 2100) % 2100} r={r} fill="#ffe2b8" opacity={0.18 * tw} />;
        })}
      </svg>
      {/* tension: tighter, cooler vignette that throbs with the heartbeat */}
      <AbsoluteFill
        style={{
          opacity: clamp(tension * (0.75 + 0.35 * beat)),
          background: 'radial-gradient(ellipse 62% 48% at 50% 40%, rgba(0,0,0,0) 45%, rgba(8,10,22,0.85) 100%)',
        }}
      />
      <AbsoluteFill style={{opacity: tension * 0.25, background: '#1b2340', mixBlendMode: 'color'}} />
      {/* hope: warm light blooms in from the left */}
      <AbsoluteFill
        style={{
          opacity: hope,
          background: 'radial-gradient(ellipse 70% 55% at 10% 30%, rgba(255,206,130,0.38) 0%, rgba(255,206,130,0) 70%)',
          mixBlendMode: 'screen',
        }}
      />
    </AbsoluteFill>
  );
};
