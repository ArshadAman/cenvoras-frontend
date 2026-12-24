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
  ClipboardDocumentIcon,
  ShareIcon,
} from '@heroicons/react/24/outline';
import {
  cancelEInvoice,
  cancelEWayBill,
  extendEWayBillValidity,
  generateComplianceEWayBill,
  generateInvoiceEDI,
  getDocumentComplianceStatus,
  openEWayBillPdf,
  saveEWayBillDraft,
  updateEWayBillPartB,
} from '../../api/gst';

const CANCEL_REASONS = [
  { code: '1', label: 'Duplicate' },
  { code: '2', label: 'Order Cancelled' },
  { code: '3', label: 'Data Entry Mistake' },
  { code: '4', label: 'Others' },
];

const RECENT_STORAGE_KEY = 'cenvora_ewb_recent_v1';

const loadRecent = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_STORAGE_KEY) || '{}');
    return {
      vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : [],
      transporters: Array.isArray(parsed.transporters) ? parsed.transporters : [],
    };
  } catch {
    return { vehicles: [], transporters: [] };
  }
};

const saveRecent = (vehicleNo, transporterId, transporterName) => {
  try {
    const cur = loadRecent();
    const v = (vehicleNo || '').trim().toUpperCase();
    const tid = (transporterId || '').trim().toUpperCase();
    const tname = (transporterName || '').trim();
    const vehicles = v ? [v, ...cur.vehicles.filter((x) => x !== v)].slice(0, 5) : cur.vehicles;
    const transporters = tid
      ? [{ id: tid, name: tname }, ...cur.transporters.filter((x) => x.id !== tid)].slice(0, 5)
      : cur.transporters;
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify({ vehicles, transporters }));
  } catch {
    // ignore storage quota errors
  }
};

const friendlyFieldLabel = (field) => {
  if (!field) return '';
  const map = {
    from_gstin: 'Your Business GSTIN',
    to_gstin: 'Customer GSTIN',
    from_pincode: 'Business Pincode',
    to_pincode: 'Customer Pincode',
    fromStateCode: 'Dispatch State',
    toStateCode: 'Destination State',
    vehicle_no: 'Vehicle Number',
    trans_mode: 'Transport Mode',
    trans_doc_no: 'LR / Trans Doc No.',
    distance_km: 'Distance (km)',
    items: 'Line Items',
  };
  if (map[field]) return map[field];
  const itemMatch = /^items\[(\d+)\]\.(.+)$/.exec(field);
  if (itemMatch) {
    const idx = Number(itemMatch[1]) + 1;
    const sub = itemMatch[2] === 'hsn_code' ? 'HSN Code' : itemMatch[2];
    return `Item #${idx} ${sub}`;
  }
  return field.replace(/_/g, ' ');
};

