import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { ArrowPathIcon } from '@heroicons/react/24/outline';
import CenvyMascot from '../motion/CenvyMascot';
import { SPRING_EXPRESSIVE } from '../motion/motionTokens';

/**
 * Expressive Error State featuring Lottie alert companion & clear recovery CTA.
 */
export default function ErrorState({
  title = 'Something went wrong',
  description = 'We could not load this data right now. Please try again.',
  onRetry = null,
  retryLabel = 'Try Again',
  className = '',
}) {
  const prefersReduced = useReducedMotion();

  return (
    <Motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_EXPRESSIVE}
      className={`flex flex-col items-center justify-center p-8 sm:p-10 text-center rounded-2xl border border-[var(--status-danger-border)] bg-[var(--bg-surface)] my-4 ${className}`}
      role="alert"
    >
      <div className="mb-3">
        <CenvyMascot state="alert" size="md" />
      </div>
      <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] mb-1.5">
        {title}
      </h3>
      <p className="text-sm text-[var(--text-secondary)] max-w-md mb-5 leading-relaxed">
        {description}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn-secondary !text-xs !py-2 !px-4 inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowPathIcon className="w-4 h-4" />
          {retryLabel}
        </button>
      )}
    </Motion.div>
  );
}
