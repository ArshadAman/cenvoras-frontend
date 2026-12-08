import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CARD_ENTER, TAP_FEEDBACK } from '../../styles/crmMotionTokens';

export default function CrmEmptyState({
  icon: Icon,
  title,
  description,
  primaryLabel,
  onPrimaryAction,
  secondaryLabel,
  secondaryTo,
}) {
  return (
    <motion.div
      {...CARD_ENTER}
      className="p-8 sm:p-10 rounded-2xl border border-dashed border-[var(--border-default)] bg-[var(--bg-surface)] text-center space-y-4"
    >
      {Icon && (
        <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] flex items-center justify-center shadow-sm">
          <Icon className="w-6 h-6 text-[var(--accent-primary)]" />
        </div>
      )}
      <div className="space-y-1.5 max-w-md mx-auto">
        <h2 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)]">
          {title}
        </h2>
        {description && (
          <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {(primaryLabel || secondaryLabel) && (
        <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
          {primaryLabel && onPrimaryAction && (
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={onPrimaryAction}
              className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px] cursor-pointer"
            >
              {primaryLabel}
            </motion.button>
          )}
          {secondaryLabel && secondaryTo && (
            <Link
              to={secondaryTo}
              className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center"
            >
              {secondaryLabel}
            </Link>
          )}
        </div>
      )}
    </motion.div>
  );
}
