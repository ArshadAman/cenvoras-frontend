import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircleIcon,
  ShieldCheckIcon,
  TrashIcon,
  WifiIcon,
} from '@heroicons/react/24/outline';
import {
  clearComplianceDemoRecords,
  getPeriOneConfig,
  testPeriOneConnection,
  updatePeriOneConfig,
} from '../../api/gst';

export default function ComplianceSettings() {
  const queryClient = useQueryClient();
  const { data: config, isLoading } = useQuery({
    queryKey: ['perioneConfig'],
    queryFn: getPeriOneConfig,
  });

  const [form, setForm] = useState({
    mode: 'sandbox',
    gstin: '',
    nic_username: '',
    nic_password: '',
    ewaybill_enabled: true,
    einvoice_enabled: true,
    auto_generate_on_confirm: false,
    ewb_threshold: 50000,
  });
  const [connResult, setConnResult] = useState(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!config) return;
    setForm((prev) => ({
      ...prev,
      mode: config.mode,
      gstin: config.gstin || '',
      nic_username: config.nic_username || '',
      ewaybill_enabled: config.ewaybill_enabled,
      einvoice_enabled: config.einvoice_enabled,
      auto_generate_on_confirm: config.auto_generate_on_confirm,
      ewb_threshold: config.ewb_threshold,
    }));
  }, [config]);

  const saveMut = useMutation({
    mutationFn: () => updatePeriOneConfig({ ...form, version: config?.version }),
    onSuccess: () => {
      setFeedback('Compliance settings saved.');
      queryClient.invalidateQueries({ queryKey: ['perioneConfig'] });
    },
    onError: (err) => setFeedback(err?.response?.data?.errors?.[0]?.message || 'Could not save settings.'),
  });

  const testMut = useMutation({
    mutationFn: testPeriOneConnection,
    onSuccess: (res) => setConnResult(res),
    onError: (err) => setConnResult({ error: err?.response?.data?.errors?.[0]?.message || 'Test failed.' }),
  });

  const clearMut = useMutation({
    mutationFn: clearComplianceDemoRecords,
    onSuccess: (res) => {
      setFeedback(`Cleared ${res.cleared?.eway_bills_deleted || 0} sandbox e-Way Bills.`);
      queryClient.invalidateQueries({ queryKey: ['perioneConfig'] });
      queryClient.invalidateQueries({ queryKey: ['complianceEWayBills'] });
    },
  });

  if (isLoading) return <div className="p-6 text-sm text-[var(--text-secondary)]">Loading settings...</div>;

  return (
    <div className="max-w-3xl p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <ShieldCheckIcon className="w-6 h-6 text-[var(--accent-primary)]" />
            e-Way Bill &amp; e-Invoice Settings
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Configure PeriOne/NIC integration, threshold rules, and test live connectivity.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-bold border border-[var(--status-warning)]/40 bg-[var(--status-warning)]/10 text-[var(--status-warning)]">
          MODE: {(config?.mode || 'sandbox').toUpperCase()}
        </span>
      </div>

      {feedback && (
        <div className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm flex items-center gap-2">
          <CheckCircleIcon className="w-4 h-4 text-[var(--status-success)]" /> {feedback}
        </div>
      )}

      {/* Guided 3-Step Setup Status */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        {[
          { step: '1. Business GSTIN', done: Boolean((config?.gstin || form.gstin)?.length === 15), hint: 'Enter 15-char GSTIN' },
          { step: '2. NIC Credentials', done: Boolean(config?.has_live_nic_auth || (form.nic_username && form.nic_password)), hint: 'API username & password' },
          { step: '3. Test Connection', done: Boolean(connResult?.eway?.ok || connResult?.einvoice?.ok), hint: 'Verify PeriOne auth' },
        ].map((s) => (
          <div
            key={s.step}
            className={`rounded-xl border px-3.5 py-2.5 flex items-center gap-2.5 ${
              s.done
                ? 'border-[var(--status-success)]/40 bg-[var(--status-success)]/10 text-[var(--status-success)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
            }`}
          >
            <CheckCircleIcon className={`w-4 h-4 shrink-0 ${s.done ? 'opacity-100' : 'opacity-30'}`} />
            <div className="min-w-0">
              <div className="font-semibold text-[var(--text-primary)]">{s.step}</div>
              <div className="truncate">{s.done ? 'Ready' : s.hint}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)]">Environment Mode</span>
            <select
              value={form.mode}
              onChange={(e) => setForm({ ...form, mode: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
            >
              <option value="sandbox">Sandbox (Staging / Testing)</option>
              <option value="live">Live Production</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)]">e-Way Bill Threshold (₹)</span>
            <input
              type="number"
              value={form.ewb_threshold}
              onChange={(e) => setForm({ ...form, ewb_threshold: Number(e.target.value) })}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)]">GSTIN (Live)</span>
            <input
              maxLength={15}
              value={form.gstin}
              onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)]">NIC API Username</span>
            <input
              value={form.nic_username}
              onChange={(e) => setForm({ ...form, nic_username: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[var(--text-secondary)]">NIC API Password (encrypted at rest; leave blank to keep existing)</span>
            <input
              type="password"
              value={form.nic_password}
              onChange={(e) => setForm({ ...form, nic_password: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-5 pt-2 text-sm">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={form.ewaybill_enabled} onChange={(e) => setForm({ ...form, ewaybill_enabled: e.target.checked })} />
            Enable e-Way Bill
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={form.einvoice_enabled} onChange={(e) => setForm({ ...form, einvoice_enabled: e.target.checked })} />
            Enable e-Invoice (IRN)
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={form.auto_generate_on_confirm} onChange={(e) => setForm({ ...form, auto_generate_on_confirm: e.target.checked })} />
            Auto-generate on confirm
          </label>
        </div>

        <div className="flex items-center gap-3 pt-3 flex-wrap">
          <button
            type="button"
            onClick={() => saveMut.mutate()}
            disabled={saveMut.isPending}
            className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-semibold cursor-pointer"
          >
            {saveMut.isPending ? 'Saving...' : 'Save Settings'}
          </button>
          <button
            type="button"
            onClick={() => testMut.mutate()}
            disabled={testMut.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-sm font-medium cursor-pointer"
          >
            <WifiIcon className="w-4 h-4" />
            {testMut.isPending ? 'Testing...' : 'Test Connection'}
          </button>
          {(config?.demo_counts?.eway_bills > 0 || config?.demo_counts?.einvoices > 0) && (
            <button
              type="button"
              onClick={() => clearMut.mutate()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] text-sm text-red-500 cursor-pointer"
            >
              <TrashIcon className="w-4 h-4" /> Clear Sandbox Records
            </button>
          )}
        </div>
      </div>

      {connResult && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-xs space-y-2">
          <div className="font-semibold text-[var(--text-primary)]">Connection Test ({connResult.base_url})</div>
          {['eway', 'einvoice'].map((svc) => (
            <div key={svc} className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
              <span className="uppercase font-medium">{svc}</span>
              <span className={connResult[svc]?.ok ? 'text-[var(--status-success)]' : 'text-red-500'}>
                {connResult[svc]?.ok
                  ? `Connected (${connResult[svc].latency_ms}ms)`
                  : connResult[svc]?.error || 'Failed'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
