import React from 'react';
import {AbsoluteFill} from 'remotion';
import {clamp, ramp} from './lib/time';

/**
 * Kinetic captions for the inner voice (film time, 30 s cut).
 * Each chunk is a spoken phrase between the recording's own pauses; words rise in one by one
 * across the phrase, key words are set in amber.
 */
import timeline from './timeline.json';

type Chunk = {start: number; end: number; text: string};
const CARD = timeline.film.card;

// phrase boundaries in film time (built by scripts/build_audio.py from the recording's pauses)
export const CHUNKS: Chunk[] = timeline.film.chunks.map(([start, end, text]) => ({start: Number(start), end: Number(end), text: String(text)}));

const KEY = ['كام', 'كام؟', 'مصاريف', 'الموظفين…', 'مبيعات', 'المخزون؟', 'والمخزون؟', 'عجز', 'الفرق', 'والفرق', 'كسبان', 'بخسر', 'أدير', 'ورايا', 'إجابة.'];

const Word: React.FC<{w: string; appear: number; t: number; hope: boolean}> = ({w, appear, t, hope}) => {
  const u = clamp((t - appear) / 0.22);
  const e = 1 - Math.pow(1 - u, 3);
  const key = KEY.includes(w);
  const color = key ? (hope ? '#7cc4ff' : '#ffc35a') : '#ffffff';
  return (
    <span
      style={{
        display: 'inline-block',
        opacity: e,
        transform: `translateY(${(1 - e) * 26}px) scale(${0.92 + 0.08 * e})`,
        filter: `blur(${(1 - e) * 6}px)`,
        color,
        margin: '0 9px',
        position: 'relative',
      }}
    >
      {w}
      {key && (
        <span
          style={{
            position: 'absolute',
            left: 4,
            right: 4,
            bottom: 2,
            height: 6,
            borderRadius: 3,
            background: color,
            opacity: 0.85,
            transformOrigin: 'right center',
            transform: `scaleX(${ramp(t, appear + 0.12, appear + 0.4)})`,
          }}
        />
      )}
    </span>
  );
};

export const Captions: React.FC<{t: number}> = ({t}) => {
  const idx = CHUNKS.findIndex((c, i) => {
    const next = CHUNKS[i + 1];
    const until = next ? Math.min(next.start - 0.05, c.end + 0.6) : Math.min(c.end + 0.4, CARD);
    return t >= c.start - 0.05 && t < until;
  });
  const bandOn = ramp(t, 0, 0.3) * (1 - ramp(t, CARD - 0.3, CARD));
  if (idx < 0) return <AbsoluteFill style={{pointerEvents: 'none'}}><Band o={bandOn} /></AbsoluteFill>;
  const c = CHUNKS[idx];
  const next = CHUNKS[idx + 1];
  const until = next ? Math.min(next.start - 0.05, c.end + 0.6) : Math.min(c.end + 0.4, CARD);
  const out = ramp(t, until - 0.14, until);
  const words = c.text.split(' ');
  const span = Math.max(0.25, (c.end - c.start) * 0.82);
  const hope = c.start >= timeline.film.hope - 0.05;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <Band o={bandOn} />
      <div
        style={{
          position: 'absolute',
          left: 70,
          right: 70,
          top: 1470,
          display: 'flex',
          justifyContent: 'center',
          opacity: 1 - out,
          transform: `translateY(${-out * 18}px)`,
        }}
      >
        <div
          dir="rtl"
          lang="ar"
          style={{
            fontFamily: "'CairoAR', 'CairoLatin', sans-serif",
            fontWeight: 800,
            fontSize: words.length > 6 ? 62 : 72,
            lineHeight: 1.45,
            textAlign: 'center',
            textShadow: '0 4px 18px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.9)',
          }}
        >
          {words.map((w, i) => (
            <Word key={i} w={w} appear={c.start + (span * i) / words.length} t={t} hope={hope} />
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Band: React.FC<{o: number}> = ({o}) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      top: 1250,
      bottom: 0,
      opacity: o,
      background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.55) 40%, rgba(0,0,0,0.75) 100%)',
    }}
  />
);
