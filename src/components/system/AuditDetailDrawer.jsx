import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  XMarkIcon,
  ClipboardDocumentIcon,
  CheckIcon,
  CodeBracketIcon,
} from '@heroicons/react/24/outline';

export default function AuditDetailDrawer({
  log,
  onClose,
  modelLabels = {},
  fieldLabels = {},
  actionMeta = {},
  formatTimestamp,
  formatValue,
}) {
  const [copied, setCopied] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);

  useEffect(() => {
    if (!log) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [log, onClose]);

  if (!log) return null;

  const meta = actionMeta[log.action] || {
    label: log.action,
    badge: 'bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]',
  };

  const handleCopyId = () => {
    if (!log.object_id) return;
    navigator.clipboard?.writeText(String(log.object_id)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };

  const changeEntries = Object.entries(log.changes || {}).filter(
    ([k]) => !String(k).startsWith('_') && k !== 'before' && k !== 'after'
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Audit Event Details"
    >
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <aside className="relative w-full max-w-xl bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] h-full overflow-y-auto shadow-2xl flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 p-6 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex px-2.5 py-0.5 rounded-md text-xs font-bold tracking-wider uppercase ${meta.badge}`}>
                {meta.label}
              </span>
              <span className="text-xs font-semibold text-[var(--accent-primary)] bg-[var(--accent-primary)]/10 px-2.5 py-0.5 rounded-md border border-[var(--accent-primary)]/20">
                {modelLabels[log.model_name] || log.model_name}
              </span>
            </div>
            <h2 className="text-lg font-bold text-[var(--text-primary)] break-words">
              {log.object_repr || `${modelLabels[log.model_name] || log.model_name} Record`}
            </h2>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {formatTimestamp(log.timestamp)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit detail drawer"
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)] transition-colors cursor-pointer"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 flex-1">
          {/* Actor & Reference Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Done By
              </div>
              <div className="text-sm font-semibold text-[var(--text-primary)] break-all">
                {log.user_email || 'System'}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                IP Address
              </div>
              <div className="text-xs font-mono text-[var(--text-secondary)] break-all">
                {log.ip_address || 'Cloud / Internal'}
              </div>
            </div>
            {log.object_id && (
              <div className="sm:col-span-2 p-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Record ID
                  </div>
                  <div className="text-xs font-mono text-[var(--text-secondary)] break-all">
                    {log.object_id}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  {copied ? <CheckIcon className="w-3.5 h-3.5 text-[var(--status-success)]" /> : <ClipboardDocumentIcon className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}
          </div>

          {/* Complete Change Diff */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Field Changes ({changeEntries.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowRawJson((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
              >
                <CodeBracketIcon className="w-3.5 h-3.5" />
                {showRawJson ? 'Formatted View' : 'Raw JSON'}
              </button>
            </div>

            {showRawJson ? (
              <pre className="p-4 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-secondary)] overflow-x-auto leading-relaxed">
                {JSON.stringify(log.changes || {}, null, 2)}
              </pre>
            ) : changeEntries.length === 0 ? (
              <div className="p-6 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)] italic">
                No field-level details recorded for this event.
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--border-subtle)] overflow-hidden">
                <table className="w-full text-left text-xs divide-y divide-[var(--border-subtle)]">
                  <thead className="bg-[var(--bg-primary)]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold text-[var(--text-secondary)]">Field</th>
                      <th className="px-4 py-2.5 font-semibold text-[var(--text-secondary)]">Value / Diff</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {changeEntries.map(([field, val]) => {
                      const label = fieldLabels[field] || field;
                      const isDiff = typeof val === 'object' && val !== null && ('old' in val || 'new' in val);
                      const setOnly = isDiff && (val.set_only || val.old === null || val.old === undefined);
                      return (
                        <tr key={field} className="bg-[var(--bg-surface)]">
                          <td className="px-4 py-3 font-medium text-[var(--text-secondary)] align-top whitespace-nowrap">
                            {label}
                          </td>
                          <td className="px-4 py-3 text-[var(--text-primary)] break-words">
                            {isDiff ? (
                              setOnly ? (
                                <span className="text-[var(--status-success)] font-semibold px-2 py-0.5 rounded bg-[var(--status-success)]/10">
                                  {formatValue(field, val.new)}
                                </span>
                              ) : (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[var(--status-danger)] line-through px-1.5 py-0.5 rounded bg-[var(--status-danger)]/10">
                                    {formatValue(field, val.old)}
                                  </span>
                                  <span className="text-[var(--text-muted)]">→</span>
                                  <span className="text-[var(--status-success)] font-semibold px-1.5 py-0.5 rounded bg-[var(--status-success)]/10">
                                    {formatValue(field, val.new)}
                                  </span>
                                </div>
                              )
                            ) : (
                              <span className="text-[var(--text-primary)]">{formatValue(field, val)}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>,
    document.body
  );
}
