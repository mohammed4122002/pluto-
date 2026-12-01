import React from 'react';
import {AbsoluteFill} from 'remotion';
import {clamp, ramp, TL} from './lib/time';

const BLUE = '#2b8cff';

/**
 * Black card (design time 56.0–59.5 = film 26.50–30.00).
 * «انتظرونا في…» rises in as it is spoken, then «PLUTO ERP System» lands on the
 * spoken «PLUTO ERP SYSTEM» with a brand-blue glow, light sweep and the logo's side rules.
 */
export const EndCard: React.FC<{t: number}> = ({t: td}) => {
  // work in film time; the words land when they are spoken
  const t = td - TL.segments[TL.segments.length - 1][2];
  const L8 = TL.film.l8;
  const L9 = TL.film.l9;
  const a = ramp(t, L8, L8 + 0.37);
  const ar2 = ramp(t, L8 + 0.32, L8 + 0.67);
  const e = clamp((t - L9) / 0.45);
  const eOut = 1 - Math.pow(1 - e, 3);
  const sweep = ramp(t, L9 + 0.2, L9 + 1.05);
  const rules = ramp(t, L9 + 0.25, L9 + 0.85);
  const flash = Math.max(0, 1 - Math.abs(t - L9 - 0.04) / 0.25) * 0.18;
  const pulse = 0.85 + 0.15 * Math.sin((t - L9) * 3);
  return (
    <AbsoluteFill style={{background: '#000', alignItems: 'center', justifyContent: 'center'}}>
      {/* faint blue halo after the name lands */}
      <div
        style={{
          position: 'absolute',
          width: 1100,
          height: 700,
          left: -10,
          top: 640,
          background: `radial-gradient(ellipse at center, rgba(43,140,255,${0.22 * eOut * pulse}) 0%, rgba(43,140,255,0) 60%)`,
        }}
      />
      <AbsoluteFill style={{background: '#fff', opacity: flash}} />
      <div style={{position: 'absolute', top: 820, left: 0, right: 0, textAlign: 'center'}}>
        <div
          dir="rtl"
          lang="ar"
          style={{
            fontFamily: "'CairoAR', sans-serif",
            fontWeight: 800,
            fontSize: 78,
            color: '#F2EFE8',
            display: 'inline-block',
          }}
        >
          <span style={{display: 'inline-block', opacity: a, transform: `translateY(${(1 - a) * 30}px)`, filter: `blur(${(1 - a) * 8}px)`, margin: '0 10px'}}>انتظرونا</span>
          <span style={{display: 'inline-block', opacity: ar2, transform: `translateY(${(1 - ar2) * 30}px)`, filter: `blur(${(1 - ar2) * 8}px)`, margin: '0 10px'}}>في</span>
        </div>
      </div>
      <div style={{position: 'absolute', top: 960, left: 0, right: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22}}>
        <div style={{height: 5, width: 70 * rules, background: BLUE, borderRadius: 3, opacity: rules}} />
        <div
          dir="ltr"
          style={{
            position: 'relative',
            fontFamily: "'CairoLatin', sans-serif",
            fontWeight: 800,
            fontSize: 76,
            letterSpacing: 2,
            color: '#ffffff',
            whiteSpace: 'nowrap',
            opacity: eOut,
            transform: `scale(${1.25 - 0.25 * eOut})`,
            filter: `blur(${(1 - eOut) * 10}px)`,
            textShadow: `0 0 ${30 * eOut}px rgba(43,140,255,0.85), 0 0 ${80 * eOut}px rgba(43,140,255,0.45)`,
            padding: '0 6px',
          }}
        >
          PLUTO <span style={{color: BLUE}}>ERP</span> System
          {/* light sweep across the letters */}
          <span
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              width: 120,
              left: `${-15 + sweep * 105}%`,
              background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.55) 50%, rgba(255,255,255,0) 100%)',
              transform: 'skewX(-18deg)',
              opacity: sweep > 0 && sweep < 1 ? 1 : 0,
              mixBlendMode: 'overlay',
            }}
          />
        </div>
        <div style={{height: 5, width: 70 * rules, background: BLUE, borderRadius: 3, opacity: rules}} />
      </div>
    </AbsoluteFill>
  );
};
