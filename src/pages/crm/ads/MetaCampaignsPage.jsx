import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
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
import MetaLeadTosAlert, { showMetaErrorToast } from '../../../components/crm/MetaLeadTosAlert';
import { getMetaAdSetUrl, getMetaAdUrl, getMetaCampaignUrl, isLeadAdsTosError, META_LEAD_ADS_TOS_URL } from '../../../utils/metaDeepLinks';

const RANGES = [7, 30, 90];
const LEVEL_TABS = [
  { id: 'campaigns', label: 'Campaigns' },
  { id: 'adsets', label: 'Ad Sets' },
  { id: 'ads', label: 'Ads & Creatives' },
];

export default function MetaCampaignsPage() {
  const queryClient = useQueryClient();
  const [levelTab, setLevelTab] = useState('campaigns');
  const [days, setDays] = useState(30);
  const [sortBy, setSortBy] = useState('spend');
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
    enabled: levelTab === 'campaigns',
  });
  const adSetsQuery = useQuery({
    queryKey: ['crm', 'meta', 'adsets'],
    queryFn: crmApi.listMetaAdSets,
    enabled: levelTab === 'adsets',
  });
  const adsQuery = useQuery({
    queryKey: ['crm', 'meta', 'ads'],
    queryFn: crmApi.listMetaAds,
    enabled: levelTab === 'ads',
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
  const primaryActId = adConnections[0]?.ad_account_id || '';

  const syncMutation = useMutation({
    mutationFn: async () => {
      await Promise.all(adConnections.map((c) => crmApi.syncMetaInsights(c.id)));
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'insights'] }),
  });

  const updateCampaignMutation = useMutation({
    mutationFn: ({ metaCampaignId, payload }) => crmApi.updateMetaCampaign(metaCampaignId, payload),
    onSuccess: () => {
      toast.success('Updated on Meta.');
      setEditingBudgetId(null);
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
    onError: (err) => showMetaErrorToast(err, 'Could not update.'),
  });

  const duplicateMutation = useMutation({
    mutationFn: (metaCampaignId) => crmApi.duplicateMetaCampaign(metaCampaignId),
    onSuccess: () => {
      toast.success('Campaign duplicated (PAUSED).');
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
    onError: (err) => showMetaErrorToast(err, 'Could not duplicate campaign.'),
  });

  const summary = summaryQuery.data || {};
  const managedList = managedQuery.data?.campaigns || [];
  const failedManaged = useMemo(() => managedList.filter((m) => m.status === 'FAILED'), [managedList]);
  const tosFailure = useMemo(
    () => failedManaged.find((m) => isLeadAdsTosError(m.error_message)),
    [failedManaged]
  );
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

  const adSets = adSetsQuery.data?.adsets || [];
  const ads = adsQuery.data?.ads || [];

  return (
    <div className="space-y-6">
      <MetaDevBanner />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.75rem)] flex items-center gap-2">
            <MegaphoneIcon className="w-6 h-6 text-[var(--accent-primary)]" />
            Meta Ads Manager
            <UnderDevBadge />
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Campaigns, Ad Sets &amp; Ads — manage spend, pause/resume, or jump straight to Meta Ads Manager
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
                className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowPathIcon className={`w-4 h-4 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
                Sync
              </button>
              <a
                href={getMetaCampaignUrl(primaryActId)}
                target="_blank"
                rel="noreferrer"
                className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5"
              >
                Open in Meta <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
              </a>
              <Link
                to="/crm/ads/meta/campaigns/new"
                className="min-h-[38px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <PlusIcon className="w-4 h-4" />
                Campaign Studio
              </Link>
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
              Lead Forms &amp; Webhooks already work. To launch paid ads and track spend, create a free Ad Account with a payment method in Meta Business and reconnect.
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

      {/* Lead Ads TOS Warning if any launch failed due to Terms */}
      {tosFailure && <MetaLeadTosAlert message={tosFailure.error_message} />}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: `${days}D Ad Spend`, value: `₹${Number(summary.total_spend || 0).toLocaleString('en-IN')}` },
          { label: 'Total Leads', value: String(summary.total_leads || 0) },
          { label: 'Avg Cost / Lead', value: `₹${Number(summary.cost_per_lead || 0).toLocaleString('en-IN')}` },
          { label: 'Attributed ROAS', value: `${Number(summary.roas || 0).toFixed(2)}x` },
        ].map((item) => (
          <div key={item.label} className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{item.label}</div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-[var(--text-primary)] mt-1">{item.value}</div>
          </div>
        ))}
      </div>

      {/* Failed / Rejected Draft Launches (so errors never vanish silently) */}
      {failedManaged.length > 0 && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-[var(--text-primary)]">
                Blocked Launches ({failedManaged.length})
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                These campaigns were rolled back by Meta before spending ₹0. Fix the issue below and relaunch.
              </p>
            </div>
            <Link
              to="/crm/ads/meta/campaigns/new"
              className="min-h-[36px] px-3 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-semibold inline-flex items-center"
            >
              Retry in Studio
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {failedManaged.slice(0, 5).map((m) => (
              <div key={m.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--text-primary)] truncate">
                    {m.name} <span className="font-mono text-[11px] text-[var(--text-muted)]">· ₹{Number(m.daily_budget || 0).toLocaleString('en-IN')}/day</span>
                  </div>
                  <div className="text-[11px] text-[var(--status-danger)] mt-0.5">
                    {m.error_message || 'Meta rejected this campaign creation.'}
                  </div>
                </div>
                {isLeadAdsTosError(m.error_message) && (
                  <a
                    href={META_LEAD_ADS_TOS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[36px] px-3 rounded-lg bg-[#1877F2] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <span>Accept Lead Ads Terms</span>
                    <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3-Tab Hierarchy Grid */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-0.5">
            {LEVEL_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLevelTab(t.id)}
                className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  levelTab === t.id
                    ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {levelTab === 'campaigns' && (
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
          )}
        </div>

        {levelTab === 'campaigns' && (
          campaignsQuery.isLoading ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">Loading campaigns...</div>
          ) : campaigns.length === 0 ? (
            <div className="p-10 text-center text-xs text-[var(--text-muted)]">
              No campaigns synced yet. Open <strong className="text-[var(--text-primary)]">Campaign Studio</strong> to launch your first ad safely.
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
                    <th className="py-3 px-4 text-right">Actions</th>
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
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${mgd.status === 'ACTIVE' ? 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]' : 'bg-[var(--bg-primary)] text-[var(--text-muted)] border-[var(--border-subtle)]'}`}>
                                  {mgd.status}
                                </span>
                                {editingBudgetId === c.meta_campaign_id ? (
                                  <span className="inline-flex items-center gap-1">
                                    <input type="number" value={budgetDraft} onChange={(e) => setBudgetDraft(e.target.value)} className="w-20 px-1.5 py-0.5 rounded border border-[var(--border-default)] bg-[var(--bg-primary)] font-mono" />
                                    <button type="button" onClick={() => updateCampaignMutation.mutate({ metaCampaignId: c.meta_campaign_id, payload: { daily_budget: budgetDraft } })} className="text-[11px] font-bold text-[var(--accent-primary)] cursor-pointer">Save</button>
                                  </span>
                                ) : (
                                  <button type="button" onClick={() => { setEditingBudgetId(c.meta_campaign_id); setBudgetDraft(String(mgd.daily_budget)); }} className="font-mono text-[11px] text-[var(--text-secondary)] hover:underline cursor-pointer">
                                    ₹{Number(mgd.daily_budget).toLocaleString('en-IN')}/d
                                  </button>
                                )}
                              </div>
                            ) : <span className="text-[11px] text-[var(--text-muted)]">External</span>}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">₹{Number(c.spend).toLocaleString('en-IN')}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">{Number(c.ctr).toFixed(2)}%</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-bold">{c.leads_count}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">₹{Number(c.cost_per_lead).toLocaleString('en-IN')}</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {mgd && (
                                <>
                                  <button type="button" onClick={() => updateCampaignMutation.mutate({ metaCampaignId: c.meta_campaign_id, payload: { status: mgd.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE' } })} className="min-h-[30px] px-2 rounded-lg border border-[var(--border-default)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer">
                                    {mgd.status === 'ACTIVE' ? <PauseIcon className="w-3.5 h-3.5" /> : <PlayIcon className="w-3.5 h-3.5" />}
                                    {mgd.status === 'ACTIVE' ? 'Pause' : 'Resume'}
                                  </button>
                                  <button type="button" onClick={() => duplicateMutation.mutate(c.meta_campaign_id)} className="min-h-[30px] px-2 rounded-lg border border-[var(--border-default)] text-[11px] font-semibold inline-flex items-center cursor-pointer" title="Duplicate">
                                    <DocumentDuplicateIcon className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                              <a href={getMetaCampaignUrl(mgd?.ad_account_id || primaryActId, c.meta_campaign_id)} target="_blank" rel="noreferrer" className="min-h-[30px] px-2 rounded-lg border border-[var(--border-default)] text-[11px] font-semibold inline-flex items-center gap-1" title="Open in Meta Ads Manager">
                                <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-[var(--bg-primary)]/60">
                            <td colSpan={7} className="px-6 py-3">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">Ad / Creative Breakdown</div>
                              {adInsightsQuery.isLoading ? (
                                <span className="text-xs text-[var(--text-muted)]">Loading ads...</span>
                              ) : (adInsightsQuery.data?.ads || []).length === 0 ? (
                                <span className="text-xs text-[var(--text-muted)]">No ad-level insights yet.</span>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                  {(adInsightsQuery.data?.ads || []).map((ad) => (
                                    <div key={ad.ad_id} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs flex items-center justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="font-semibold text-[var(--text-primary)] truncate">{ad.ad_name}</div>
                                        <div className="font-mono text-[11px] text-[var(--text-secondary)]">₹{Number(ad.spend || 0).toLocaleString('en-IN')} · {ad.clicks || 0} clicks</div>
                                      </div>
                                      <a href={getMetaAdUrl(primaryActId, ad.ad_id)} target="_blank" rel="noreferrer" className="shrink-0 p-1.5 rounded-lg border border-[var(--border-default)]" title="Open Ad in Meta">
                                        <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                                      </a>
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
          )
        )}

        {levelTab === 'adsets' && (
          adSetsQuery.isLoading ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">Loading Ad Sets...</div>
          ) : adSets.length === 0 ? (
            <div className="p-10 text-center text-xs text-[var(--text-muted)]">No Ad Sets found on this Ad Account yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-primary)] text-[var(--text-muted)] uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Ad Set Name</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Goal</th>
                    <th className="py-3 px-4 text-right">Daily Budget</th>
                    <th className="py-3 px-4 text-right">Open in Meta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {adSets.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">{a.name}</td>
                      <td className="py-3 px-4">{a.effective_status || a.status}</td>
                      <td className="py-3 px-4 font-mono text-[var(--text-secondary)]">{a.optimization_goal}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{a.daily_budget ? `₹${(Number(a.daily_budget) / 100).toLocaleString('en-IN')}` : 'CBO'}</td>
                      <td className="py-3 px-4 text-right">
                        <a href={getMetaAdSetUrl(adSetsQuery.data?.ad_account_id || primaryActId, a.id)} target="_blank" rel="noreferrer" className="min-h-[30px] px-2.5 rounded-lg border border-[var(--border-default)] inline-flex items-center gap-1 text-[11px] font-semibold">
                          Meta <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {levelTab === 'ads' && (
          adsQuery.isLoading ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">Loading Ads &amp; Creatives...</div>
          ) : ads.length === 0 ? (
            <div className="p-10 text-center text-xs text-[var(--text-muted)]">No Ads found on this Ad Account yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-primary)] text-[var(--text-muted)] uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Ad &amp; Creative</th>
                    <th className="py-3 px-4">Headline</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Open in Meta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {ads.map((ad) => (
                    <tr key={ad.id}>
                      <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">{ad.name}</td>
                      <td className="py-3 px-4 text-[var(--text-secondary)] truncate max-w-[260px]">{ad.creative?.title || ad.creative?.body || '—'}</td>
                      <td className="py-3 px-4">{ad.effective_status || ad.status}</td>
                      <td className="py-3 px-4 text-right">
                        <a href={getMetaAdUrl(adsQuery.data?.ad_account_id || primaryActId, ad.id)} target="_blank" rel="noreferrer" className="min-h-[30px] px-2.5 rounded-lg border border-[var(--border-default)] inline-flex items-center gap-1 text-[11px] font-semibold">
                          Meta <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
    </div>
  );
}
