import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { SPRING_SNAPPY, EASE_SMOOTH } from './motionTokens';

/**
 * Cross-fades cleanly between a skeleton/loading state and loaded content
 * without causing layout jumps.
 */
export function FadeCross({
  isLoading,
  skeleton,
  children,
  className = '',
  modeKey,
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{isLoading ? skeleton : children}</div>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {isLoading ? (
        <Motion.div
          key={`loading-${modeKey || 'default'}`}
          initial={{ opacity: 0.6 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14, ease: EASE_SMOOTH }}
          className={className}
        >
          {skeleton}
        </Motion.div>
      ) : (
        <Motion.div
          key={`ready-${modeKey || 'default'}`}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: EASE_SMOOTH }}
          className={className}
        >
          {children}
        </Motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Staggered list container capped at 25ms per item so large lists never feel sluggish.
 */
export function StaggerList({ children, className = '' }) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <Motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.025,
            delayChildren: 0.02,
          },
        },
      }}
      className={className}
    >
      {children}
    </Motion.div>
  );
}

export function StaggerItem({ children, className = '' }) {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <Motion.div
      variants={{
        hidden: { opacity: 0, y: 6 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.18, ease: EASE_SMOOTH },
        },
      }}
      className={className}
    >
      {children}
    </Motion.div>
  );
}

/**
 * Tactile card wrapper with subtle press feedback and zero hover layout shift.
 */
export function TactileCard({ children, onClick, className = '' }) {
  const prefersReduced = useReducedMotion();
  return (
    <Motion.div
      onClick={onClick}
      whileTap={onClick && !prefersReduced ? { scale: 0.985 } : undefined}
      transition={SPRING_SNAPPY}
      className={className}
    >
      {children}
    </Motion.div>
  );
}

/**
 * Smoothly counts up numeric KPIs using tabular-nums, respecting reduced motion.
 */
export function AnimatedNumber({
  value,
  duration = 550,
  formatter = (n) => Math.round(n).toLocaleString('en-IN'),
  className = '',
}) {
  const prefersReduced = useReducedMotion();
  const numericValue = Number(value) || 0;
  const [display, setDisplay] = useState(numericValue);
  const prevRef = useRef(numericValue);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(numericValue);
      prevRef.current = numericValue;
      return;
    }

    const start = prevRef.current;
    const diff = numericValue - start;
    if (Math.abs(diff) < 0.001) {
      setDisplay(numericValue);
      return;
    }

    let rafId;
    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(start + diff * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        prevRef.current = numericValue;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [numericValue, duration, prefersReduced]);

  return <span className={`tabular-nums ${className}`}>{formatter(display)}</span>;
}
