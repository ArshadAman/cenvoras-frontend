import { useEffect, useState } from 'react';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { useLoadingPolicy } from '../hooks/useLoadingPolicy';
import CenvyMascot from './motion/CenvyMascot';
import { EASE_SMOOTH, SPRING_SNAPPY } from './motion/motionTokens';

const DEFAULT_MESSAGES = [
  'Preparing your workspace…',
  'Syncing your latest ledgers…',
  'Checking GST & tax rules…',
  'Almost ready…',
];

export default function Loader({ messages = DEFAULT_MESSAGES }) {
  const { visible, shouldShowProgress } = useLoadingPolicy(true);
  const prefersReduced = useReducedMotion();
  const [msgIndex, setMsgIndex] = useState(0);

  useEffect(() => {
    if (!visible || messages.length <= 1) return;
    const id = window.setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % messages.length);
    }, 2200);
    return () => window.clearInterval(id);
  }, [visible, messages]);

  return (
    <AnimatePresence>
      {visible && (
        <Motion.div
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE_SMOOTH }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
          role="status"
          aria-live="polite"
        >
          <Motion.div
            initial={prefersReduced ? false : { scale: 0.94, opacity: 0, y: 8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={SPRING_SNAPPY}
            className="flex flex-col items-center gap-3 w-full max-w-xs px-6 py-6 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-2xl"
          >
            <CenvyMascot
              state={shouldShowProgress ? 'waiting' : 'thinking'}
              size="md"
              message={messages[msgIndex]}
            />
            {shouldShowProgress && (
              <div className="w-full mt-1">
                <div className="h-1.5 rounded-full bg-[var(--border-subtle)] overflow-hidden">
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
              </div>
            )}
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
