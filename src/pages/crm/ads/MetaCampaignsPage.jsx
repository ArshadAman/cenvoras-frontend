import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowPathIcon,
  ChevronDownIcon,
  DocumentDuplicateIcon,
  MegaphoneIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import { crmApi } from '../../../api/crm';
import MetaDevBanner, { UnderDevBadge } from '../../../components/crm/MetaDevBanner';
import CreateAdCampaignModal from '../../../components/crm/CreateAdCampaignModal';

const RANGES = [7, 30, 90];

export default function MetaCampaignsPage() {
  const queryClient = useQueryClient();
  const [days, setDays] = useState(30);
  const [sortBy, setSortBy] = useState('spend');
  const [createOpen, setCreateOpen] = useState(false);
  const [expandedCampaignId, setExpandedCampaignId] = useState(null);
  const [editingBudgetId, setEditingBudgetId] = useState(null);
  const [budgetDraft, setBudgetDraft] = useState('');

  const summaryQuery = useQuery({
    queryKey: ['crm', 'meta', 'insights', days],
    queryFn: () => crmApi.getMetaInsightsSummary(days),
  });
  const campaignsQuery = useQuery({
    queryKey: ['crm', 'meta', 'insights', 'campaigns', days],
    queryFn: () => crmApi.getMetaCampaignInsights(days),
  });
  const managedQuery = useQuery({
    queryKey: ['crm', 'meta', 'managed-campaigns'],
    queryFn: crmApi.listManagedMetaCampaigns,
  });
  const connectionsQuery = useQuery({
    queryKey: ['crm', 'meta', 'connections'],
    queryFn: crmApi.listMetaConnections,
  });
  const adInsightsQuery = useQuery({
    queryKey: ['crm', 'meta', 'insights', 'ads', expandedCampaignId, days],
    queryFn: () => crmApi.getMetaAdInsights(expandedCampaignId, days),
    enabled: !!expandedCampaignId,
  });

  const allConnections = (connectionsQuery.data?.results || connectionsQuery.data || []).filter(
    (c) => c.status === 'active'
  );
  const adConnections = allConnections.filter((c) => c.ad_account_id);

  const syncMutation = useMutation({
    mutationFn: async () => {
      await Promise.all(adConnections.map((c) => crmApi.syncMetaInsights(c.id)));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'insights'] }),
  });

  const updateCampaignMutation = useMutation({
    mutationFn: ({ metaCampaignId, payload }) => crmApi.updateMetaCampaign(metaCampaignId, payload),
    onSuccess: () => {
      toast.success('Campaign updated on Meta.');
      setEditingBudgetId(null);
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not update campaign.'),
  });

  const duplicateMutation = useMutation({
    mutationFn: (metaCampaignId) => crmApi.duplicateMetaCampaign(metaCampaignId),
    onSuccess: () => {
      toast.success('Campaign duplicated (PAUSED).');
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not duplicate campaign.'),
  });

  const summary = summaryQuery.data || {};
  const managedList = managedQuery.data?.campaigns || [];
  const managedByMetaId = useMemo(() => {
    const map = {};
    managedList.forEach((m) => {
      if (m.meta_campaign_id) map[m.meta_campaign_id] = m;
    });
    return map;
  }, [managedList]);

  const campaigns = useMemo(() => {
    const raw = campaignsQuery.data?.campaigns || [];
    const seen = new Set(raw.map((r) => r.meta_campaign_id));
    const merged = [...raw];
    managedList.forEach((m) => {
      if (m.meta_campaign_id && !seen.has(m.meta_campaign_id)) {
        merged.push({
          meta_campaign_id: m.meta_campaign_id,
          meta_campaign_name: m.name,
          spend: 0,
          impressions: 0,
          clicks: 0,
          ctr: 0,
          leads_count: 0,
          cost_per_lead: 0,
        });
      }
    });
    return merged.sort((a, b) => Number(b[sortBy] || 0) - Number(a[sortBy] || 0));
  }, [campaignsQuery.data, managedList, sortBy]);

  return (
    <div className="space-y-6">
      <MetaDevBanner />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.75rem)] flex items-center gap-2">
            <MegaphoneIcon className="w-6 h-6 text-[var(--accent-primary)]" />
            Meta Campaigns &amp; ROAS
            <UnderDevBadge />
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Create, pause, adjust daily budgets, and track real ROAS without leaving Cenvora
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            {RANGES.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  days === d
                    ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {d}D
              </button>
            ))}
          </div>
          {adConnections.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => syncMutation.mutate()}
                disabled={syncMutation.isPending}
                className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-primary)] disabled:opacity-60"
              >
                <ArrowPathIcon className={`w-4 h-4 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
                Sync Spend
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="min-h-[38px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PlusIcon className="w-4 h-4" />
                Create Ad Campaign
              </button>
            </>
          )}
        </div>
      </div>

      {/* No Ad Account Guided Card */}
      {allConnections.length > 0 && adConnections.length === 0 && (
        <div className="p-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">No Meta Ad Account Linked Yet</h2>
            <p className="text-xs text-[var(--text-muted)]">
              You connected a Facebook Page, so Instant Lead Forms &amp; Webhooks already work. To launch paid ads and track spend, create a free Ad Account with a payment method in Meta Business and reconnect.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href="https://business.facebook.com/settings/ad-accounts"
              target="_blank"
              rel="noreferrer"
              className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center"
            >
              Create Ad Account →
            </a>
            <Link
              to="/crm/settings?tab=integrations"
              className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold inline-flex items-center"
            >
              Reconnect
            </Link>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: `${days}D Ad Spend`, value: `₹${Number(summary.total_spend || 0).toLocaleString('en-IN')}` },
          { label: 'Total Leads', value: String(summary.total_leads || 0) },
          { label: 'Avg Cost / Lead', value: `₹${Number(summary.cost_per_lead || 0).toLocaleString('en-IN')}` },
          { label: 'Attributed ROAS', value: `${Number(summary.roas || 0).toFixed(2)}x` },
        ].map((item) => (
          <div key={item.label} className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {item.label}
            </div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-[var(--text-primary)] mt-1">
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Campaign Breakdown + Controls Table */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Campaigns ({campaigns.length})
          </h2>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="min-h-[32px] px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-primary)] text-xs text-[var(--text-primary)]"
          >
            <option value="spend">Sort: Highest Spend</option>
            <option value="leads_count">Sort: Most Leads</option>
            <option value="cost_per_lead">Sort: Highest CPL</option>
            <option value="clicks">Sort: Most Clicks</option>
          </select>
        </div>

        {campaignsQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">Loading campaign metrics...</div>
        ) : campaigns.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">
            No campaigns synced yet. Click <strong className="text-[var(--text-primary)]">+ Create Ad Campaign</strong> to launch your first ad safely.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--bg-primary)] text-[var(--text-muted)] uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Status / Budget</th>
                  <th className="py-3 px-4 text-right">Spend</th>
                  <th className="py-3 px-4 text-right">CTR</th>
                  <th className="py-3 px-4 text-right">Leads</th>
                  <th className="py-3 px-4 text-right">CPL</th>
                  <th className="py-3 px-4 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {campaigns.map((c) => {
                  const mgd = managedByMetaId[c.meta_campaign_id];
                  const isExpanded = expandedCampaignId === c.meta_campaign_id;
                  return (
                    <React.Fragment key={c.meta_campaign_id}>
                      <tr className="hover:bg-[var(--bg-primary)]/40 transition-colors">
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => setExpandedCampaignId(isExpanded ? null : c.meta_campaign_id)}
                            className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)] cursor-pointer text-left"
                          >
                            <ChevronDownIcon className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                            <span>{c.meta_campaign_name}</span>
                          </button>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {mgd ? (
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  mgd.status === 'ACTIVE'
                                    ? 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]'
                                    : 'bg-[var(--bg-primary)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                                }`}
                              >
                                {mgd.status}
                              </span>
                              {editingBudgetId === c.meta_campaign_id ? (
                                <span className="inline-flex items-center gap-1">
                                  <input
                                    type="number"
                                    value={budgetDraft}
                                    onChange={(e) => setBudgetDraft(e.target.value)}
                                    className="w-20 px-1.5 py-0.5 rounded border border-[var(--border-default)] bg-[var(--bg-primary)] font-mono"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateCampaignMutation.mutate({
                                        metaCampaignId: c.meta_campaign_id,
                                        payload: { daily_budget: budgetDraft },
                                      })
                                    }
                                    className="text-[11px] font-bold text-[var(--accent-primary)] cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingBudgetId(c.meta_campaign_id);
                                    setBudgetDraft(String(mgd.daily_budget));
                                  }}
                                  className="font-mono text-[11px] text-[var(--text-secondary)] hover:underline cursor-pointer"
                                >
                                  ₹{Number(mgd.daily_budget).toLocaleString('en-IN')}/d
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-[var(--text-muted)]">External</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                          ₹{Number(c.spend).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                          {Number(c.ctr).toFixed(2)}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[var(--text-primary)]">
                          {c.leads_count}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                          ₹{Number(c.cost_per_lead).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {mgd && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateCampaignMutation.mutate({
                                      metaCampaignId: c.meta_campaign_id,
                                      payload: { status: mgd.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' },
                                    })
                                  }
                                  className="min-h-[30px] px-2 rounded-lg border border-[var(--border-default)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  title={mgd.status === 'ACTIVE' ? 'Pause Campaign' : 'Resume Campaign'}
                                >
                                  {mgd.status === 'ACTIVE' ? <PauseIcon className="w-3.5 h-3.5" /> : <PlayIcon className="w-3.5 h-3.5" />}
                                  {mgd.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => duplicateMutation.mutate(c.meta_campaign_id)}
                                  className="min-h-[30px] px-2 rounded-lg border border-[var(--border-default)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  title="Duplicate Campaign"
                                >
                                  <DocumentDuplicateIcon className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-[var(--bg-primary)]/60">
                          <td colSpan={7} className="px-6 py-3">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                              Ad / Creative Breakdown
                            </div>
                            {adInsightsQuery.isLoading ? (
                              <span className="text-xs text-[var(--text-muted)]">Loading ads...</span>
                            ) : (adInsightsQuery.data?.ads || []).length === 0 ? (
                              <span className="text-xs text-[var(--text-muted)]">No ad-level insights yet for this campaign.</span>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                {(adInsightsQuery.data?.ads || []).map((ad) => (
                                  <div key={ad.ad_id} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs space-y-1">
                                    <div className="font-semibold text-[var(--text-primary)] truncate">{ad.ad_name}</div>
                                    <div className="flex justify-between font-mono text-[11px] text-[var(--text-secondary)]">
                                      <span>Spend: ₹{Number(ad.spend || 0).toLocaleString('en-IN')}</span>
                                      <span>Clicks: {ad.clicks || 0}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {createOpen && (
        <CreateAdCampaignModal
          isOpen={createOpen}
          onClose={() => setCreateOpen(false)}
          connections={allConnections}
        />
      )}
    </div>
  );
}