const DOC_ID_KEY = {
  INV: 'invoice_id',
  CHL: 'challan_id',
  TRF: 'transfer_id',
  CRN: 'credit_note_id',
  DBN: 'debit_note_id',
  PB: 'purchase_bill_id',
};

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
  const [dispatchMode, setDispatchMode] = useState('vehicle'); // 'vehicle' (Part-B) | 'transporter' (Part-A only)
  const [recent, setRecent] = useState(loadRecent);
  const [showExtend, setShowExtend] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('2');
  const [cancelRemarks, setCancelRemarks] = useState('');
  const [extendKm, setExtendKm] = useState('');
  const [extendRemarks, setExtendRemarks] = useState('Transit delay');
  const [form, setForm] = useState({
    from_pincode: '',
    to_pincode: '',
    trans_mode: '1',
    vehicle_no: '',
    vehicle_type: 'R',
    transporter_id: '',
    transporter_name: '',
    trans_doc_no: '',
    trans_doc_date: '',
    sub_supply_type: '1',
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
      trans_doc_date: ewb?.trans_doc_date || '',
      sub_supply_type: ewb?.sub_supply_type || (docType === 'CHL' ? '4' : docType === 'TRF' ? '5' : '1'),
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
    trans_doc_date: form.trans_doc_date.trim(),
    sub_supply_type: form.sub_supply_type,
    distance_km: Number(form.distance_km || 0),
    version: data?.eway_bill?.version,
  });

  const makeIdemKey = (action) => `${docType}-${docId}-${action}-${data?.eway_bill?.version || 0}`;

  const copyText = (text, label) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => setMessage(`${label} copied to clipboard.`));
  };

  const shareWhatsApp = (ewbObj, einvObj) => {
    const parts = [`*Compliance Details (${data?.defaults?.doc_number || docId})*`];
    if (einvObj?.irn) parts.push(`IRN: ${einvObj.irn}`);
    if (ewbObj?.eway_bill_number) {
      parts.push(`e-Way Bill: ${ewbObj.eway_bill_number}`);
      if (ewbObj.vehicle_number) parts.push(`Vehicle: ${ewbObj.vehicle_number}`);
      if (ewbObj.valid_until) parts.push(`Valid Until: ${new Date(ewbObj.valid_until).toLocaleString('en-IN')}`);
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(parts.join('\n'))}`, '_blank', 'noopener,noreferrer');
  };

  const draftMut = useMutation({
    mutationFn: () => saveEWayBillDraft(payload()),
    onSuccess: () => {
      saveRecent(form.vehicle_no, form.transporter_id, form.transporter_name);
      setRecent(loadRecent());
      setFieldErrors([]);
      setMessage('Transport draft saved.');
      refresh();
    },
    onError: handleError,
  });

  const generateMut = useMutation({
    mutationFn: () =>
      docType === 'INV' && data?.defaults?.is_b2b
        ? generateInvoiceEDI(docId, payload(), makeIdemKey('edi'))
        : generateComplianceEWayBill(payload(), makeIdemKey('ewb')),
    onSuccess: () => {
      saveRecent(form.vehicle_no, form.transporter_id, form.transporter_name);
      setRecent(loadRecent());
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
        reason_code: Number(cancelReason),
        remarks: cancelRemarks.trim() || CANCEL_REASONS.find((r) => r.code === cancelReason)?.label || 'Cancelled',
        version: data.eway_bill.version,
      }),
    onSuccess: () => {
      setFieldErrors([]);
      setShowCancel(false);
      setMessage('e-Way Bill cancelled.');
      refresh();
    },
    onError: handleError,
  });

  const extendMut = useMutation({
    mutationFn: () =>
      extendEWayBillValidity(data.eway_bill.id, {
        vehicle_no: form.vehicle_no.trim().toUpperCase(),
        from_pincode: form.from_pincode.trim(),
        remaining_distance: Number(extendKm || form.distance_km || 0),
        remarks: extendRemarks.trim() || 'Transit delay',
        version: data.eway_bill.version,
      }),
    onSuccess: () => {
      setFieldErrors([]);
      setShowExtend(false);
      setMessage('e-Way Bill validity extended.');
      refresh();
    },
    onError: handleError,
  });

  const cancelEinvMut = useMutation({
    mutationFn: () =>
      cancelEInvoice(data.einvoice.id, {
        reason_code: cancelReason,
        remarks: cancelRemarks.trim() || 'Cancelled from document view',
        version: data.einvoice.version,
      }),
    onSuccess: () => {
      setFieldErrors([]);
      setMessage('e-Invoice IRN cancelled.');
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
    <div id="compliance-panel" className="w-full scroll-mt-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center shrink-0">
            <TruckIcon className="w-5 h-5 text-[var(--accent-primary)] shrink-0" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
                e-Way Bill{' '}
                {docType === 'INV'
                  ? '& e-Invoice'
                  : docType === 'CRN'
                  ? '(Sales Return)'
                  : docType === 'DBN'
                  ? '(Purchase Return)'
                  : docType === 'PB'
                  ? '(Inward Supply)'
                  : '(e-Challan)'}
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
          <div className="rounded-xl border border-[var(--status-success)]/30 bg-[var(--status-success)]/10 px-4 py-3 text-xs flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <div className="font-semibold text-[var(--status-success)] flex items-center gap-1.5">
                <DocumentCheckIcon className="w-4 h-4 shrink-0" /> e-Invoice IRN Generated
              </div>
              <div className="text-[var(--text-secondary)] font-mono break-all mt-1">{einv.irn}</div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => copyText(einv.irn, 'IRN')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]/40 transition cursor-pointer"
              >
                <ClipboardDocumentIcon className="w-3.5 h-3.5" /> Copy IRN
              </button>
              <button
                type="button"
                onClick={() => cancelEinvMut.mutate()}
                disabled={cancelEinvMut.isPending}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-500/30 bg-red-500/10 text-[11px] font-medium text-red-400 hover:bg-red-500/20 transition cursor-pointer"
              >
                <XCircleIcon className="w-3.5 h-3.5" /> {cancelEinvMut.isPending ? 'Cancelling...' : 'Cancel IRN'}
              </button>
            </div>
          </div>
        )}

        {fieldErrors.length > 0 && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs space-y-1.5">
            {fieldErrors.map((e, idx) => (
              <div key={idx} className="flex items-start gap-2 text-red-400">
                <ExclamationTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {e.field ? <strong className="font-semibold">{friendlyFieldLabel(e.field)}: </strong> : null}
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
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => copyText(ewb.eway_bill_number, 'e-Way Bill No.')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50 transition cursor-pointer"
              >
                <ClipboardDocumentIcon className="w-4 h-4 shrink-0" /> Copy
              </button>
              <button
                type="button"
                onClick={() => shareWhatsApp(ewb, einv)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--status-success)]/40 bg-[var(--status-success)]/10 text-xs font-medium text-[var(--status-success)] hover:opacity-90 transition cursor-pointer"
              >
                <ShareIcon className="w-4 h-4 shrink-0" /> WhatsApp
              </button>
              <button
                type="button"
                onClick={() => openEWayBillPdf(ewb.id).catch(() => setFieldErrors([{ code: 'ERROR', field: '', message: 'Could not open e-Way Bill slip.' }]))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50 transition cursor-pointer"
              >
                <PrinterIcon className="w-4 h-4 shrink-0" /> Print Slip
              </button>
              <button
                type="button"
                onClick={() => { setShowExtend((v) => !v); setShowCancel(false); }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50 transition cursor-pointer"
              >
                Extend Validity
              </button>
              <button
                type="button"
                onClick={() => { setShowCancel((v) => !v); setShowExtend(false); }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 text-xs font-medium text-red-400 hover:bg-red-500/20 transition cursor-pointer"
              >
                <XCircleIcon className="w-4 h-4 shrink-0" /> Cancel EWB
              </button>
            </div>
          </div>
        )}

        {isGenerated && showExtend && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Remaining Distance (km)</span>
              <input type="number" min="1" max="4000" value={extendKm} onChange={(e) => setExtendKm(e.target.value)} placeholder="120" className={inputClass} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Remarks</span>
              <input value={extendRemarks} onChange={(e) => setExtendRemarks(e.target.value)} className={inputClass} />
            </label>
            <button
              type="button"
              onClick={() => extendMut.mutate()}
              disabled={extendMut.isPending}
              className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {extendMut.isPending ? 'Extending...' : 'Confirm Extension'}
            </button>
          </div>
        )}

        {isGenerated && showCancel && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Cancellation Reason (24h window)</span>
              <select value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className={inputClass}>
                {CANCEL_REASONS.map((r) => <option key={r.code} value={r.code}>{r.label}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Remarks</span>
              <input value={cancelRemarks} onChange={(e) => setCancelRemarks(e.target.value)} placeholder="Reason details" className={inputClass} />
            </label>
            <button
              type="button"
              onClick={() => cancelMut.mutate()}
              disabled={cancelMut.isPending}
              className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {cancelMut.isPending ? 'Cancelling...' : 'Confirm Cancel'}
            </button>
          </div>
        )}

        {/* Part-B (Own Vehicle) vs Part-A (Transporter Only) quick toggle */}
        {!isGenerated && (
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-1 text-xs">
            <button
              type="button"
              onClick={() => setDispatchMode('vehicle')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                dispatchMode === 'vehicle'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Own Vehicle (Part-B)
            </button>
            <button
              type="button"
              onClick={() => setDispatchMode('transporter')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                dispatchMode === 'transporter'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Transporter Only (Part-A)
            </button>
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
              placeholder="6-digit pincode"
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5 min-w-0">
            <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">To Pincode</span>
            <input
              value={form.to_pincode}
              onChange={(e) => setForm({ ...form, to_pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
              maxLength={6}
              placeholder="6-digit pincode"
              className={inputClass}
            />
          </label>
          {dispatchMode === 'vehicle' || isGenerated ? (
            <label className="flex flex-col gap-1.5 min-w-0">
              <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">Vehicle No.</span>
              <input
                value={form.vehicle_no}
                onChange={(e) => setForm({ ...form, vehicle_no: e.target.value.toUpperCase() })}
                placeholder="KA01AB1234"
                className={inputClass}
              />
              {!isGenerated && recent.vehicles.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap pt-0.5">
                  {recent.vehicles.slice(0, 3).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, vehicle_no: v }))}
                      className="px-1.5 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[10px] font-mono text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {v}
                    </button>
                  ))}
                </div>
              )}
            </label>
          ) : (
            <label className="flex flex-col gap-1.5 min-w-0">
              <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">Transporter ID (GSTIN)</span>
              <input
                value={form.transporter_id}
                onChange={(e) => setForm({ ...form, transporter_id: e.target.value.toUpperCase() })}
                maxLength={15}
                placeholder="15-char GSTIN"
                className={inputClass}
              />
              {recent.transporters.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap pt-0.5">
                  {recent.transporters.slice(0, 3).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, transporter_id: t.id, transporter_name: t.name || prev.transporter_name }))}
                      className="px-1.5 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[10px] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {t.name || t.id}
                    </button>
                  ))}
                </div>
              )}
            </label>
          )}
          <label className="flex flex-col gap-1.5 min-w-0">
            <span className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap">Distance (km)</span>
            <input
              type="number"
              min="0"
              max="4000"
              value={form.distance_km}
              onChange={(e) => setForm({ ...form, distance_km: e.target.value })}
              placeholder="0 = Auto"
              className={inputClass}
            />
            <span className="text-[10px] text-[var(--text-muted)]">Leave 0 for NIC auto-calculation</span>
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
              <label className="flex flex-col gap-1.5 min-w-0">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Transporter Name</span>
                <input
                  value={form.transporter_name}
                  onChange={(e) => setForm({ ...form, transporter_name: e.target.value })}
                  placeholder="Optional"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1.5 min-w-0">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Trans Doc Date (DD/MM/YYYY)</span>
                <input
                  value={form.trans_doc_date}
                  onChange={(e) => setForm({ ...form, trans_doc_date: e.target.value })}
                  placeholder="DD/MM/YYYY"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1.5 min-w-0">
                <span className="text-xs font-medium text-[var(--text-secondary)]">Sub-Supply Type</span>
                <select
                  value={form.sub_supply_type}
                  onChange={(e) => setForm({ ...form, sub_supply_type: e.target.value })}
                  className={inputClass}
                >
                  <option value="1">Supply</option>
                  <option value="4">Job Work</option>
                  <option value="5">For Own Use</option>
                  <option value="8">Others</option>
                </select>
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
