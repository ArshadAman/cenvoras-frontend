import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRightIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  LinkIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import api from '../../api/api';
import MetaDevBanner, { UnderDevBadge } from './MetaDevBanner';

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
    dataset_pixel_id: '',
  });
  const [notice, setNotice] = useState('');

  const connectionsQuery = useQuery({
    queryKey: ['crm', 'meta', 'connections'],
    queryFn: crmApi.listMetaConnections,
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
        dataset_pixel_id: form.dataset_pixel_id.trim(),
      }),
    onSuccess: () => {
      setNotice('Meta Ads connected! The Ads & Growth section is now unlocked in your sidebar.');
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

  const updatePixelMutation = useMutation({
    mutationFn: ({ id, payload }) => crmApi.updateMetaConnection(id, payload),
    onSuccess: () => {
      setNotice('Connection safety settings saved.');
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: (id) => crmApi.deleteMetaConnection(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
  });

  const connections = connectionsQuery.data?.results || connectionsQuery.data || [];
  const activeConnections = connections.filter((c) => c.status !== 'disconnected');
  const pages = pendingQuery.data?.pages || [];
  const allPixels = pendingQuery.data?.pixels || [];
  const filteredPixels = form.ad_account_id
    ? allPixels.filter((px) => px.ad_account_id === form.ad_account_id)
    : allPixels;
  const campaigns = campaignsQuery.data?.results || campaignsQuery.data || [];
  const pipelines = pipelinesQuery.data?.results || pipelinesQuery.data || [];

  return (
    <div className="space-y-6">
      <MetaDevBanner />
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
            Meta Ads Connection
            <UnderDevBadge />
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Connect your Facebook Page &amp; Ad Account to unlock the <strong className="text-[var(--text-primary)]">Ads &amp; Growth</strong> sidebar workspace (₹0 API cost).
          </p>
        </div>
        <button
          type="button"
          onClick={() => connectMutation.mutate()}
          disabled={connectMutation.isPending}
          className="min-h-[40px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
        >
          <LinkIcon className="w-4 h-4" />
          {connectMutation.isPending ? 'Opening Meta...' : activeConnections.length ? 'Connect Another Page' : 'Connect Meta Ads'}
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
              Choose the Page, Ad Account, and default destination for Instant Lead Forms.
            </p>
          </div>
          {pendingQuery.isLoading ? (
            <p className="text-xs text-[var(--text-muted)]">Loading your Meta Pages and Ad Accounts...</p>
          ) : pendingQuery.isError ? (
            <p className="text-xs text-[var(--status-danger-text)]">
              Your Meta authorization session expired. Click &ldquo;Connect Meta Ads&rdquo; to reconnect.
            </p>
          ) : pages.length === 0 ? (
            <div className="p-4 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] text-xs space-y-1.5">
              <p className="font-bold">No Facebook Pages were returned for this account.</p>
              <p>
                Either create a Facebook Page at <strong>facebook.com/pages/create</strong>, or click{' '}
                <strong>Connect Meta Ads → Edit settings</strong> in the Facebook popup and tick your Page(s).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">Facebook Page *</span>
                <select
                  value={form.page_id}
                  onChange={(e) => setForm((p) => ({ ...p, page_id: e.target.value }))}
                  className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                >
                  {pages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs">
                <span className="font-semibold text-[var(--text-secondary)]">Ad Account (spend, ROAS &amp; audiences)</span>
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
                <span className="font-semibold text-[var(--text-secondary)]">Default Lead Destination</span>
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

              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="font-semibold text-[var(--text-secondary)]">Dataset / Pixel ID (optional — for Conversions API)</span>
                {filteredPixels.length > 0 ? (
                  <select
                    value={form.dataset_pixel_id}
                    onChange={(e) => setForm((p) => ({ ...p, dataset_pixel_id: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                  >
                    <option value="">Skip for now</option>
                    {filteredPixels.map((px) => (
                      <option key={px.id} value={px.id}>
                        {px.name} ({px.id})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={form.dataset_pixel_id}
                    onChange={(e) => setForm((p) => ({ ...p, dataset_pixel_id: e.target.value }))}
                    placeholder="No Dataset auto-found — paste ID manually (optional)"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono"
                  />
                )}
              </label>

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

      {/* Connected Accounts List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Connected Pages ({activeConnections.length})
          </h3>
          {activeConnections.length > 0 && (
            <Link
              to="/crm/ads/meta/campaigns"
              className="text-xs font-semibold text-[var(--accent-primary)] inline-flex items-center gap-1 hover:underline"
            >
              Open Ads &amp; Growth <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {activeConnections.length === 0 ? (
          <div className="py-8 px-4 text-center rounded-xl border border-dashed border-[var(--border-default)] text-xs text-[var(--text-muted)]">
            No Meta Pages connected yet. Once connected, the <strong className="text-[var(--text-primary)]">Ads &amp; Growth</strong> section will appear automatically in your CRM sidebar.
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
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {conn.page_name || conn.page_id}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Default: {conn.target_campaign_name || conn.target_pipeline_name || 'Not set'}
                      {conn.ad_account_name ? ` · Ad Account: ${conn.ad_account_name}` : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <input
                        type="text"
                        defaultValue={conn.dataset_pixel_id || ''}
                        placeholder="Dataset / Pixel ID"
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val !== (conn.dataset_pixel_id || '')) {
                            updatePixelMutation.mutate({ id: conn.id, payload: { dataset_pixel_id: val } });
                          }
                        }}
                        className="w-44 min-h-[32px] px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-primary)] text-[11px] font-mono text-[var(--text-primary)]"
                      />
                      <input
                        type="number"
                        defaultValue={conn.max_daily_budget || 10000}
                        placeholder="Max ₹/day cap"
                        onBlur={(e) => {
                          const val = e.target.value.trim();
                          if (val && Number(val) !== Number(conn.max_daily_budget || 10000)) {
                            updatePixelMutation.mutate({ id: conn.id, payload: { max_daily_budget: val } });
                          }
                        }}
                        className="w-32 min-h-[32px] px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-primary)] text-[11px] font-mono text-[var(--text-primary)]"
                        title="Max daily budget safety cap (₹/day)"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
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
    </div>
  );
}
