import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion as Motion } from 'framer-motion';
import {
  MagnifyingGlassIcon,
  XMarkIcon,
  PrinterIcon,
  ArchiveBoxIcon,
  ExclamationCircleIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import { listArchivedDocuments } from '../../api/migration';
import { extractApiError, migrationMotion, modalPanelVariants } from './migrationMotion';

const VOUCHER_TYPES = ['', 'Sales', 'Purchase', 'Credit Note', 'Debit Note', 'Receipt', 'Payment'];

const formatCurrency = (amount) => {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
};

const LegacyArchiveTab = ({ onGoToImport }) => {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [voucherType, setVoucherType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedDoc, setSelectedDoc] = useState(null);
  const lastTriggerRef = useRef(null);
  const closeBtnRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(searchInput), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (!selectedDoc) return undefined;
    closeBtnRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedDoc(null);
        lastTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDoc]);

  const hasFilters = Boolean(debouncedQ.trim() || voucherType || startDate || endDate);

  const { data, isLoading, isError, error, isFetching, refetch } = useQuery({
    queryKey: ['legacy-archive-documents', debouncedQ, voucherType, startDate, endDate],
    queryFn: () =>
      listArchivedDocuments({
        q: debouncedQ,
        voucher_type: voucherType || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      }),
    placeholderData: (prev) => prev,
  });

  const docs = data?.results || [];
  const totalCount = data?.count ?? 0;

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedQ('');
    setVoucherType('');
    setStartDate('');
    setEndDate('');
  };

  const openDetail = (doc, triggerEl) => {
    lastTriggerRef.current = triggerEl || null;
    setSelectedDoc(doc);
  };

  const closeDetail = () => {
    setSelectedDoc(null);
    lastTriggerRef.current?.focus();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-cenvora-text">Legacy Document Archive</h2>
          <p className="text-sm text-cenvora-text-secondary">
            Read-only past vouchers migrated from Tally or Marg.
            {isFetching && !isLoading && (
              <span className="ml-2 inline-flex items-center gap-1 text-xs text-cenvora-text-muted">
                <span className="w-3 h-3 rounded-full border-2 border-cenvora-border border-t-sovereign animate-spin" aria-hidden="true" />
                Refreshing...
              </span>
            )}
          </p>
        </div>
        {!isLoading && !isError && (
          <span className="text-xs font-medium text-cenvora-text-muted tabular-nums">
            {totalCount} record{totalCount === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-hairline bg-cenvora-surface p-3 sm:p-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="archive-search" className="sr-only">Search invoice number or party name</label>
          <div className="relative">
            <MagnifyingGlassIcon className="w-4 h-4 text-cenvora-text-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              id="archive-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search bill no. or party..."
              className="w-full min-h-[44px] rounded-lg border border-cenvora-border bg-obsidian-elevated pl-9 pr-3 text-base sm:text-sm text-cenvora-text placeholder:text-cenvora-text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
            />
          </div>
        </div>

        <div>
          <label htmlFor="archive-type" className="sr-only">Voucher type</label>
          <select
            id="archive-type"
            value={voucherType}
            onChange={(e) => setVoucherType(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-cenvora-border bg-obsidian-elevated px-3 text-base sm:text-sm text-cenvora-text focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
          >
            <option value="">All Voucher Types</option>
            {VOUCHER_TYPES.filter(Boolean).map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="archive-start-date" className="sr-only">Start date</label>
          <input
            id="archive-start-date"
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-cenvora-border bg-obsidian-elevated px-3 text-base sm:text-sm text-cenvora-text focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
          />
        </div>

        <div>
          <label htmlFor="archive-end-date" className="sr-only">End date</label>
          <input
            id="archive-end-date"
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-cenvora-border bg-obsidian-elevated px-3 text-base sm:text-sm text-cenvora-text focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
          />
        </div>
      </div>

      {/* States */}
      {isLoading ? (
        <div className="rounded-xl border border-hairline bg-obsidian-elevated divide-y divide-hairline" aria-busy="true">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="p-4 flex items-center justify-between gap-4 animate-pulse">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-1/3 rounded bg-cenvora-surface" />
                <div className="h-3 w-1/2 rounded bg-cenvora-surface" />
              </div>
              <div className="h-4 w-20 rounded bg-cenvora-surface" />
            </div>
          ))}
        </div>
      ) : isError && docs.length === 0 ? (
        <div
          role="alert"
          className="rounded-xl border p-6 text-center space-y-3"
          style={{
            backgroundColor: 'var(--status-danger-bg)',
            borderColor: 'var(--status-danger-border)',
            color: 'var(--status-danger-text)',
          }}
        >
          <ExclamationCircleIcon className="w-8 h-8 mx-auto" aria-hidden="true" />
          <p className="text-sm font-medium">{extractApiError(error, 'Failed to load archived documents.')}</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-2 rounded-lg px-4 min-h-[44px] text-sm font-semibold border border-current/30 hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
          >
            <ArrowPathIcon className="w-4 h-4" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      ) : docs.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-obsidian-elevated p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-cenvora-surface border border-hairline mx-auto flex items-center justify-center text-cenvora-text-muted">
            <ArchiveBoxIcon className="w-6 h-6" aria-hidden="true" />
          </div>
          {hasFilters ? (
            <>
              <p className="text-sm font-semibold text-cenvora-text">No archived documents match your filters</p>
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center justify-center rounded-lg px-4 min-h-[44px] text-sm font-semibold border border-hairline bg-cenvora-surface text-cenvora-text hover:opacity-90"
              >
                Clear Filters
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-cenvora-text">No legacy vouchers archived yet</p>
              <p className="text-sm text-cenvora-text-secondary max-w-md mx-auto">
                Import a TallyPrime DayBook XML from the Import Data tab to browse and reprint past invoices here.
              </p>
              {onGoToImport && (
                <button
                  type="button"
                  onClick={onGoToImport}
                  className="inline-flex items-center justify-center rounded-lg px-4 min-h-[44px] text-sm font-semibold bg-sovereign text-white hover:opacity-95"
                >
                  Go to Import Data
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <>
          {isError && (
            <div
              role="alert"
              className="rounded-lg border px-3.5 py-2 text-xs flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--status-warning-bg)',
                borderColor: 'var(--status-warning-border)',
                color: 'var(--status-warning-text)',
              }}
            >
              <span>Could not refresh latest archive results. Showing previously loaded rows.</span>
              <button type="button" onClick={() => refetch()} className="underline font-semibold min-h-[32px]">
                Retry
              </button>
            </div>
          )}

          {/* Desktop table */}
          <div className="hidden md:block rounded-xl border border-hairline bg-obsidian-elevated overflow-x-auto">
            <table className="min-w-full text-left text-sm border-collapse">
              <thead className="bg-cenvora-surface border-b border-hairline text-xs">
                <tr>
                  <th className="px-4 py-3 font-semibold text-cenvora-text">Document No.</th>
                  <th className="px-4 py-3 font-semibold text-cenvora-text">Date</th>
                  <th className="px-4 py-3 font-semibold text-cenvora-text">Type</th>
                  <th className="px-4 py-3 font-semibold text-cenvora-text">Party</th>
                  <th className="px-4 py-3 font-semibold text-cenvora-text">Source</th>
                  <th className="px-4 py-3 font-semibold text-cenvora-text text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {docs.map((doc) => (
                  <tr
                    key={doc.id}
                    className="hover:bg-cenvora-surface/50 cursor-pointer"
                    onClick={(e) => openDetail(doc, e.currentTarget)}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-sovereign">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(doc, e.currentTarget);
                        }}
                        className="hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign rounded"
                      >
                        {doc.document_number}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-cenvora-text-secondary tabular-nums whitespace-nowrap">
                      {doc.document_date || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-md border border-hairline bg-cenvora-surface px-2 py-0.5 text-xs font-medium text-cenvora-text">
                        {doc.voucher_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-cenvora-text">
                      <div className="font-medium truncate max-w-[240px]">{doc.party_name || '—'}</div>
                      {doc.party_gstin && (
                        <div className="text-[11px] font-mono text-cenvora-text-muted">{doc.party_gstin}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs uppercase tracking-wide text-cenvora-text-muted">
                      {doc.source_erp}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-cenvora-text tabular-nums whitespace-nowrap">
                      {formatCurrency(doc.total_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile stacked cards */}
          <div className="md:hidden space-y-3">
            {docs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={(e) => openDetail(doc, e.currentTarget)}
                className="w-full text-left rounded-xl border border-hairline bg-obsidian-elevated p-4 space-y-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-mono font-semibold text-sovereign truncate">
                      {doc.document_number}
                    </div>
                    <div className="text-sm font-semibold text-cenvora-text truncate">
                      {doc.party_name || '—'}
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-cenvora-text tabular-nums shrink-0">
                    {formatCurrency(doc.total_amount)}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-cenvora-text-muted">
                  <span>{doc.voucher_type} · {doc.source_erp?.toUpperCase()}</span>
                  <span className="tabular-nums">{doc.document_date || '—'}</span>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Detail Drawer / Modal */}
      <AnimatePresence>
        {selectedDoc && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end">
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: migrationMotion.duration.fast }}
              className="fixed inset-0 bg-slate-950/50"
              onClick={closeDetail}
            />
            <Motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="archive-detail-title"
              variants={modalPanelVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="relative z-10 w-full sm:max-w-lg max-h-[88vh] sm:max-h-screen overflow-y-auto rounded-t-2xl sm:rounded-none border border-hairline bg-obsidian-elevated p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-5 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-hairline pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs font-medium uppercase tracking-wide text-cenvora-text-muted">
                    {selectedDoc.source_erp} · {selectedDoc.voucher_type}
                  </div>
                  <h3 id="archive-detail-title" className="text-base font-mono font-semibold text-cenvora-text truncate">
                    {selectedDoc.document_number}
                  </h3>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={closeDetail}
                  aria-label="Close document details"
                  className="min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center text-cenvora-text-secondary hover:bg-cenvora-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
                >
                  <XMarkIcon className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-cenvora-text-muted">Party</div>
                  <div className="font-medium text-cenvora-text">{selectedDoc.party_name || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-cenvora-text-muted">Date</div>
                  <div className="font-medium text-cenvora-text tabular-nums">{selectedDoc.document_date || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-cenvora-text-muted">GSTIN</div>
                  <div className="font-mono text-xs text-cenvora-text">{selectedDoc.party_gstin || '—'}</div>
                </div>
                <div>
                  <div className="text-xs text-cenvora-text-muted">Total Amount</div>
                  <div className="font-semibold text-cenvora-text tabular-nums">
                    {formatCurrency(selectedDoc.total_amount)}
                  </div>
                </div>
              </div>

              {Array.isArray(selectedDoc.items) && selectedDoc.items.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-cenvora-text-muted">
                    Line Items
                  </h4>
                  <div className="rounded-lg border border-hairline divide-y divide-hairline">
                    {selectedDoc.items.map((item, idx) => (
                      <div key={idx} className="p-3 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-medium text-cenvora-text truncate">
                            {item.name || item.stock_item || item.ledger || `Line ${idx + 1}`}
                          </div>
                          {(item.quantity || item.qty) && (
                            <div className="text-cenvora-text-muted tabular-nums">
                              Qty: {item.quantity || item.qty}
                            </div>
                          )}
                        </div>
                        <div className="font-semibold text-cenvora-text tabular-nums shrink-0">
                          {formatCurrency(item.amount ?? item.total)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-hairline print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg px-4 min-h-[44px] text-sm font-semibold border border-hairline bg-cenvora-surface text-cenvora-text hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
                >
                  <PrinterIcon className="w-4 h-4" aria-hidden="true" />
                  <span>Print</span>
                </button>
              </div>
            </Motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LegacyArchiveTab;
