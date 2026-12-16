import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PlusIcon, ShieldCheckIcon, TrashIcon } from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import { crmApi } from '../../../api/crm';
import MetaDevBanner, { UnderDevBadge } from '../../../components/crm/MetaDevBanner';

export default function MetaRulesPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: '',
    metric: 'cpl',
    operator: 'gt',
    threshold: '500',
    min_spend_guard: '500',
    action_type: 'pause_adset',
  });

  const connectionsQuery = useQuery({
    queryKey: ['crm', 'meta', 'connections'],
    queryFn: crmApi.listMetaConnections,
  });
  const rulesQuery = useQuery({
    queryKey: ['crm', 'meta', 'rules'],
    queryFn: crmApi.listMetaRules,
  });

  const adConnections = (connectionsQuery.data?.results || connectionsQuery.data || []).filter(
    (c) => c.status === 'active' && c.ad_account_id
  );
  const connId = adConnections[0]?.id;

  const createMutation = useMutation({
    mutationFn: () => crmApi.createMetaRule({ ...form, connection: connId }),
    onSuccess: () => {
      toast.success('Automated rule created!');
      setForm((p) => ({ ...p, name: '' }));
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'rules'] });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not create rule.'),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, is_active }) => crmApi.updateMetaRule(id, { is_active }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'rules'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => crmApi.deleteMetaRule(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'rules'] }),
  });

  const rules = rulesQuery.data?.results || rulesQuery.data || [];

  return (
    <div className="space-y-6">
      <MetaDevBanner />

      <div>
        <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.75rem)] flex items-center gap-2">
          <ShieldCheckIcon className="w-6 h-6 text-[var(--accent-primary)]" />
          Automated Spend Rules
          <UnderDevBadge />
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Automatically pause high-CPL ads or scale winning campaigns without watching Ads Manager all day
        </p>
      </div>

      {connId && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs items-end"
        >
          <label className="space-y-1 lg:col-span-2">
            <span className="font-semibold text-[var(--text-secondary)]">Rule Name *</span>
            <input type="text" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Pause High CPL Ads" className="w-full min-h-[38px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">If Metric</span>
            <select value={form.metric} onChange={(e) => setForm((p) => ({ ...p, metric: e.target.value }))} className="w-full min-h-[38px] px-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]">
              <option value="cpl">Cost Per Lead (₹)</option>
              <option value="spend">7D Spend (₹)</option>
              <option value="ctr">CTR (%)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">Threshold</span>
            <input type="number" value={form.threshold} onChange={(e) => setForm((p) => ({ ...p, threshold: e.target.value }))} className="w-full min-h-[38px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] font-mono" />
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">Action</span>
            <select value={form.action_type} onChange={(e) => setForm((p) => ({ ...p, action_type: e.target.value }))} className="w-full min-h-[38px] px-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]">
              <option value="pause_adset">Pause Campaign</option>
              <option value="boost_budget_20">Boost Budget +20%</option>
              <option value="notify_only">Log Alert Only</option>
            </select>
          </label>
          <button type="submit" disabled={createMutation.isPending} className="min-h-[38px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
            <PlusIcon className="w-4 h-4" /> Add Rule
          </button>
        </form>
      )}

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        {rules.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">No automated rules configured yet.</div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {rules.map((r) => (
              <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-[var(--text-primary)]">{r.name}</div>
                  <div className="text-[var(--text-muted)]">
                    If {r.metric.toUpperCase()} {r.operator === 'gt' ? '>' : '<'} {r.threshold} (min spend ₹{r.min_spend_guard}) → {r.action_type.replace(/_/g, ' ')} · Triggered {r.trigger_count}x
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" onClick={() => toggleMutation.mutate({ id: r.id, is_active: !r.is_active })} className="min-h-[32px] px-3 rounded-lg border border-[var(--border-default)] font-semibold cursor-pointer">
                    {r.is_active ? 'Active' : 'Paused'}
                  </button>
                  <button type="button" onClick={() => deleteMutation.mutate(r.id)} className="min-h-[32px] px-2.5 rounded-lg border border-[var(--status-danger-border)] text-[var(--status-danger-text)] cursor-pointer">
                    <TrashIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
