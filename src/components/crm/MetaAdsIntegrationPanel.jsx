import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowPathIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  LinkIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import api from '../../api/api';

const STATUS_BADGES = {
  active: { label: 'Active', cls: 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]' },
  token_expired: { label: 'Token Expired', cls: 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] border-[var(--status-warning-border)]' },
  disconnected: { label: 'Disconnected', cls: 'bg-[var(--bg-primary)] text-[var(--text-muted)] border-[var(--border-subtle)]' },
  error: { label: 'Error', cls: 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]' },
};

export default function MetaAdsIntegrationPanel() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const metaSession = searchParams.get('meta_session') || '';
  const metaError = searchParams.get('meta_error') || '';

  const [form, setForm] = useState({
    page_id: '',
    ad_account_id: '',
    target_type: 'lead_campaign',
    target_campaign: '',
    target_pipeline: '',
  });
  const [notice, setNotice] = useState('');

  const connectionsQuery = useQuery({
    queryKey: ['crm', 'meta', 'connections'],
    queryFn: crmApi.listMetaConnections,
  });

  const insightsQuery = useQuery({
    queryKey: ['crm', 'meta', 'insights', 30],
    queryFn: () => crmApi.getMetaInsightsSummary(30),
  });

  const eventsQuery = useQuery({
    queryKey: ['crm', 'meta', 'events'],
    queryFn: () => crmApi.listMetaWebhookEvents(),
  });

  const pendingQuery = useQuery({
    queryKey: ['crm', 'meta', 'pending', metaSession],
    queryFn: () => crmApi.getMetaPendingAssets(metaSession),
    enabled: !!metaSession,
    retry: false,
  });

  const campaignsQuery = useQuery({
    queryKey: ['lead-ops', 'campaigns'],
    queryFn: () => api.get('/lead-ops/campaigns/').then((r) => r.data),
    enabled: !!metaSession,
  });

  const pipelinesQuery = useQuery({
    queryKey: ['crm', 'pipelines'],
    queryFn: crmApi.listPipelines,
    enabled: !!metaSession,
  });

  useEffect(() => {
    const pages = pendingQuery.data?.pages || [];
    const accounts = pendingQuery.data?.ad_accounts || [];
    if (pages.length && !form.page_id) {
      setForm((prev) => ({
        ...prev,
        page_id: pages[0].id,
        ad_account_id: accounts[0]?.id || '',
      }));
    }
  }, [pendingQuery.data, form.page_id]);

  const connectMutation = useMutation({
    mutationFn: () => crmApi.getMetaAuthUrl(),
    onSuccess: (data) => {
      if (data?.auth_url) {
        window.location.href = data.auth_url;
      }
    },
    onError: (err) => {
      setNotice(err?.response?.data?.detail || 'Could not start Meta OAuth flow.');
    },
  });

  const saveConnectionMutation = useMutation({
    mutationFn: () =>
      crmApi.createMetaConnection({
        session_key: metaSession,
        page_id: form.page_id,
        ad_account_id: form.ad_account_id || '',
        target_type: form.target_type,
        target_campaign: form.target_type === 'lead_campaign' && form.target_campaign ? form.target_campaign : null,
        target_pipeline: form.target_type === 'deal_pipeline' && form.target_pipeline ? form.target_pipeline : null,
      }),
    onSuccess: () => {
      setNotice('Meta Ads account connected successfully.');
      const next = new URLSearchParams(searchParams);
      next.delete('meta_session');
      next.delete('meta_error');
      setSearchParams(next, { replace: true });
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
    onError: (err) => {
      setNotice(err?.response?.data?.detail || 'Could not link selected Meta Page.');
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: (id) => crmApi.deleteMetaConnection(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
  });

  const syncMutation = useMutation({
    mutationFn: (id) => crmApi.syncMetaInsights(id),
    onSuccess: () => {
      setNotice('Insights sync queued. Spend metrics will update shortly.');
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'insights'] });
    },
  });

  const retryEventMutation = useMutation({
    mutationFn: (id) => crmApi.retryMetaWebhookEvent(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'events'] }),
  });

  const connections = connectionsQuery.data?.results || connectionsQuery.data || [];
  const activeConnections = connections.filter((c) => c.status !== 'disconnected');
  const events = eventsQuery.data?.results || eventsQuery.data || [];
  const insights = insightsQuery.data || {};
  const campaigns = campaignsQuery.data?.results || campaignsQuery.data || [];
  const pipelines = pipelinesQuery.data?.results || pipelinesQuery.data || [];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">Meta Ads (Facebook &amp; Instagram)</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Capture Instant Lead Form submissions in real time and track ad spend vs. closed revenue (₹0 API cost).
          </p>
        </div>
        <button
          type="button"
          onClick={() => connectMutation.mutate()}
          disabled={connectMutation.isPending}
          className="min-h-[40px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
        >
          <LinkIcon className="w-4 h-4" />
          {connectMutation.isPending ? 'Opening Meta...' : 'Connect Meta Ads'}
        </button>
      </div>

      {/* Status / Error Banner */}
      {(metaError || notice) && (
        <div
          className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs ${
            metaError
              ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] border-[var(--status-danger-border)]'
              : 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]'
          }`}
        >
          {metaError ? (
            <ExclamationTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{metaError ? `Meta connection failed (${metaError}). Please try again.` : notice}</span>
        </div>
      )}

      {/* Post-OAuth Asset Picker */}
      {metaSession && (
        <div className="p-5 rounded-2xl border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">Select Facebook Page &amp; Routing</h3>
            <p className="text-xs text-[var(--text-muted)]">
              Choose which Page should send Instant Leads into Cenvora CRM.
            </p>
          </div>
          {pendingQuery.isLoading ? (
            <p className="text-xs text-[var(--text-muted)]">Loading your Meta Pages and Ad Accounts...</p>
          ) : pendingQuery.isError ? (
            <p className="text-xs text-[var(--status-danger-text)]">
              Your Meta authorization session expired. Click &ldquo;Connect Meta Ads&rdquo; to reconnect.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">Facebook Page *</span>
                <select
                  value={form.page_id}
                  onChange={(e) => setForm((p) => ({ ...p, page_id: e.target.value }))}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                >
                  {(pendingQuery.data?.pages || []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">Ad Account (for spend &amp; ROAS)</span>
                <select
                  value={form.ad_account_id}
                  onChange={(e) => setForm((p) => ({ ...p, ad_account_id: e.target.value }))}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                >
                  <option value="">Skip for now</option>
                  {(pendingQuery.data?.ad_accounts || []).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.currency})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">Send New Leads To</span>
                <select
                  value={form.target_type}
                  onChange={(e) => setForm((p) => ({ ...p, target_type: e.target.value }))}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                >
                  <option value="lead_campaign">Lead Ops Calling Campaign</option>
                  <option value="deal_pipeline">Deals Pipeline</option>
                </select>
              </label>

              {form.target_type === 'lead_campaign' ? (
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">Target Campaign</span>
                  <select
                    value={form.target_campaign}
                    onChange={(e) => setForm((p) => ({ ...p, target_campaign: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                  >
                    <option value="">Select campaign...</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="space-y-1 text-xs">
                  <span className="font-semibold text-[var(--text-secondary)]">Target Pipeline</span>
                  <select
                    value={form.target_pipeline}
                    onChange={(e) => setForm((p) => ({ ...p, target_pipeline: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                  >
                    <option value="">Select pipeline...</option>
                    {pipelines.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    next.delete('meta_session');
                    setSearchParams(next, { replace: true });
                  }}
                  className="min-h-[38px] px-4 rounded-xl border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!form.page_id || saveConnectionMutation.isPending}
                  onClick={() => saveConnectionMutation.mutate()}
                  className="min-h-[38px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {saveConnectionMutation.isPending ? 'Saving...' : 'Save Connection'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 30-Day Metrics Strip (No Card-on-Card) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: '30D Ad Spend', value: `₹${Number(insights.total_spend || 0).toLocaleString('en-IN')}` },
          { label: 'Meta Leads', value: String(insights.total_leads || 0) },
          { label: 'Cost / Lead', value: `₹${Number(insights.cost_per_lead || 0).toLocaleString('en-IN')}` },
          { label: 'Attributed ROAS', value: `${Number(insights.roas || 0).toFixed(2)}x` },
        ].map((item) => (
          <div
            key={item.label}
            className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {item.label}
            </div>
            <div className="text-lg font-extrabold font-mono tabular-nums text-[var(--text-primary)] mt-1">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Connected Accounts List */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Connected Pages ({activeConnections.length})
        </h3>
        {activeConnections.length === 0 ? (
          <div className="py-8 px-4 text-center rounded-xl border border-dashed border-[var(--border-default)] text-xs text-[var(--text-muted)]">
            No Meta Pages connected yet. Click <strong className="text-[var(--text-primary)]">Connect Meta Ads</strong> above to link your first Page.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
            {activeConnections.map((conn) => {
              const badge = STATUS_BADGES[conn.status] || STATUS_BADGES.active;
              return (
                <div
                  key={conn.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {conn.page_name || conn.page_id}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Routing: {conn.target_campaign_name || conn.target_pipeline_name || 'Not set'}
                      {conn.ad_account_name ? ` · Ad Account: ${conn.ad_account_name}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {conn.ad_account_id && (
                      <button
                        type="button"
                        onClick={() => syncMutation.mutate(conn.id)}
                        className="min-h-[34px] px-3 rounded-lg border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-primary)]"
                      >
                        <ArrowPathIcon className="w-3.5 h-3.5" />
                        Sync Spend
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => disconnectMutation.mutate(conn.id)}
                      className="min-h-[34px] px-3 rounded-lg border border-[var(--status-danger-border)] text-[var(--status-danger-text)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--status-danger-bg)]"
                    >
                      <TrashIcon className="w-3.5 h-3.5" />
                      Disconnect
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Webhook Delivery Log */}
      {events.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Recent Lead Webhook Events ({events.length})
          </h3>
          <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--bg-primary)] text-[var(--text-muted)] uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Page</th>
                  <th className="py-2.5 px-3">Lead ID</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Attempts</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {events.slice(0, 10).map((evt) => (
                  <tr key={evt.id}>
                    <td className="py-2.5 px-3 text-[var(--text-primary)]">{evt.page_name || evt.page_id}</td>
                    <td className="py-2.5 px-3 font-mono text-[var(--text-secondary)]">{evt.leadgen_id}</td>
                    <td className="py-2.5 px-3 capitalize">{evt.status}</td>
                    <td className="py-2.5 px-3 font-mono">{evt.attempts}</td>
                    <td className="py-2.5 px-3 text-right">
                      {evt.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => retryEventMutation.mutate(evt.id)}
                          className="px-2.5 py-1 rounded-lg bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] font-semibold cursor-pointer"
                        >
                          Retry
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
