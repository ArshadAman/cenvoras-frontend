import React from 'react';
import { motion as Motion } from 'framer-motion';
import { ArchiveBoxArrowDownIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import { migrationMotion } from './migrationMotion';

const CREATED_LABELS = {
  products: 'Products',
  customers: 'Customers',
  vendors: 'Vendors',
  batches: 'Batches',
  stock_points: 'Stock Points',
  gl_entries: 'Opening GL Entries',
  historical_archives: 'Archived Vouchers',
};

const CommitResultBanner = ({ result, onOpenArchive, onStartAnother }) => {
  const created = result?.created || {};
  const entries = Object.entries(created).filter(([, count]) => typeof count === 'number');
  const warnings = result?.warnings || [];
  const hasArchive = (created.historical_archives || 0) > 0 || (result?.historical_vouchers_count || 0) > 0;

  return (
    <div className="space-y-6">
      <div
        className="rounded-2xl border p-6 sm:p-8 flex flex-col items-center text-center gap-4"
        style={{
          backgroundColor: 'var(--status-success-bg)',
          borderColor: 'var(--status-success-border)',
        }}
      >
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center"
          style={{
            backgroundColor: 'var(--status-success-fill)',
            color: 'var(--status-success-on-fill)',
          }}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="w-8 h-8"
            aria-hidden="true"
          >
            <Motion.path
              d="M5 13l4 4L19 7"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{
                duration: migrationMotion.duration.celebrate,
                ease: migrationMotion.easing.enter,
              }}
            />
          </svg>
        </div>

        <div className="space-y-1">
          <h2 className="text-lg font-semibold" style={{ color: 'var(--status-success-text)' }}>
            Migration committed successfully
          </h2>
          <p className="text-sm text-cenvora-text-secondary max-w-prose">
            All validated records were saved atomically. Opening balances are balanced against Account 3999 (Opening Balance Suspense).
          </p>
        </div>
      </div>

      {entries.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {entries.map(([key, count], idx) => (
            <Motion.div
              key={key}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: migrationMotion.duration.normal,
                delay: Math.min(idx * 0.04, 0.2),
                ease: migrationMotion.easing.enter,
              }}
              className="rounded-xl border border-hairline bg-obsidian-elevated p-4 space-y-1"
            >
              <div className="text-xs font-medium text-cenvora-text-muted">
                {CREATED_LABELS[key] || key.replace(/_/g, ' ')}
              </div>
              <div className="text-2xl font-semibold text-cenvora-text tabular-nums">{count}</div>
            </Motion.div>
          ))}
        </div>
      )}

      {warnings.length > 0 && (
        <div
          className="rounded-xl border px-4 py-3 text-xs text-cenvora-text-secondary"
          style={{
            backgroundColor: 'var(--status-warning-bg)',
            borderColor: 'var(--status-warning-border)',
          }}
        >
          <span className="font-semibold" style={{ color: 'var(--status-warning-text)' }}>
            {warnings.length} auto-fix note{warnings.length === 1 ? '' : 's'}
          </span>{' '}
          were applied during sanitization. Everything committed cleanly.
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-end gap-3 pt-2 border-t border-hairline">
        {hasArchive && (
          <button
            type="button"
            onClick={onOpenArchive}
            className="inline-flex items-center justify-center gap-2 rounded-lg px-4 min-h-[44px] text-sm font-medium border border-hairline bg-obsidian-elevated text-cenvora-text hover:bg-cenvora-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign w-full sm:w-auto"
          >
            <ArchiveBoxArrowDownIcon className="w-4 h-4" aria-hidden="true" />
            <span>View Legacy Archive</span>
          </button>
        )}

        <Motion.button
          type="button"
          whileTap={{ scale: migrationMotion.scale.pressed }}
          transition={{ duration: migrationMotion.duration.instant }}
          onClick={onStartAnother}
          className="inline-flex items-center justify-center gap-2 rounded-lg px-5 min-h-[44px] text-sm font-semibold bg-sovereign text-white hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign w-full sm:w-auto"
        >
          <ArrowPathIcon className="w-4 h-4" aria-hidden="true" />
          <span>Import Another File</span>
        </Motion.button>
      </div>
    </div>
  );
};

export default CommitResultBanner;
