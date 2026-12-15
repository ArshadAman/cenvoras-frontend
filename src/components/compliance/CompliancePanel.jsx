import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  TruckIcon,
  PrinterIcon,
  XCircleIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  DocumentCheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
} from '@heroicons/react/24/outline';
import {
  cancelEWayBill,
  generateComplianceEWayBill,
  generateInvoiceEDI,
  getDocumentComplianceStatus,
  getEWayBillPdfUrl,
  saveEWayBillDraft,
  updateEWayBillPartB,
} from '../../api/gst';

const DOC_ID_KEY = { INV: 'invoice_id', CHL: 'challan_id', TRF: 'transfer_id' };

const STATUS_STYLES = {
  generated: 'border-[var(--status-success)]/40 bg-[var(--status-success)]/10 text-[var(--status-success)]',
  submitting: 'border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 text-[var(--status-warning)]',
  failed: 'border-red-500/40 bg-red-500/10 text-red-500',
  cancelled: 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] line-through',
  draft: 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]',
};

/**
 * Odoo/Zoho-style inline e-Way Bill & e-Invoice panel mounted directly inside
 * Sales Invoice, Delivery Challan, and Stock Transfer detail views.
 */
export default function CompliancePanel({ docType, docId }) {
  const queryClient = useQueryClient();
  const [showMore, setShowMore] = useState(false);
  const [form, setForm] = useState({
    from_pincode: '',
    to_pincode: '',
    trans_mode: '1',
    vehicle_no: '',
    vehicle_type: 'R',
    transporter_id: '',
    transporter_name: '',
    trans_doc_no: '',
    distance_km: '',
  });
  const [fieldErrors, setFieldErrors] = useState([]);
  const [message, setMessage] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['docComplianceStatus', docType, docId],
    queryFn: () => getDocumentComplianceStatus(docType, docId),
    enabled: Boolean(docType && docId),
  });

  useEffect(() => {
    if (!data) return;
    const ewb = data.eway_bill;
    setForm({
      from_pincode: ewb?.from_pincode || data.defaults?.from_pincode || '',
      to_pincode: ewb?.to_pincode || data.defaults?.to_pincode || '',
      trans_mode: ewb?.trans_mode || '1',
      vehicle_no: ewb?.vehicle_number || '',
      vehicle_type: ewb?.vehicle_type || 'R',
      transporter_id: ewb?.transporter_id || '',
      transporter_name: ewb?.transporter_name || '',
      trans_doc_no: ewb?.trans_doc_no || '',
      distance_km: ewb?.distance_km ?? '',
    });
  }, [data]);

  const handleError = (err) => {
    const errs = err?.response?.data?.errors;
    if (Array.isArray(errs) && errs.length > 0) {
      setFieldErrors(errs);
      setMessage('');
    } else {
      setFieldErrors([{ code: 'ERROR', field: '', message: err?.response?.data?.error || 'Request failed.' }]);
    }
  };

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['docComplianceStatus', docType, docId] });
    queryClient.invalidateQueries({ queryKey: ['complianceEWayBills'] });
  };

  const payload = () => ({
    [DOC_ID_KEY[docType]]: docId,
    from_pincode: form.from_pincode.trim(),
    to_pincode: form.to_pincode.trim(),
    trans_mode: form.trans_mode,
    vehicle_no: form.vehicle_no.trim().toUpperCase(),
    vehicle_type: form.vehicle_type,
    transporter_id: form.transporter_id.trim().toUpperCase(),
    transporter_name: form.transporter_name.trim(),
    trans_doc_no: form.trans_doc_no.trim(),
    distance_km: Number(form.distance_km || 0),
    version: data?.eway_bill?.version,
  });

  const draftMut = useMutation({
    mutationFn: () => saveEWayBillDraft(payload()),
    onSuccess: () => {
      setFieldErrors([]);
      setMessage('Transport draft saved.');
      refresh();
    },
    onError: handleError,
  });

  const generateMut = useMutation({
    mutationFn: () =>
      docType === 'INV' && data?.defaults?.is_b2b
        ? generateInvoiceEDI(docId, payload())
        : generateComplianceEWayBill(payload()),
    onSuccess: () => {
      setFieldErrors([]);
      setMessage('Compliance document generated.');
      refresh();
    },
    onError: handleError,
  });

  const partBMut = useMutation({
    mutationFn: () =>
      updateEWayBillPartB(data.eway_bill.id, {
        vehicle_no: form.vehicle_no.trim().toUpperCase(),
        trans_mode: form.trans_mode,
        trans_doc_no: form.trans_doc_no.trim(),
        version: data.eway_bill.version,
      }),
    onSuccess: () => {
      setFieldErrors([]);
      setMessage('Part-B vehicle details updated.');
      refresh();
    },
    onError: handleError,
  });

  const cancelMut = useMutation({
    mutationFn: () =>
      cancelEWayBill(data.eway_bill.id, {
        reason_code: 2,
        remarks: 'Cancelled from document view',
        version: data.eway_bill.version,
      }),
    onSuccess: () => {
      setFieldErrors([]);
      setMessage('e-Way Bill cancelled.');
      refresh();
    },
    onError: handleError,
  });

  if (isLoading || !data) {
    return (
      <div className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--text-secondary)]">
        Loading e-Way Bill &amp; e-Invoice status...
      </div>
    );
  }

  const ewb = data.eway_bill;
  const einv = data.einvoice;
  const isGenerated = ewb?.status === 'generated';
  const statusKey = ewb?.status || '';
  const statusLabel = statusKey
    ? statusKey.toUpperCase()
    : data.ewb_required
    ? `REQUIRED (≥ ₹${data.ewb_threshold.toLocaleString('en-IN')})`
    : `OPTIONAL (< ₹${data.ewb_threshold.toLocaleString('en-IN')})`;
  const statusClass =
    STATUS_STYLES[statusKey] ||
    (data.ewb_required
      ? 'border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 text-[var(--status-warning)]'
      : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)]');

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)] transition';

  return (
    <div className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center shrink-0">
            <TruckIcon className="w-5 h-5 text-[var(--accent-primary)] shrink-0" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
                e-Way Bill {docType === 'INV' ? '& e-Invoice' : '(e-Challan)'}
              </h4>
              {data.mode === 'sandbox' && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide border border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 text-[var(--status-warning)] whitespace-nowrap">
                  SANDBOX
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {isGenerated
                ? 'Generated via PeriOne — update Part-B vehicle, print slip, or cancel below.'
                : `Enter route & vehicle details to generate ${docType === 'INV' && data.defaults?.is_b2b ? 'IRN + e-Way Bill' : 'e-Way Bill'}.`}
            </p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-[11px] font-semibold border whitespace-nowrap ${statusClass}`}>
          {statusLabel}
        </span>
      </div>

      {/* Body */}
      <div className="p-5 space-y-4">
        {einv?.status === 'generated' && (
          <div className="rounded-xl border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 px-4 py-3 text-xs">
            <div className="font-semibold text-[var(--status-success)] flex items-center gap-1.5">
              <DocumentCheckIcon className="w-4 h-4 shrink-0" /> e-Invoice IRN Generated
            </div>
            <div className="text-[var(--text-secondary)] font-mono break-all mt-1">{einv.irn}</div>
          </div>
        )}

        {fieldErrors.length > 0 && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs space-y-1.5">
            {fieldErrors.map((e, idx) => (
              <div key={idx} className="flex items-start gap-2 text-red-400">
                <ExclamationTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {e.field ? <strong className="font-semibold">{e.field}: </strong> : null}
                  {e.message}
                </span>
              </div>
            ))}
          </div>
        )}

        {message && (
          <div className="rounded-xl border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 px-4 py-2.5 flex items-center gap-2 text-xs font-medium text-[var(--status-success)]">
            <CheckCircleIcon className="w-4 h-4 shrink-0" /> {message}
          </div>
        )}

        {isGenerated && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-3 flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="text-xs text-[var(--text-secondary)]">e-Way Bill Number</div>
              <div className="text-base font-bold font-mono text-[var(--text-primary)] tracking-wide">
                {ewb.eway_bill_number}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                Valid until: {ewb.valid_until ? new Date(ewb.valid_until).toLocaleString() : '—'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={getEWayBillPdfUrl(ewb.id)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50 transition"
              >
                <PrinterIcon className="w-4 h-4 shrink-0" /> Print Slip
              </a>
              <button
                type="button"
                onClick={() => cancelMut.mutate()}
                disabled={cancelMut.isPending}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 text-xs font-medium text-red-400 hover:bg-red-500/20 transition cursor-pointer"
              >
                <XCircleIcon className="w-4 h-4 shrink-0" /> {cancelMut.isPending ? 'Cancelling...' : 'Cancel EWB'}
              </button>
            </div>
          </div>
        )}

        {/* Primary Transport Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="flex flex-col gap-1.5 min-w-0">
            <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">From Pincode</span>
            <input
              value={form.from_pincode}
              onChange={(e) => setForm({ ...form, from_pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
              maxLength={6}
              placeholder="560001"
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5 min-w-0">
            <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">To Pincode</span>
            <input
              value={form.to_pincode}
              onChange={(e) => setForm({ ...form, to_pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
              maxLength={6}
              placeholder="560002"
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5 min-w-0">
            <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">Vehicle No.</span>
            <input
              value={form.vehicle_no}
              onChange={(e) => setForm({ ...form, vehicle_no: e.target.value.toUpperCase() })}
              placeholder="KA01AB1234"
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5 min-w-0">
            <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">Distance (km)</span>
            <input
              type="number"
              min="0"
              max="4000"
              value={form.distance_km}
              onChange={(e) => setForm({ ...form, distance_km: e.target.value })}
              placeholder="120"
              className={inputClass}
            />
          </label>
        </div>

        {/* Expandable Transporter Details */}
        <div>
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition"
          >
            {showMore ? <ChevronUpIcon className="w-3.5 h-3.5" /> : <ChevronDownIcon className="w-3.5 h-3.5" />}
            Transporter &amp; Mode Details (Optional)
          </button>
          {showMore && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <label className="flex flex-col gap-1.5 min-w-0">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Transport Mode</span>
                <select
                  value={form.trans_mode}
                  onChange={(e) => setForm({ ...form, trans_mode: e.target.value })}
                  className={inputClass}
                >
                  <option value="1">Road</option>
                  <option value="2">Rail</option>
                  <option value="3">Air</option>
                  <option value="4">Ship</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 min-w-0">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Vehicle Type</span>
                <select
                  value={form.vehicle_type}
                  onChange={(e) => setForm({ ...form, vehicle_type: e.target.value })}
                  className={inputClass}
                >
                  <option value="R">Regular</option>
                  <option value="O">ODC (Over Dimensional)</option>
                </select>
              </label>
              <label className="flex flex-col gap-1.5 min-w-0">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Transporter ID (GSTIN)</span>
                <input
                  value={form.transporter_id}
                  onChange={(e) => setForm({ ...form, transporter_id: e.target.value.toUpperCase() })}
                  maxLength={15}
                  placeholder="Optional"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1.5 min-w-0">
                <span className="text-xs font-medium text-[var(--text-secondary)]">LR / Trans Doc No.</span>
                <input
                  value={form.trans_doc_no}
                  onChange={(e) => setForm({ ...form, trans_doc_no: e.target.value })}
                  placeholder="Optional"
                  className={inputClass}
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-5 py-3.5 border-t border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 flex items-center justify-end gap-2.5 flex-wrap">
        {!isGenerated ? (
          <>
            <button
              type="button"
              onClick={() => draftMut.mutate()}
              disabled={draftMut.isPending}
              className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]/40 disabled:opacity-60 transition cursor-pointer"
            >
              {draftMut.isPending ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              type="button"
              onClick={() => generateMut.mutate()}
              disabled={generateMut.isPending}
              className="px-5 py-2 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition cursor-pointer"
            >
              {generateMut.isPending
                ? 'Submitting...'
                : docType === 'INV' && data?.defaults?.is_b2b
                ? 'Generate IRN + e-Way Bill'
                : 'Generate e-Way Bill'}
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => partBMut.mutate()}
            disabled={partBMut.isPending}
            className="px-5 py-2 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition cursor-pointer"
          >
            {partBMut.isPending ? 'Updating...' : 'Update Part-B Vehicle'}
          </button>
        )}
      </div>
    </div>
  );
}
