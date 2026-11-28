import React, { useEffect, useState } from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { ArrowPathIcon } from '@heroicons/react/24/outline';
import CenvyMascot from '../motion/CenvyMascot';
import { useLoadingPolicy } from '../../hooks/useLoadingPolicy';
import { EASE_SMOOTH } from '../motion/motionTokens';

const DEFAULT_MESSAGES = [
  'Fetching your records…',
  'Organizing numbers & ledgers…',
  'Almost ready…',
];

/**
 * Compact inline Lottie companion bar shown alongside skeletons during fetches.
 * Automatically shifts from 'thinking' (0-3s) to 'waiting' (3s+) and offers
 * an optional non-blocking Retry CTA after 8s so users never feel stuck.
 */
export default function LoadingCompanion({
  messages = DEFAULT_MESSAGES,
  onRetry = null,
  className = '',
}) {
  const { shouldShowProgress, elapsedMs } = useLoadingPolicy(true, { noLoadingMs: 0 });
  const prefersReduced = useReducedMotion();
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (!messages || messages.length <= 1) return;
    const id = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % messages.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [messages]);

  const isLongWait = shouldShowProgress;
  const isVeryLongWait = elapsedMs >= 8000;
  const activeMessage = isVeryLongWait
    ? 'Taking longer than usual — still working on it…'
    : isLongWait
      ? 'Still crunching numbers — thank you for your patience…'
      : messages[msgIndex];

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 ${className}`}
      role="status"
      aria-live="polite"
    >
      <CenvyMascot
        state={isLongWait ? 'waiting' : 'thinking'}
        size="xs"
        inline
        message={activeMessage}
      />

      <div className="flex items-center gap-3 ml-auto">
        {isLongWait && (
          <div className="w-24 h-1.5 rounded-full bg-[var(--border-subtle)] overflow-hidden hidden sm:block">
            <Motion.div
              initial={{ x: '-60%' }}
              animate={prefersReduced ? { x: '0%' } : { x: ['-60%', '100%'] }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
              }
              className="h-full w-2/3 bg-[var(--accent-primary)] rounded-full"
            />
          </div>
        )}

        {isVeryLongWait && onRetry && (
          <Motion.button
            type="button"
            onClick={onRetry}
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: EASE_SMOOTH }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/10 transition-colors cursor-pointer"
          >
            <ArrowPathIcon className="w-3.5 h-3.5" />
            Retry
          </Motion.button>
        )}
      </div>
    </div>
  );
}
