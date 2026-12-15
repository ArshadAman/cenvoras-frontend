import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  XCircleIcon,
  ArrowLeftIcon,
  ArrowDownTrayIcon,
  ShieldCheckIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline';
import { migrationMotion, modalPanelVariants } from './migrationMotion';

const csvEscape = (value) => {
  const s = value == null ? '' : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

const downloadIssuesCsv = (items, filename) => {
  const headers = ['severity', 'entity', 'row', 'field', 'message'];
  const rows = items.map((item) => [
    item.severity,
    item.entity || '',
    item.row ?? '',
    item.field || '',
    item.message || item.reason || JSON.stringify(item),
  ]);
  const csv = [headers.join(','), ...rows.map((r) => r.map(csvEscape).join(','))].join('\n');
  const url = window.URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};

const DryRunReview = ({
  sourceLabel,
  fileName,
  report,
  commitError,
  busy,
  onBack,
  onCommit,
}) => {
  const [issueFilter, setIssueFilter] = useState('all'); // all | blockers | warnings
  const [confirmOpen, setConfirmOpen] = useState(false);
  const commitBtnRef = useRef(null);
  const cancelModalBtnRef = useRef(null);

  const summary = report?.summary || {};
  const blockers = report?.blockers || [];
  const warnings = report?.warnings || [];
  const canCommit = Boolean(report?.can_commit) && blockers.length === 0;
  const detectedFiles = report?.detected_files || [];
  const historicalCount = report?.historical_vouchers_count;

  const combinedIssues = [
    ...blockers.map((b) => ({ ...b, severity: 'blocker' })),
    ...warnings.map((w) => ({ ...w, severity: 'warning' })),
  ];

  const filteredIssues =
    issueFilter === 'blockers'
      ? combinedIssues.filter((i) => i.severity === 'blocker')
      : issueFilter === 'warnings'
        ? combinedIssues.filter((i) => i.severity === 'warning')
        : combinedIssues;

  useEffect(() => {
    if (!confirmOpen) return undefined;
    cancelModalBtnRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !busy) {
        setConfirmOpen(false);
        commitBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmOpen, busy]);

  const handleConfirmCommit = () => {
    setConfirmOpen(false);
    onCommit();
  };

  return (
    <div className="space-y-6" aria-live="polite">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-semibold text-cenvora-text">Pre-Flight Validation Report</h2>
            {canCommit ? (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border"
                style={{
                  backgroundColor: 'var(--status-success-bg)',
                  borderColor: 'var(--status-success-border)',
                  color: 'var(--status-success-text)',
                }}
              >
                <CheckCircleIcon className="w-3.5 h-3.5" aria-hidden="true" />
                Ready to commit
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border"
                style={{
                  backgroundColor: 'var(--status-danger-bg)',
                  borderColor: 'var(--status-danger-border)',
                  color: 'var(--status-danger-text)',
                }}
              >
                <XCircleIcon className="w-3.5 h-3.5" aria-hidden="true" />
                Blockers found
              </span>
            )}
          </div>
          <p className="text-sm text-cenvora-text-secondary">
            {sourceLabel} · <span className="font-medium text-cenvora-text">{fileName}</span>
          </p>
        </div>

        {combinedIssues.length > 0 && (
          <button
            type="button"
            onClick={() => downloadIssuesCsv(combinedIssues, 'migration_validation_issues.csv')}
            className="inline-flex items-center justify-center gap-2 rounded-lg px-3.5 min-h-[44px] text-xs font-semibold border border-hairline bg-obsidian-elevated text-cenvora-text hover:bg-cenvora-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign w-full sm:w-auto"
          >
            <ArrowDownTrayIcon className="w-4 h-4" aria-hidden="true" />
            <span>Export Issues CSV</span>
          </button>
        )}
      </div>

      {/* KPI Strip: 2x2 on mobile, 4-col on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-xl border border-hairline bg-obsidian-elevated p-4 space-y-1">
          <div className="text-xs font-medium text-cenvora-text-muted">Total Rows</div>
          <div className="text-2xl font-semibold text-cenvora-text tabular-nums">
            {summary.total_rows ?? 0}
          </div>
        </div>
        <div
          className="rounded-xl border p-4 space-y-1"
          style={{
            backgroundColor: 'var(--status-success-bg)',
            borderColor: 'var(--status-success-border)',
          }}
        >
          <div className="text-xs font-medium" style={{ color: 'var(--status-success-text)' }}>
            Clean Valid
          </div>
          <div className="text-2xl font-semibold tabular-nums" style={{ color: 'var(--status-success-text)' }}>
            {summary.clean_count ?? 0}
          </div>
        </div>
        <div
          className="rounded-xl border p-4 space-y-1"
          style={{
            backgroundColor: 'var(--status-warning-bg)',
            borderColor: 'var(--status-warning-border)',
          }}
        >
          <div className="text-xs font-medium" style={{ color: 'var(--status-warning-text)' }}>
            Auto-Fixed
          </div>
          <div className="text-2xl font-semibold tabular-nums" style={{ color: 'var(--status-warning-text)' }}>
            {summary.auto_fixed_count ?? 0}
          </div>
        </div>
        <div
          className="rounded-xl border p-4 space-y-1"
          style={{
            backgroundColor: blockers.length > 0 ? 'var(--status-danger-bg)' : 'var(--bg-elevated)',
            borderColor: blockers.length > 0 ? 'var(--status-danger-border)' : 'var(--border-subtle)',
          }}
        >
          <div
            className="text-xs font-medium"
            style={{ color: blockers.length > 0 ? 'var(--status-danger-text)' : 'var(--text-muted)' }}
          >
            Blockers
          </div>
          <div
            className="text-2xl font-semibold tabular-nums"
            style={{ color: blockers.length > 0 ? 'var(--status-danger-text)' : 'var(--text-primary)' }}
          >
            {blockers.length}
          </div>
        </div>
      </div>

      {/* Extra source metadata badges */}
      {(detectedFiles.length > 0 || typeof historicalCount === 'number') && (
        <div className="flex flex-wrap items-center gap-2">
          {typeof historicalCount === 'number' && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-cenvora-surface px-3 py-1.5 text-xs font-medium text-cenvora-text">
              <DocumentTextIcon className="w-4 h-4 text-sovereign" aria-hidden="true" />
              <span className="tabular-nums">{historicalCount}</span> historical voucher{historicalCount === 1 ? '' : 's'} queued for Archive
            </span>
          )}
          {detectedFiles.map((f) => (
            <span
              key={f}
              className="inline-flex items-center rounded-lg border border-hairline bg-cenvora-surface px-2.5 py-1 text-xs font-mono text-cenvora-text-secondary"
            >
              {f}
            </span>
          ))}
        </div>
      )}

      {commitError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border px-4 py-3 text-sm"
          style={{
            backgroundColor: 'var(--status-danger-bg)',
            borderColor: 'var(--status-danger-border)',
            color: 'var(--status-danger-text)',
          }}
        >
          <XCircleIcon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{commitError}</span>
        </div>
      )}

      {/* Issues list */}
      {combinedIssues.length > 0 ? (
        <div className="rounded-xl border border-hairline bg-obsidian-elevated overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-cenvora-surface border-b border-hairline">
            <span className="text-sm font-semibold text-cenvora-text">
              Review Notes (<span className="tabular-nums">{filteredIssues.length}</span>)
            </span>
            <div className="flex items-center gap-1.5" role="group" aria-label="Filter validation issues">
              {[
                { id: 'all', label: `All (${combinedIssues.length})` },
                { id: 'blockers', label: `Blockers (${blockers.length})` },
                { id: 'warnings', label: `Warnings (${warnings.length})` },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIssueFilter(opt.id)}
                  className={[
                    'px-3 min-h-[36px] rounded-md text-xs font-medium transition-colors tabular-nums',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign',
                    issueFilter === opt.id
                      ? 'bg-obsidian-elevated text-cenvora-text border border-hairline'
                      : 'text-cenvora-text-secondary hover:text-cenvora-text',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto max-h-96 overflow-y-auto">
            <table className="min-w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 bg-cenvora-surface border-b border-hairline">
                <tr>
                  <th className="px-4 py-2.5 font-semibold text-cenvora-text">Type</th>
                  <th className="px-4 py-2.5 font-semibold text-cenvora-text">Entity</th>
                  <th className="px-4 py-2.5 font-semibold text-cenvora-text">Row</th>
                  <th className="px-4 py-2.5 font-semibold text-cenvora-text">Field</th>
                  <th className="px-4 py-2.5 font-semibold text-cenvora-text">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {filteredIssues.map((item, idx) => {
                  const isBlocker = item.severity === 'blocker';
                  return (
                    <tr key={idx}>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border"
                          style={
                            isBlocker
                              ? {
                                  backgroundColor: 'var(--status-danger-bg)',
                                  borderColor: 'var(--status-danger-border)',
                                  color: 'var(--status-danger-text)',
                                }
                              : {
                                  backgroundColor: 'var(--status-warning-bg)',
                                  borderColor: 'var(--status-warning-border)',
                                  color: 'var(--status-warning-text)',
                                }
                          }
                        >
                          {isBlocker ? (
                            <XCircleIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ExclamationTriangleIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {isBlocker ? 'Blocker' : 'Auto-Fixed'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-cenvora-text-secondary capitalize">{item.entity || '—'}</td>
                      <td className="px-4 py-2.5 text-cenvora-text-secondary tabular-nums">{item.row ?? '—'}</td>
                      <td className="px-4 py-2.5 font-mono text-cenvora-text-secondary">{item.field || '—'}</td>
                      <td className="px-4 py-2.5 text-cenvora-text">{item.message || item.reason || JSON.stringify(item)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked cards */}
          <div className="md:hidden divide-y divide-hairline max-h-96 overflow-y-auto">
            {filteredIssues.map((item, idx) => {
              const isBlocker = item.severity === 'blocker';
              return (
                <div key={idx} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold border"
                      style={
                        isBlocker
                          ? {
                              backgroundColor: 'var(--status-danger-bg)',
                              borderColor: 'var(--status-danger-border)',
                              color: 'var(--status-danger-text)',
                            }
                          : {
                              backgroundColor: 'var(--status-warning-bg)',
                              borderColor: 'var(--status-warning-border)',
                              color: 'var(--status-warning-text)',
                            }
                      }
                    >
                      {isBlocker ? (
                        <XCircleIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ExclamationTriangleIcon className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {isBlocker ? 'Blocker' : 'Auto-Fixed'}
                    </span>
                    <span className="text-xs text-cenvora-text-muted tabular-nums">
                      {item.entity ? `${item.entity} · ` : ''}Row {item.row ?? '—'}
                    </span>
                  </div>
                  {item.field && (
                    <div className="text-xs font-mono text-cenvora-text-secondary">{item.field}</div>
                  )}
                  <p className="text-sm text-cenvora-text">
                    {item.message || item.reason || JSON.stringify(item)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          className="rounded-xl border p-4 flex items-center gap-3 text-sm"
          style={{
            backgroundColor: 'var(--status-success-bg)',
            borderColor: 'var(--status-success-border)',
            color: 'var(--status-success-text)',
          }}
        >
          <ShieldCheckIcon className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Every row passed pre-flight sanitization and validation with zero warnings or blockers.</span>
        </div>
      )}

      {/* Footer actions */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-hairline">
        <button
          type="button"
          disabled={busy}
          onClick={onBack}
          className="inline-flex items-center justify-center gap-2 rounded-lg px-4 min-h-[44px] text-sm font-medium border border-hairline bg-obsidian-elevated text-cenvora-text hover:bg-cenvora-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign w-full sm:w-auto"
        >
          <ArrowLeftIcon className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <Motion.button
          ref={commitBtnRef}
          type="button"
          whileTap={{ scale: migrationMotion.scale.pressed }}
          transition={{ duration: migrationMotion.duration.instant }}
          disabled={!canCommit || busy}
          onClick={() => setConfirmOpen(true)}
          className={[
            'inline-flex items-center justify-center gap-2 rounded-lg px-5 min-h-[44px] text-sm font-semibold w-full sm:w-auto',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign',
            !canCommit || busy ? 'cursor-not-allowed opacity-55' : 'hover:opacity-95',
          ].join(' ')}
          style={
            canCommit
              ? {
                  backgroundColor: 'var(--status-success-fill)',
                  color: 'var(--status-success-on-fill)',
                }
              : {
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-muted)',
                  border: '1px solid var(--border-subtle)',
                }
          }
        >
          {busy ? (
            <>
              <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
              <span>Committing...</span>
            </>
          ) : (
            <>
              <CheckCircleIcon className="w-4 h-4" aria-hidden="true" />
              <span>Commit Migration</span>
            </>
          )}
        </Motion.button>
      </div>

      {/* Confirmation Modal (bottom-sheet on mobile, centered on desktop) */}
      <AnimatePresence>
        {confirmOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: migrationMotion.duration.fast }}
              className="fixed inset-0 bg-slate-950/50"
              onClick={() => !busy && setConfirmOpen(false)}
            />
            <Motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-commit-title"
              variants={modalPanelVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="relative z-10 w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-hairline bg-obsidian-elevated p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4 shadow-xl"
            >
              <div className="space-y-1.5">
                <h3 id="confirm-commit-title" className="text-base font-semibold text-cenvora-text">
                  Confirm atomic database commit?
                </h3>
                <p className="text-sm text-cenvora-text-secondary">
                  This will import <strong className="tabular-nums text-cenvora-text">{summary.total_rows ?? 0}</strong> validated rows from{' '}
                  <strong className="text-cenvora-text">{fileName}</strong>
                  {warnings.length > 0 ? ` (${warnings.length} auto-fixed warning${warnings.length === 1 ? '' : 's'})` : ''}.
                  If any error occurs, the entire transaction rolls back automatically.
                </p>
              </div>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
                <button
                  ref={cancelModalBtnRef}
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="min-h-[44px] px-4 rounded-lg border border-hairline bg-cenvora-surface text-sm font-medium text-cenvora-text hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmCommit}
                  className="min-h-[44px] px-5 rounded-lg text-sm font-semibold hover:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
                  style={{
                    backgroundColor: 'var(--status-success-fill)',
                    color: 'var(--status-success-on-fill)',
                  }}
                >
                  Yes, Commit Now
                </button>
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DryRunReview;
