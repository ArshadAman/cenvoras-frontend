import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  TruckIcon,
  PrinterIcon,
  XCircleIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  DocumentCheckIcon,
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

/**
 * Odoo/Zoho-style inline e-Way Bill & e-Invoice panel mounted directly inside
 * Sales Invoice, Delivery Challan, and Stock Transfer detail views.
 */
export default function CompliancePanel({ docType, docId }) {
  const queryClient = useQueryClient();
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
    from_pincode: form.from_pincode,
    to_pincode: form.to_pincode,
    trans_mode: form.trans_mode,
    vehicle_no: form.vehicle_no.toUpperCase(),
    vehicle_type: form.vehicle_type,
    transporter_id: form.transporter_id.toUpperCase(),
    transporter_name: form.transporter_name,
    trans_doc_no: form.trans_doc_no,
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
        vehicle_no: form.vehicle_no.toUpperCase(),
        trans_mode: form.trans_mode,
        trans_doc_no: form.trans_doc_no,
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
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4 text-xs text-[var(--text-secondary)]">
        Loading e-Way Bill &amp; e-Invoice status...
      </div>
    );
  }

  const ewb = data.eway_bill;
  const einv = data.einvoice;
  const isGenerated = ewb?.status === 'generated';
  const statusLabel = ewb?.status
    ? ewb.status.toUpperCase()
    : data.ewb_required
    ? 'REQUIRED (>₹' + data.ewb_threshold.toLocaleString('en-IN') + ')'
    : 'OPTIONAL';

  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <TruckIcon className="w-4 h-4 text-[var(--accent-primary)]" />
          <h4 className="text-sm font-semibold text-[var(--text-primary)]">
            e-Way Bill {docType === 'INV' ? '& e-Invoice' : '(e-Challan)'}
          </h4>
          {data.mode === 'sandbox' && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 text-[var(--status-warning)]">
              SANDBOX
            </span>
          )}
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
          {statusLabel}
        </span>
      </div>

      {einv?.status === 'generated' && (
        <div className="rounded-xl border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 px-3 py-2 text-xs">
          <div className="font-semibold text-[var(--status-success)] flex items-center gap-1.5">
            <DocumentCheckIcon className="w-4 h-4" /> e-Invoice IRN Generated
          </div>
          <div className="text-[var(--text-secondary)] break-all mt-0.5">IRN: {einv.irn}</div>
        </div>
      )}

      {fieldErrors.length > 0 && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs space-y-1">
          {fieldErrors.map((e, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-red-600 dark:text-red-400">
              <ExclamationTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{e.field ? <strong>{e.field}: </strong> : null}{e.message}</span>
            </div>
          ))}
        </div>
      )}

      {message && (
        <div className="flex items-center gap-1.5 text-xs text-[var(--status-success)]">
          <CheckCircleIcon className="w-4 h-4" /> {message}
        </div>
      )}

      {isGenerated && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 text-xs flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="font-semibold text-[var(--text-primary)]">EWB No: {ewb.eway_bill_number}</div>
            <div className="text-[var(--text-secondary)]">Valid until: {ewb.valid_until || '—'}</div>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={getEWayBillPdfUrl(ewb.id)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--accent-primary)] font-medium hover:underline"
            >
              <PrinterIcon className="w-3.5 h-3.5" /> Print Slip
            </a>
            <button
              type="button"
              onClick={() => cancelMut.mutate()}
              disabled={cancelMut.isPending}
              className="inline-flex items-center gap-1 text-red-500 font-medium hover:underline cursor-pointer"
            >
              <XCircleIcon className="w-3.5 h-3.5" /> Cancel
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <label className="flex flex-col gap-1 min-w-0">
          <span className="text-[var(--text-secondary)] font-medium">From Pincode</span>
          <input
            value={form.from_pincode}
            onChange={(e) => setForm({ ...form, from_pincode: e.target.value })}
            maxLength={6}
            placeholder="560001"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
          />
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="text-[var(--text-secondary)] font-medium">To Pincode</span>
          <input
            value={form.to_pincode}
            onChange={(e) => setForm({ ...form, to_pincode: e.target.value })}
            maxLength={6}
            placeholder="180001"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
          />
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="text-[var(--text-secondary)] font-medium">Vehicle No.</span>
          <input
            value={form.vehicle_no}
            onChange={(e) => setForm({ ...form, vehicle_no: e.target.value.toUpperCase() })}
            placeholder="KA01AB1234"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
          />
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="text-[var(--text-secondary)] font-medium">Distance (km)</span>
          <input
            type="number"
            min="0"
            value={form.distance_km}
            onChange={(e) => setForm({ ...form, distance_km: e.target.value })}
            placeholder="120"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
          />
        </label>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {!isGenerated ? (
          <>
            <button
              type="button"
              onClick={() => draftMut.mutate()}
              disabled={draftMut.isPending}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs font-medium text-[var(--text-primary)] hover:opacity-90 cursor-pointer"
            >
              {draftMut.isPending ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              type="button"
              onClick={() => generateMut.mutate()}
              disabled={generateMut.isPending}
              className="px-3.5 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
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
            className="px-3 py-1.5 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            {partBMut.isPending ? 'Updating...' : 'Update Part-B Vehicle'}
          </button>
        )}
      </div>
    </div>
  );
}
