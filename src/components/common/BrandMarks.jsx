import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';

/**
 * CenvoraMonogram — Crisp geometric CV monogram emblem for page/company headers.
 * Replaces the generic blue dot with an architectural brand mark that subtly animates while syncing.
 */
export function CenvoraMonogram({ isActive = false, size = 42, className = '' }) {
  const prefersReduced = useReducedMotion();

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm shrink-0 overflow-hidden ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Subtle ambient corner sheen */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, var(--accent-primary), transparent 68%)',
        }}
      />

      {/* Geometric interlocking C + V ledger mark */}
      <svg
        viewBox="0 0 36 36"
        fill="none"
        className="relative z-10 w-[68%] h-[68%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer architectural C arc */}
        <path
          d="M23.5 10.2A9.5 9.5 0 1 0 23.5 25.8"
          stroke="var(--accent-primary)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Inner precision V / ledger check */}
        <path
          d="M13.5 15.2L18.2 21.8L27.5 11.2"
          stroke="var(--text-primary)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Subtle orbital activity ring when refreshing/syncing */}
      {isActive && !prefersReduced && (
        <Motion.span
          className="pointer-events-none absolute inset-0 rounded-xl border-2 border-[var(--accent-primary)]/50"
          initial={{ opacity: 0.4, scale: 0.96 }}
          animate={{ opacity: [0.35, 0.85, 0.35], scale: [0.97, 1, 0.97] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
    </div>
  );
}

/**
 * WorkspaceLiveIcon — Sleek telemetry waveform emblem for the Workspace Live status card.
 * Uses animated equalizer bars instead of a plain dot.
 */
export function WorkspaceLiveIcon({ isSyncing = false, size = 34, className = '' }) {
  const prefersReduced = useReducedMotion();

  const bars = [
    { x: 7, minH: 6, maxH: 13, delay: 0 },
    { x: 13, minH: 11, maxH: 16, delay: 0.15 },
    { x: 19, minH: 8, maxH: 14, delay: 0.3 },
  ];

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-lg border border-[var(--accent-primary)]/25 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 28 24"
        fill="none"
        className="w-[64%] h-[64%]"
        xmlns="http://www.w3.org/2000/svg"
      >
        {bars.map((bar, idx) => {
          const restH = bar.minH;
          const restY = (24 - restH) / 2;
          const activeH = bar.maxH;
          const activeY = (24 - activeH) / 2;

          if (prefersReduced) {
            return (
              <rect
                key={idx}
                x={bar.x}
                y={restY}
                width="3"
                height={restH}
                rx="1.5"
                fill="currentColor"
              />
            );
          }

          return (
            <Motion.rect
              key={idx}
              x={bar.x}
              width="3"
              rx="1.5"
              fill="currentColor"
              initial={{ height: restH, y: restY }}
              animate={
                isSyncing
                  ? {
                      height: [restH, activeH, restH],
                      y: [restY, activeY, restY],
                    }
                  : {
                      height: [restH, restH + 2.5, restH],
                      y: [restY, restY - 1.25, restY],
                    }
              }
              transition={{
                duration: isSyncing ? 0.75 : 2.2,
                repeat: Infinity,
                delay: bar.delay,
                ease: 'easeInOut',
              }}
            />
          );
        })}
      </svg>
    </div>
  );
}
