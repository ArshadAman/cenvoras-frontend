import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import {
  CheckCircleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
  PhoneIcon,
  SparklesIcon,
  XCircleIcon,
  ArrowUpRightIcon,
  MinusCircleIcon,
} from '@heroicons/react/24/outline';
import { LEAD_OPS_DURATION, LEAD_OPS_EASE } from '../../utils/motion';

export function EyebrowTag({ children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] uppercase tracking-[0.2em] font-semibold bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] border border-[var(--accent-primary)]/20 ${className}`}
    >
      {children}
    </span>
  );
}

export function DoubleBezelCard({ children, className = '', innerClassName = '' }) {
  return (
    <div
      className={`p-1.5 rounded-3xl bg-[var(--bg-elevated)]/40 dark:bg-white/[0.03] ring-1 ring-[var(--border-subtle)] ${className}`}
    >
      <div
        className={`rounded-[calc(1.5rem-0.375rem)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)] p-5 sm:p-6 h-full ${innerClassName}`}
      >
        {children}
      </div>
    </div>
  );
}

export function PillCtaButton({
  children,
  icon = ArrowUpRightIcon,
  onClick,
  disabled = false,
  type = 'button',
  variant = 'primary',
  className = '',
  ariaLabel,
}) {
  const baseStyles =
    variant === 'primary'
      ? 'bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] shadow-sm'
      : 'bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] border border-[var(--border-default)]';

  const iconWrapStyles =
    variant === 'primary'
      ? 'bg-white/20 text-[var(--action-primary-text)]'
      : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)]';

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={`group inline-flex items-center justify-center gap-2.5 pl-4 pr-2 py-1.5 min-h-[44px] rounded-full text-sm font-semibold transition-[transform,opacity,background-color] duration-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${baseStyles} ${className}`}
    >
      <span>{children}</span>
      <span className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${iconWrapStyles}`}>
        {React.createElement(icon, { className: 'w-4 h-4' })}
      </span>
    </button>
  );
}

export function ProgressRing({
  value = 0,
  target = 100,
  size = 104,
  strokeWidth = 9,
  label,
  sublabel,
  tone = 'accent',
}) {
  const prefersReduced = useReducedMotion();
  const safeTarget = Math.max(Number(target) || 1, 1);
  const safeValue = Math.max(Number(value) || 0, 0);
  const pct = Math.min(Math.round((safeValue / safeTarget) * 100), 100);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const strokeColor =
    tone === 'success'
      ? 'var(--status-success)'
      : tone === 'warning'
        ? 'var(--status-warning)'
        : 'var(--accent-primary)';

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth={strokeWidth}
          />
          <Motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={prefersReduced ? { strokeDashoffset: dashOffset } : { strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: LEAD_OPS_DURATION.celebration, ease: LEAD_OPS_EASE.enter }
            }
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)] tabular-nums leading-none">
            {pct}%
          </span>
        </div>
      </div>
      <div className="min-w-0">
        {label && (
          <p className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">
            {label}
          </p>
        )}
        <p className="text-xl font-bold font-['Outfit'] text-[var(--text-primary)] tabular-nums mt-0.5">
          {safeValue}{' '}
          <span className="text-sm font-normal text-[var(--text-muted)]">/ {safeTarget}</span>
        </p>
        {sublabel && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{sublabel}</p>}
      </div>
    </div>
  );
}

const LEAD_STATUS_META = {
  new: {
    label: 'New',
    icon: SparklesIcon,
    cls: 'bg-zinc-500/15 text-[var(--text-secondary)] border-[var(--border-default)]',
  },
  cold_call_assigned: {
    label: 'Assigned',
    icon: PhoneIcon,
    cls: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  },
  called: {
    label: 'Called',
    icon: PhoneIcon,
    cls: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
  },
  pending_approval: {
    label: 'Pending Approval',
    icon: ClockIcon,
    cls: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] border-[var(--status-warning-border)]',
  },
  approved: {
    label: 'Approved',
    icon: CheckCircleIcon,
    cls: 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]',
  },
  in_stages: {
    label: 'In Stages',
    icon: SparklesIcon,
    cls: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  },
  completed: {
    label: 'Completed',
    icon: CheckCircleIcon,
    cls: 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]',
  },
  rejected: {
    label: 'Rejected',
    icon: XCircleIcon,
    cls: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]',
  },
  dropped: {
    label: 'Dropped',
    icon: MinusCircleIcon,
    cls: 'bg-zinc-500/15 text-[var(--text-muted)] border-[var(--border-subtle)]',
  },
};

export function LeadStatusBadge({ status }) {
  const meta = LEAD_STATUS_META[status] || LEAD_STATUS_META.new;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap ${meta.cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

const CALL_OUTCOME_META = {
  interested: {
    label: 'Interested',
    icon: CheckCircleIcon,
    cls: 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]',
  },
  callback: {
    label: 'Callback',
    icon: ClockIcon,
    cls: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] border-[var(--status-warning-border)]',
  },
  no_answer: {
    label: 'No Answer',
    icon: PhoneIcon,
    cls: 'bg-zinc-500/15 text-[var(--text-secondary)] border-[var(--border-default)]',
  },
  not_interested: {
    label: 'Not Interested',
    icon: MinusCircleIcon,
    cls: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]',
  },
  wrong_number: {
    label: 'Wrong Number',
    icon: ExclamationTriangleIcon,
    cls: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]',
  },
};

export function CallOutcomeBadge({ outcome }) {
  if (!outcome) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs text-[var(--text-muted)] border border-[var(--border-subtle)]">
        <span>Not called</span>
      </span>
    );
  }
  const meta = CALL_OUTCOME_META[outcome] || CALL_OUTCOME_META.no_answer;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap ${meta.cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}

export function ManagerLockBadge({ locked }) {
  if (!locked) return null;
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] border border-[var(--status-warning-border)]"
      title="Locked by Group Manager — Coordinators cannot edit"
    >
      <LockClosedIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>Locked by Manager</span>
    </span>
  );
}

/** GPU-only scaleX progress bar */
export function ScaleProgressBar({ value = 0, target = 100, tone = 'accent' }) {
  const safeTarget = Math.max(Number(target) || 1, 1);
  const ratio = Math.min(Math.max(Number(value) || 0, 0) / safeTarget, 1);
  const barColor =
    tone === 'success'
      ? 'bg-[var(--status-success)]'
      : tone === 'warning'
        ? 'bg-[var(--status-warning)]'
        : 'bg-gradient-to-r from-cyan-400 to-violet-500';

  return (
    <div className="w-full h-2 rounded-full bg-[var(--border-subtle)] overflow-hidden">
      <div
        className={`h-full w-full origin-left transition-transform duration-300 ease-out rounded-full ${barColor}`}
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
  );
}
