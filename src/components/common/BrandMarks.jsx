import React from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';

function getCompanyInitials(name) {
  const cleaned = String(name || '').trim();
  if (!cleaned) return 'C';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 1).toUpperCase();
  }
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

/**
 * CompanyMonogram — Dynamic initials emblem for any workspace/company header
 * (e.g. "RE" for Raj Enterprise, "KB" for Kamal Builders, "G" for Google).
 */
export function CompanyMonogram({ name = '', isActive = false, size = 42, className = '' }) {
  const prefersReduced = useReducedMotion();
  const initials = getCompanyInitials(name);
  const fontSize = initials.length === 1 ? Math.round(size * 0.44) : Math.round(size * 0.36);

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm shrink-0 overflow-hidden select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Subtle ambient corner sheen */}
      <div
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          background:
            'radial-gradient(circle at 20% 15%, var(--accent-primary), transparent 70%)',
        }}
      />

      <span
        className="relative z-10 font-bold tracking-tight text-[var(--text-primary)] leading-none"
        style={{ fontSize }}
      >
        {initials}
      </span>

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
 * LiveBeacon — Crisp emerald-green live status indicator.
 */
export function LiveBeacon({ isSyncing = false, className = '' }) {
  const prefersReduced = useReducedMotion();

  return (
    <span className={`relative inline-flex h-2.5 w-2.5 shrink-0 ${className}`} aria-hidden="true">
      {!prefersReduced && (
        <span
          className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
            isSyncing ? 'bg-amber-400' : 'bg-emerald-400'
          }`}
        />
      )}
      <span
        className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
          isSyncing ? 'bg-amber-500' : 'bg-emerald-500'
        }`}
      />
    </span>
  );
}
