import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  TruckIcon,
  BeakerIcon,
  ArrowPathIcon,
  TrashIcon,
  PrinterIcon,
  XCircleIcon,
  MagnifyingGlassIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';
import {
  getPeriOneConfig,
  getEWayBills,
  runEWayBillSampleWalkthrough,
  updateEWayBillPartB,
  cancelEWayBill,
  clearComplianceDemoRecords,
  lookupGSTIN,
  getEWayBillPdfUrl,
} from '../../api/gst';

export default function EWayBillPreviewHub() {
  const queryClient = useQueryClient();
  const [gstinInput, setGstinInput] = useState('29AARFB4347G000');
  const [gstinResult, setGstinResult] = useState(null);
  const [gstinError, setGstinError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [vehicleDrafts, setVehicleDrafts] = useState({});

  const { data: config } = useQuery({
    queryKey: ['perioneConfig'],
    queryFn: getPeriOneConfig,
  });

  const { data: ewayBills = [], isLoading } = useQuery({
    queryKey: ['complianceEWayBills'],
    queryFn: () => getEWayBills(),
  });

  const isSandbox = (config?.mode || 'sandbox') === 'sandbox';

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['perioneConfig'] });
    queryClient.invalidateQueries({ queryKey: ['complianceEWayBills'] });
  };

  const sampleMutation = useMutation({
    mutationFn: runEWayBillSampleWalkthrough,
    onSuccess: (res) => {
      setFeedback(`Created ${res.eway_bill?.eway_bill_number} (${res.simulated ? 'Simulated Sandbox' : 'PeriOne Sandbox'}).`);
      refreshAll();
    },
    onError: (err) => setFeedback(err?.response?.data?.error || 'Could not generate sample e-Way Bill.'),
  });

  const partBMutation = useMutation({
    mutationFn: ({ id, vehicleNo, version }) => updateEWayBillPartB(id, { vehicle_no: vehicleNo, version }),
    onSuccess: () => {
      setFeedback('Part-B vehicle number updated.');
      refreshAll();
    },
    onError: (err) => setFeedback(err?.response?.data?.error || 'Failed to update Part-B.'),
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, version }) => cancelEWayBill(id, { reason_code: 2, remarks: 'Cancelled in Sandbox Preview', version }),
    onSuccess: () => {
      setFeedback('e-Way Bill cancelled.');
      refreshAll();
    },
    onError: (err) => setFeedback(err?.response?.data?.error || 'Failed to cancel e-Way Bill.'),
  });

  const clearMutation = useMutation({
    mutationFn: clearComplianceDemoRecords,
    onSuccess: (res) => {
      setFeedback(`Cleared ${res.cleared?.eway_bills_deleted || 0} demo e-Way Bills.`);
      refreshAll();
    },
  });

  const handleLookupGSTIN = async (e) => {
    e.preventDefault();
    setGstinError('');
    setGstinResult(null);
    try {
      const data = await lookupGSTIN(gstinInput.trim().toUpperCase());
      setGstinResult(data);
    } catch (err) {
      setGstinError(err?.response?.data?.error || 'GSTIN lookup failed.');
    }
  };

  return (
    <section className="mt-10 space-y-5">
      <div className="rounded-2xl border border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--status-warning)]/30">
            <BeakerIcon className="w-5 h-5 text-[var(--status-warning)]" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                e-Way Bill, e-Challan &amp; e-Invoice Hub
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold border border-[var(--status-warning)]/40 bg-[var(--bg-surface)] text-[var(--status-warning)]">
                {isSandbox ? 'Sandbox Demo Mode — Preview & Training' : 'Live Production'}
              </span>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mt-1">
              {isSandbox
                ? 'Practice generating e-Way Bills, Delivery Challan EWBs, Part-B vehicle updates, and watermarked slips using the sandbox API. Demo records stay isolated from live GST filings.'
                : 'Connected to Live production credentials.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => sampleMutation.mutate()}
            disabled={sampleMutation.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-medium hover:opacity-90 disabled:opacity-60 transition cursor-pointer"
          >
            <TruckIcon className="w-4 h-4" />
            {sampleMutation.isPending ? 'Generating...' : 'Try Sample e-Way Bill (Demo)'}
          </button>
          {(config?.demo_counts?.eway_bills > 0 || config?.demo_counts?.einvoices > 0) && (
            <button
              type="button"
              onClick={() => clearMutation.mutate()}
              disabled={clearMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] text-sm hover:text-[var(--text-primary)] cursor-pointer"
            >
              <TrashIcon className="w-4 h-4" />
              Clear Demo ({config?.demo_counts?.eway_bills || 0})
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] flex items-center gap-2">
          <CheckCircleIcon className="w-4 h-4 text-[var(--status-success)] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Generated E-Way Bills Table */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <h3 className="font-semibold text-[var(--text-primary)]">Recent e-Way Bills &amp; e-Challans</h3>
            <button
              type="button"
              onClick={refreshAll}
              className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowPathIcon className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {isLoading ? (
            <div className="p-6 text-sm text-[var(--text-secondary)]">Loading e-Way Bills...</div>
          ) : ewayBills.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-secondary)]">
              No e-Way Bills yet. Click <strong>Try Sample e-Way Bill (Demo)</strong> to preview the full workflow.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[var(--bg-primary)] text-[var(--text-secondary)] text-xs uppercase">
                  <tr>
                    <th className="text-left px-4 py-2.5">EWB No.</th>
                    <th className="text-left px-4 py-2.5">Doc</th>
                    <th className="text-left px-4 py-2.5">Vehicle (Part-B)</th>
                    <th className="text-left px-4 py-2.5">Status</th>
                    <th className="text-right px-4 py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {ewayBills.map((ewb) => (
                    <tr key={ewb.id}>
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        <div>{ewb.eway_bill_number}</div>
                        {ewb.is_demo && (
                          <span className="inline-block mt-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--status-warning)]/15 text-[var(--status-warning)]">
                            SANDBOX DEMO
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        {ewb.doc_type} · {ewb.source_document_number}
                      </td>
                      <td className="px-4 py-3">
                        {ewb.status === 'generated' ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={vehicleDrafts[ewb.id] ?? ewb.vehicle_number ?? ''}
                              onChange={(e) => setVehicleDrafts((prev) => ({ ...prev, [ewb.id]: e.target.value.toUpperCase() }))}
                              placeholder="KA01AB1234"
                              className="w-28 px-2 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() => partBMutation.mutate({
                                id: ewb.id,
                                vehicleNo: vehicleDrafts[ewb.id] ?? ewb.vehicle_number,
                                version: ewb.version,
                              })}
                              className="px-2 py-1 rounded-lg border border-[var(--border-subtle)] text-xs hover:bg-[var(--bg-primary)] cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <span className="text-[var(--text-secondary)]">{ewb.vehicle_number || '—'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          ewb.status === 'generated'
                            ? 'bg-[var(--status-success)]/15 text-[var(--status-success)]'
                            : 'bg-[var(--bg-primary)] text-[var(--text-secondary)]'
                        }`}>
                          {ewb.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        <a
                          href={getEWayBillPdfUrl(ewb.id)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[var(--accent-primary)] hover:underline"
                        >
                          <PrinterIcon className="w-3.5 h-3.5" /> Slip
                        </a>
                        {ewb.status === 'generated' && (
                          <button
                            type="button"
                            onClick={() => cancelMutation.mutate({ id: ewb.id, version: ewb.version })}
                            className="inline-flex items-center gap-1 text-xs text-red-500 hover:underline cursor-pointer"
                          >
                            <XCircleIcon className="w-3.5 h-3.5" /> Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* GSTIN Lookup Preview */}
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div>
            <h3 className="font-semibold text-[var(--text-primary)]">GSTIN Auto-Fill Preview</h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Test instant GSTIN lookup (cached via PeriOne). Try <code className="px-1 rounded bg-[var(--bg-primary)]">29AARFB4347G000</code> or <code className="px-1 rounded bg-[var(--bg-primary)]">01AARFB4347G004</code>.
            </p>
          </div>
          <form onSubmit={handleLookupGSTIN} className="flex gap-2">
            <input
              type="text"
              maxLength={15}
              value={gstinInput}
              onChange={(e) => setGstinInput(e.target.value.toUpperCase())}
              placeholder="15-char GSTIN"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-sm text-[var(--text-primary)]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-medium cursor-pointer"
            >
              <MagnifyingGlassIcon className="w-4 h-4" /> Check
            </button>
          </form>
          {gstinError && <p className="text-xs text-red-500">{gstinError}</p>}
          {gstinResult && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 text-xs space-y-1">
              <div className="font-semibold text-[var(--text-primary)]">
                {gstinResult.legalName || gstinResult.tradeName || gstinResult.gstin}
              </div>
              <div className="text-[var(--text-secondary)]">Status: {gstinResult.status || 'Active'}</div>
              <div className="text-[var(--text-secondary)]">State Code: {gstinResult.stateCode || '—'}</div>
              {gstinResult.is_simulated && (
                <div className="text-[var(--status-warning)] font-medium">Simulated Sandbox response</div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
