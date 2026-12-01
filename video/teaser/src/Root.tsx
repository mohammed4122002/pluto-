import React from 'react';
import {Composition} from 'remotion';
import './fonts';
import {Teaser} from './Teaser';
import {FPS, TOTAL_FRAMES} from './lib/time';

export const RemotionRoot: React.FC = () => (
  <Composition id="PlutoTeaser" component={Teaser} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1080} height={1920} />
);
