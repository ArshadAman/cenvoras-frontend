import React from 'react';
import { Lottie } from 'lottie-react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { SPRING_SNAPPY } from './motionTokens';
import thinkingAnim from '../../assets/lottie/thinking.json';
import emptyAnim from '../../assets/lottie/empty.json';
import celebratingAnim from '../../assets/lottie/celebrating.json';
import idleAnim from '../../assets/lottie/idle.json';
import alertAnim from '../../assets/lottie/alert.json';

const SIZE_MAP = {
  sm: 56,
  md: 84,
  lg: 112,
};

const ANIMATION_MAP = {
  idle: idleAnim,
  thinking: thinkingAnim,
  celebrating: celebratingAnim,
  empty: emptyAnim,
  alert: alertAnim,
};

/**
 * CenvyMascot — Lottie-powered motion graphic companion for Cenvora.
 * Uses lightweight 60fps Lottie JSON assets with prefers-reduced-motion support.
 */
export default function CenvyMascot({
  state = 'idle',
  size = 'md',
  message = null,
  className = '',
}) {
  const prefersReduced = useReducedMotion();
  const px = typeof size === 'number' ? size : SIZE_MAP[size] || SIZE_MAP.md;
  const animationData = ANIMATION_MAP[state] || ANIMATION_MAP.idle;

  return (
    <div className={`inline-flex flex-col items-center gap-2 select-none ${className}`}>
      <div
        className="relative flex items-center justify-center"
        style={{ width: px, height: px }}
        aria-hidden="true"
      >
        <Lottie
          animationData={animationData}
          loop={state !== 'celebrating'}
          autoplay={!prefersReduced}
          style={{ width: px, height: px }}
        />
      </div>

      {message && (
        <Motion.div
          key={message}
          initial={prefersReduced ? false : { opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={SPRING_SNAPPY}
          className="px-3 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] text-center shadow-sm"
        >
          {message}
        </Motion.div>
      )}
    </div>
  );
}
