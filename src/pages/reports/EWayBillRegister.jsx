import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PrinterIcon, MagnifyingGlassIcon, ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import { openEWayBillPdf, getEWayBills } from '../../api/gst';

/**
 * Clean, cursor-paginated e-Way Bill & e-Challan Register across
 * Sales Invoices, Delivery Challans, and Stock Transfers.
 */
export default function EWayBillRegister() {
  const [statusFilter, setStatusFilter] = useState('');
  const [docTypeFilter, setDocTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [cursor, setCursor] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['complianceEWayBills', statusFilter, docTypeFilter, search, cursor],
    queryFn: () =>
      getEWayBills({
        status: statusFilter || undefined,
        doc_type: docTypeFilter || undefined,
        search: search || undefined,
        cursor: cursor || undefined,
        limit: 25,
      }),
  });

  const rows = data?.results || [];

  const handleExportCsv = () => {
    if (!rows.length) return;
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['EWB Number', 'Doc Type', 'Document No', 'From Pincode', 'To Pincode', 'Vehicle No', 'Distance (km)', 'Status', 'Valid Until'];
    const lines = [
      headers.map(esc).join(','),
      ...rows.map((r) => [
        r.eway_bill_number || 'Draft', r.doc_type, r.source_document_number,
        r.from_pincode, r.to_pincode, r.vehicle_number, r.distance_km, r.status, r.valid_until || '',
      ].map(esc).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eway_bill_register_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">e-Way Bill Register</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Generate or edit e-Way Bills directly inside any Sales Invoice, Delivery Challan, or Stock Transfer.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <MagnifyingGlassIcon className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-2.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => { setCursor(''); setSearch(e.target.value); }}
              placeholder="Search EWB / doc / vehicle"
              className="pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs text-[var(--text-primary)]"
            />
          </div>
          <select
            value={docTypeFilter}
            onChange={(e) => { setCursor(''); setDocTypeFilter(e.target.value); }}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs text-[var(--text-primary)]"
          >
            <option value="">All Docs</option>
            <option value="INV">Invoices</option>
            <option value="CHL">Challans / Transfers</option>
            <option value="OTH">Credit / Debit Notes</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => { setCursor(''); setStatusFilter(e.target.value); }}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs text-[var(--text-primary)]"
          >
            <option value="">All Status</option>
            <option value="draft">Draft</option>
            <option value="submitting">Submitting</option>
            <option value="generated">Generated</option>
            <option value="cancelled">Cancelled</option>
            <option value="failed">Failed</option>
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!rows.length}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs font-medium text-[var(--text-primary)] disabled:opacity-50 cursor-pointer"
          >
            <ArrowDownTrayIcon className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-6 text-sm text-[var(--text-secondary)]">Loading register...</div>
      ) : rows.length === 0 ? (
        <div className="p-8 text-center text-sm text-[var(--text-secondary)]">
          No e-Way Bills found. Open a Sales Invoice, Delivery Challan, or Stock Transfer to create one.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[var(--bg-primary)] text-[var(--text-secondary)] text-xs uppercase">
              <tr>
                <th className="text-left px-4 py-2.5">EWB No.</th>
                <th className="text-left px-4 py-2.5">Document</th>
                <th className="text-left px-4 py-2.5">Route</th>
                <th className="text-left px-4 py-2.5">Vehicle</th>
                <th className="text-left px-4 py-2.5">Status</th>
                <th className="text-right px-4 py-2.5">Slip</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {rows.map((ewb) => (
                <tr key={ewb.id}>
                  <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                    {ewb.eway_bill_number || 'Draft'}
                    {ewb.is_demo && (
                      <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--status-warning)]/15 text-[var(--status-warning)]">
                        SANDBOX
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{ewb.doc_type} · {ewb.source_document_number}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{ewb.from_pincode || '—'} → {ewb.to_pincode || '—'}</td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">{ewb.vehicle_number || '—'}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                      {ewb.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEWayBillPdf(ewb.id)}
                      className="inline-flex items-center gap-1 text-xs text-[var(--accent-primary)] hover:underline cursor-pointer"
                    >
                      <PrinterIcon className="w-3.5 h-3.5" /> Slip
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data?.has_more && (
        <div className="px-5 py-3 border-t border-[var(--border-subtle)] flex justify-end">
          <button
            type="button"
            onClick={() => setCursor(data.next_cursor || '')}
            className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs font-medium cursor-pointer"
          >
            Next Page →
          </button>
        </div>
      )}
    </section>
  );
}
