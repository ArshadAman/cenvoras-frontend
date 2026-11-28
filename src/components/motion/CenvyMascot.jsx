import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { SPRING_EXPRESSIVE, SPRING_SNAPPY } from './motionTokens';

const SIZE_MAP = {
  sm: 48,
  md: 72,
  lg: 96,
};

/**
 * Cenvy — Cenvora's lightweight, theme-aware animated SVG companion.
 * Zero paid assets, GPU-only transforms, adapts to Light/Dark CSS tokens.
 *
 * States:
 * - 'idle'        : Gentle breathing & periodic blink
 * - 'thinking'    : Subtle floating + orbiting ledger spark (loading)
 * - 'celebrating' : Joyful spring hop + emerald sparkle burst
 * - 'empty'       : Friendly wave & curious tilt
 * - 'alert'       : Empathetic lean + amber/ruby accent ring
 */
export default function CenvyMascot({
  state = 'idle',
  size = 'md',
  message = null,
  className = '',
}) {
  const prefersReduced = useReducedMotion();
  const px = typeof size === 'number' ? size : SIZE_MAP[size] || SIZE_MAP.md;

  const isThinking = state === 'thinking';
  const isCelebrating = state === 'celebrating';
  const isEmpty = state === 'empty';
  const isAlert = state === 'alert';

  const bodyAnimation = prefersReduced
    ? {}
    : isCelebrating
      ? {
          y: [0, -10, 0, -5, 0],
          scale: [1, 1.06, 0.97, 1.03, 1],
          transition: { duration: 1.1, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' },
        }
      : isThinking
        ? {
            y: [0, -5, 0],
            rotate: [-2, 2, -2],
            transition: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' },
          }
        : isEmpty
          ? {
              y: [0, -3, 0],
              rotate: [0, -3, 0],
              transition: { duration: 2.8, repeat: Infinity, ease: 'easeInOut' },
            }
          : isAlert
            ? {
                rotate: [-3, 3, -2, 0],
                transition: { duration: 0.6, ease: 'easeOut' },
              }
            : {
                y: [0, -2.5, 0],
                transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
              };

  const accentGlow = isCelebrating
    ? 'var(--status-success)'
    : isAlert
      ? 'var(--status-warning)'
      : 'var(--accent-primary)';

  return (
    <div className={`inline-flex flex-col items-center gap-2.5 select-none ${className}`}>
      <Motion.div
        initial={prefersReduced ? false : { scale: 0.88, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={SPRING_EXPRESSIVE}
        className="relative flex items-center justify-center"
        style={{ width: px, height: px }}
        aria-hidden="true"
      >
        {/* Ambient Token-Native Glow */}
        <Motion.div
          animate={
            prefersReduced
              ? {}
              : {
                  scale: isThinking || isCelebrating ? [1, 1.18, 1] : [1, 1.06, 1],
                  opacity: isThinking || isCelebrating ? [0.22, 0.38, 0.22] : [0.14, 0.22, 0.14],
                }
          }
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute inset-1 rounded-full blur-lg pointer-events-none"
          style={{ backgroundColor: accentGlow }}
        />

        {/* Mascot SVG Body */}
        <Motion.svg
          width={px}
          height={px}
          viewBox="0 0 96 96"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          animate={bodyAnimation}
          className="relative z-10 drop-shadow-md"
        >
          {/* Celebrating / Thinking Orbiting Sparks */}
          {(isCelebrating || isThinking) && !prefersReduced && (
            <Motion.g
              animate={{ rotate: 360 }}
              transition={{ duration: isCelebrating ? 2.4 : 3.2, repeat: Infinity, ease: 'linear' }}
              style={{ originX: '48px', originY: '48px' }}
            >
              <circle cx="48" cy="8" r="3" fill={isCelebrating ? 'var(--status-success)' : 'var(--accent-secondary)'} />
              <circle cx="86" cy="48" r="2.2" fill="var(--accent-primary)" opacity="0.8" />
            </Motion.g>
          )}

          {/* Outer Rounded Ledger-Owl Silhouette */}
          <rect
            x="16"
            y="18"
            width="64"
            height="62"
            rx="24"
            fill="var(--bg-elevated)"
            stroke={accentGlow}
            strokeWidth="2.5"
          />

          {/* Top Crest / Ear Tufts */}
          <path
            d="M28 22L22 12L35 19"
            fill="var(--bg-elevated)"
            stroke={accentGlow}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M68 22L74 12L61 19"
            fill="var(--bg-elevated)"
            stroke={accentGlow}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Inner Visor / Face Plate */}
          <rect
            x="24"
            y="29"
            width="48"
            height="30"
            rx="15"
            fill="var(--bg-surface)"
            stroke="var(--border-default)"
            strokeWidth="1.5"
          />

          {/* Eyes */}
          {isCelebrating ? (
            <>
              <path d="M33 44C34.5 40.5 39.5 40.5 41 44" stroke="var(--accent-primary)" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M55 44C56.5 40.5 61.5 40.5 63 44" stroke="var(--accent-primary)" strokeWidth="2.8" strokeLinecap="round" />
            </>
          ) : (
            <Motion.g
              animate={
                prefersReduced
                  ? {}
                  : {
                      scaleY: [1, 1, 0.12, 1, 1],
                    }
              }
              transition={{ duration: 4.2, repeat: Infinity, times: [0, 0.46, 0.49, 0.52, 1] }}
              style={{ originY: '43px' }}
            >
              <circle cx="37" cy="43" r="4.5" fill="var(--accent-primary)" />
              <circle cx="38.5" cy="41.5" r="1.4" fill="#FFFFFF" />
              <circle cx="59" cy="43" r="4.5" fill="var(--accent-primary)" />
              <circle cx="60.5" cy="41.5" r="1.4" fill="#FFFFFF" />
            </Motion.g>
          )}

          {/* Beak / Nose */}
          <path
            d="M45 48L48 52L51 48Z"
            fill={isAlert ? 'var(--status-warning)' : 'var(--accent-secondary)'}
            strokeLinejoin="round"
          />

          {/* Chest Ledger Badge */}
          <rect x="38" y="64" width="20" height="8" rx="4" fill="var(--bg-surface)" stroke="var(--border-subtle)" />
          <line x1="42" y1="68" x2="54" y2="68" stroke={accentGlow} strokeWidth="2" strokeLinecap="round" />

          {/* Friendly Waving Wing on Empty / Celebrating */}
          {(isEmpty || isCelebrating) && (
            <Motion.path
              d="M78 48C84 44 88 38 84 34"
              stroke={accentGlow}
              strokeWidth="3"
              strokeLinecap="round"
              animate={prefersReduced ? {} : { rotate: [0, 14, -6, 12, 0] }}
              transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.2 }}
              style={{ originX: '78px', originY: '48px' }}
            />
          )}
        </Motion.svg>
      </Motion.div>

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
