import React from 'react';
import {AbsoluteFill} from 'remotion';
import {ramp} from './lib/time';

/** 56.00–60.00: black card, one line, RTL sentence with the product name isolated LTR. */
export const EndCard: React.FC<{t: number}> = ({t}) => {
  const o = ramp(t, 56.05, 56.4);
  return (
    <AbsoluteFill style={{background: '#000', alignItems: 'center', justifyContent: 'center'}}>
      <div
        dir="rtl"
        lang="ar"
        style={{
          fontFamily: "'CairoAR', 'CairoLatin', sans-serif",
          fontWeight: 600,
          fontSize: 66,
          lineHeight: 1.2,
          color: '#F2EFE8',
          whiteSpace: 'nowrap',
          opacity: o,
          transform: `translateY(${(1 - o) * 8}px)`,
          letterSpacing: 0,
          unicodeBidi: 'isolate',
        }}
      >
        انتظرونا في{' '}
        <bdi dir="ltr" style={{fontFamily: "'CairoLatin', sans-serif", letterSpacing: 1}}>
          PLUTO ERP System
        </bdi>
      </div>
    </AbsoluteFill>
  );
};
