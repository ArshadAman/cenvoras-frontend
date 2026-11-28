import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { XMarkIcon } from '@heroicons/react/24/outline';
import CenvyMascot from './CenvyMascot';
import { SPRING_EXPRESSIVE } from './motionTokens';
import { MILESTONE_EVENT } from './milestoneBus';

export default function MilestoneCelebrationListener() {
  const [active, setActive] = useState(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const handler = (e) => {
      if (!e?.detail) return;
      setActive(e.detail);
    };
    window.addEventListener(MILESTONE_EVENT, handler);
    return () => window.removeEventListener(MILESTONE_EVENT, handler);
  }, []);

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setActive(null), 5200);
    return () => window.clearTimeout(timer);
  }, [active]);

  return (
    <AnimatePresence>
      {active && (
        <Motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 24, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={SPRING_EXPRESSIVE}
          className="fixed bottom-5 right-5 z-[9998] max-w-sm w-[calc(100vw-2.5rem)] rounded-2xl border border-[var(--status-success-border)] bg-[var(--bg-elevated)] p-4 shadow-2xl flex items-center gap-3.5"
          role="status"
          aria-live="polite"
        >
          <CenvyMascot state="celebrating" size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[var(--text-primary)] truncate">
              {active.title}
            </p>
            {active.subtitle && (
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug">
                {active.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setActive(null)}
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
            aria-label="Dismiss celebration"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
