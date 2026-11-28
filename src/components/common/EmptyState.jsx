import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import Button from './Button';
import { SparklesIcon } from '@heroicons/react/24/outline';
import CenvyMascot from '../motion/CenvyMascot';
import { SPRING_EXPRESSIVE } from '../motion/motionTokens';

/**
 * Tactical Empty State Component
 * Adheres to Cenvora's semantic color system with Cenvy mascot warmth.
 * Eliminates dead ends by providing clear context and actionable next steps.
 */
export default function EmptyState({
  icon = SparklesIcon,
  title = 'No records found',
  description = 'Get started by creating your first record to begin tracking your data.',
  action = null,
  secondaryAction = null,
  useMascot = true,
  className = '',
}) {
  const prefersReduced = useReducedMotion();

  return (
    <Motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_EXPRESSIVE}
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] backdrop-blur-sm my-4 text-[var(--text-primary)] ${className}`}
    >
      {useMascot ? (
        <div className="mb-4">
          <CenvyMascot state="empty" size="md" />
        </div>
      ) : (
        <div className="relative mb-5">
          <div className="absolute -inset-4 rounded-full bg-[var(--accent-primary)]/10 blur-xl pointer-events-none" />
          <div className="w-16 h-16 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent-primary)] shadow-md relative z-10">
            {React.createElement(icon, { className: 'w-8 h-8' })}
          </div>
        </div>
      )}

      {/* Typography */}
      <h3 className="text-base sm:text-lg font-bold text-[var(--text-primary)] mb-1.5 tracking-tight">
        {title}
      </h3>
      <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-md leading-relaxed mb-6">
        {description}
      </p>

      {/* Actions */}
      {(action || secondaryAction) && (
        <div className="flex items-center gap-3 flex-wrap justify-center">
          {secondaryAction && (
            <Button
              variant="secondary"
              size="sm"
              onClick={secondaryAction.onClick}
            >
              {secondaryAction.label}
            </Button>
          )}
          {action && (
            <Button
              variant="primary"
              size="sm"
              icon={action.icon}
              onClick={action.onClick}
            >
              {action.label}
            </Button>
          )}
        </div>
      )}
    </Motion.div>
  );
}
