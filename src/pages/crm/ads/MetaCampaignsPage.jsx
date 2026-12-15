import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowPathIcon, MegaphoneIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../../api/crm';
import MetaDevBanner, { UnderDevBadge } from '../../../components/crm/MetaDevBanner';

const RANGES = [7, 30, 90];

export default function MetaCampaignsPage() {
  const queryClient = useQueryClient();
  const [days, setDays] = useState(30);
  const [sortBy, setSortBy] = useState('spend');

  const summaryQuery = useQuery({
    queryKey: ['crm', 'meta', 'insights', days],
    queryFn: () => crmApi.getMetaInsightsSummary(days),
  });
  const campaignsQuery = useQuery({
    queryKey: ['crm', 'meta', 'insights', 'campaigns', days],
    queryFn: () => crmApi.getMetaCampaignInsights(days),
  });
  const connectionsQuery = useQuery({
    queryKey: ['crm', 'meta', 'connections'],
    queryFn: crmApi.listMetaConnections,
  });

  const connections = (connectionsQuery.data?.results || connectionsQuery.data || []).filter(
    (c) => c.status === 'active' && c.ad_account_id
  );

  const syncMutation = useMutation({
    mutationFn: async () => {
      await Promise.all(connections.map((c) => crmApi.syncMetaInsights(c.id)));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'insights'] });
    },
  });

  const summary = summaryQuery.data || {};
  const campaigns = useMemo(() => {
    const raw = campaignsQuery.data?.campaigns || [];
    return [...raw].sort((a, b) => Number(b[sortBy] || 0) - Number(a[sortBy] || 0));
  }, [campaignsQuery.data, sortBy]);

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
            Live spend, CTR, cost per lead, and attributed closed-won revenue across connected Ad Accounts
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
          {connections.length > 0 && (
            <button
              type="button"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--bg-primary)] disabled:opacity-60"
            >
              <ArrowPathIcon className={`w-4 h-4 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
              Sync Spend
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip — Flat Single-Border Surfaces */}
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

      {/* Campaign Breakdown Table */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Campaign Breakdown ({campaigns.length})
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
            No campaign insights synced for the last {days} days yet. Click <strong className="text-[var(--text-primary)]">Sync Spend</strong> once your Ad Account is active.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--bg-primary)] text-[var(--text-muted)] uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4 text-right">Spend</th>
                  <th className="py-3 px-4 text-right">Impressions</th>
                  <th className="py-3 px-4 text-right">Clicks</th>
                  <th className="py-3 px-4 text-right">CTR</th>
                  <th className="py-3 px-4 text-right">Leads</th>
                  <th className="py-3 px-4 text-right">CPL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {campaigns.map((c) => (
                  <tr key={c.meta_campaign_id} className="hover:bg-[var(--bg-primary)]/40 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {c.meta_campaign_name}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                      ₹{Number(c.spend).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                      {Number(c.impressions).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--text-secondary)]">
                      {Number(c.clicks).toLocaleString('en-IN')}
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
