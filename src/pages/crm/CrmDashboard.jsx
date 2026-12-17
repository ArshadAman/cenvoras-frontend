import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowPathIcon,
  ArrowTrendingUpIcon,
  BanknotesIcon,
  BriefcaseIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  QuestionMarkCircleIcon,
  TrophyIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { CRM_MOTION, TAP_FEEDBACK } from '../../styles/crmMotionTokens';
import CrmOnboardingWizard from './CrmOnboardingWizard';
import CrmPageHeader from '../../components/crm/CrmPageHeader';
import CrmTutorialModal from '../../components/crm/CrmTutorialModal';

const RANGES = [
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
  { id: 'all', label: 'All' },
];

function formatInr(val) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(val || 0));
}

export default function CrmDashboard() {
  const [range, setRange] = useState('30d');
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ['crm', 'settings'],
    queryFn: crmApi.getSettings,
    staleTime: 60_000,
  });

  const overviewQuery = useQuery({
    queryKey: ['crm', 'analytics', 'overview', range],
    queryFn: () => crmApi.getAnalyticsOverview(range, false),
    staleTime: 60_000,
    retry: 1,
  });

  const forecastQuery = useQuery({
    queryKey: ['crm', 'analytics', 'forecast'],
    queryFn: crmApi.getRevenueForecast,
    staleTime: 60_000,
    retry: 1,
  });

  const leaderboardQuery = useQuery({
    queryKey: ['crm', 'analytics', 'leaderboard', range],
    queryFn: () => crmApi.getRepLeaderboard(range),
    staleTime: 60_000,
    retry: 1,
  });

  if (settingsQuery.data && settingsQuery.data.onboarding_completed === false) {
    return (
      <CrmOnboardingWizard
        onCompleted={() => {
          queryClient.invalidateQueries({ queryKey: ['crm'] });
        }}
      />
    );
  }

  const [dispositionMode, setDispositionMode] = useState('attempts');
  const pipeline = overviewQuery.data?.pipeline || {};
  const billing = overviewQuery.data?.agency_billing || {};
  const funnel = overviewQuery.data?.stage_funnel || [];
  const callDispositions = overviewQuery.data?.call_dispositions || [];
  const uniqueLeadDispositions = overviewQuery.data?.unique_lead_dispositions || [];
  const metricDefs = overviewQuery.data?.metric_definitions || {};
  const dispositions = dispositionMode === 'unique' ? uniqueLeadDispositions : callDispositions;
  const metaRoi = overviewQuery.data?.meta_ads_roi || {};
  const forecast = forecastQuery.data || {};
  const leaderboard = leaderboardQuery.data?.leaderboard || [];

  if (overviewQuery.isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-12 w-72 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 h-64 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]" />
          <div className="lg:col-span-5 h-64 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <CrmPageHeader
        title="CRM Smart Dashboard"
        subtitle="Live pipeline health, ML revenue forecast, cold-call outcomes & agency billing"
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)]">
              {RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRange(r.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    range === r.id
                      ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={() => queryClient.invalidateQueries({ queryKey: ['crm', 'analytics'] })}
              aria-label="Refresh dashboard"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowPathIcon className={`w-4 h-4 ${overviewQuery.isFetching ? 'animate-spin' : ''}`} />
            </motion.button>
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={() => setTutorialOpen(true)}
              aria-label="Open CRM interactive walkthrough"
              title="CRM Walkthrough Guide"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 transition-colors cursor-pointer"
            >
              <QuestionMarkCircleIcon className="w-5 h-5" />
            </motion.button>
          </div>
        }
      />

      <CrmTutorialModal isOpen={tutorialOpen} onClose={() => setTutorialOpen(false)} />

      {/* KPI Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={CRM_MOTION.standard}
          className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1" title={metricDefs.open_pipeline?.rule || 'SUM(value) of open deals in selected window'}>
              Open Pipeline
              <InformationCircleIcon className="w-3.5 h-3.5 opacity-70" />
            </span>
            <Link to="/crm/deals" aria-label="Open Deals Pipeline">
              <BriefcaseIcon className="w-4 h-4 text-[var(--accent-primary)]" />
            </Link>
          </div>
          <div className="mt-2 font-mono font-tabular font-extrabold text-[clamp(1.4rem,2.4vw,2rem)] text-[var(--text-primary)]">
            {formatInr(pipeline.open_value)}
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span title={metricDefs.weighted_pipeline?.rule || 'Weighted by stage win_probability'}>
              Weighted: <span className="font-semibold text-[var(--text-primary)]">{formatInr(pipeline.weighted_value)}</span> · {pipeline.open_count || 0} deals
            </span>
            <Link to="/crm/deals" className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">
              Drill down
            </Link>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...CRM_MOTION.standard, delay: 0.04 }}
          className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Closed Won</span>
            <ArrowTrendingUpIcon className="w-4 h-4 text-[var(--status-success)]" />
          </div>
          <div className="mt-2 font-mono font-tabular font-extrabold text-[clamp(1.4rem,2.4vw,2rem)] text-[var(--text-primary)]">
            {formatInr(pipeline.won_value)}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            Win Rate: <span className="font-semibold text-[var(--status-success)]">{pipeline.win_rate_pct || 0}%</span> · {pipeline.won_count || 0} won
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...CRM_MOTION.standard, delay: 0.08 }}
          className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Agency Collections</span>
            <BanknotesIcon className="w-4 h-4 text-[var(--accent-primary)]" />
          </div>
          <div className="mt-2 font-mono font-tabular font-extrabold text-[clamp(1.4rem,2.4vw,2rem)] text-[var(--text-primary)]">
            {formatInr(billing.paid_total)}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            Outstanding: <span className="font-semibold text-[var(--text-primary)]">{formatInr(billing.outstanding_total)}</span> · {billing.accepted_quotes || 0}/{billing.total_quotes || 0} quotes
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...CRM_MOTION.standard, delay: 0.12 }}
          className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        >
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Rotting Deals</span>
            <ExclamationTriangleIcon className="w-4 h-4 text-[var(--status-warning)]" />
          </div>
          <div className="mt-2 font-mono font-tabular font-extrabold text-[clamp(1.4rem,2.4vw,2rem)] text-[var(--text-primary)]">
            {pipeline.rotten_count || 0}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            Open deals inactive beyond stage threshold
          </div>
        </motion.div>
      </div>

      {/* Meta Ads ROI Strip (only shown when Meta connection or attributed data exists) */}
      {(metaRoi.has_connection || metaRoi.has_data) && (
        <div className="p-4 sm:p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-bold bg-[#1877F2]/10 text-[#1877F2] shrink-0">
              Meta Ads ROI
            </span>
            <span className="text-xs text-[var(--text-muted)] truncate">
              {metaRoi.leads || 0} Meta leads
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6 text-xs">
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Ad Spend (30D)</div>
              <div className="font-mono font-tabular font-bold text-sm text-[var(--text-primary)]">{formatInr(metaRoi.spend)}</div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Won Pipeline</div>
              <div className="font-mono font-tabular font-bold text-sm text-[var(--text-primary)]">
                {formatInr(metaRoi.won_revenue)} <span className="text-[11px] text-[var(--status-success)]">({metaRoi.won_roas ?? 0}x)</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">Cash Collected</div>
              <div className="font-mono font-tabular font-bold text-sm text-[var(--text-primary)]">
                {formatInr(metaRoi.cash_collected)} <span className="text-[11px] text-[var(--accent-primary)]">({metaRoi.cash_roas ?? 0}x)</span>
              </div>
            </div>
            <div className="flex items-center sm:justify-end">
              <Link
                to="/crm/ads/meta/campaigns"
                className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs font-semibold text-[var(--accent-primary)] inline-flex items-center gap-1.5 hover:border-[var(--accent-primary)]/60 transition-colors"
              >
                <span>Open Meta Ads</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ML Forecast & Stage Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold">ML 3-Month Revenue Forecast</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Ridge trend + calibrated pipeline blend (no external AI keys)
              </p>
            </div>
            {forecast.backtest_accuracy_pct != null && (
              <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-[var(--status-success-bg)] text-[var(--status-success)]">
                {forecast.backtest_accuracy_pct}% Backtest Accuracy
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(forecast.forecasts || []).map((f) => (
              <div key={f.month_offset} className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]">
                <div className="text-[11px] font-mono text-[var(--text-muted)]">Month +{f.month_offset}</div>
                <div className="mt-1 font-mono font-tabular text-lg font-bold text-[var(--text-primary)]">
                  {formatInr(f.forecast_revenue)}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-1">
                  Pipeline: {formatInr(f.weighted_pipeline)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
          <h2 className="font-display text-base font-bold">Open Stage Funnel</h2>
          {funnel.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-6 text-center">No open deals in pipeline yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {funnel.map((s) => (
                <div key={s.stage_id} className="flex items-center justify-between text-xs py-2.5 first:pt-1 last:pb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color || '#3B82F6' }} />
                    <span className="font-semibold truncate">{s.stage_name}</span>
                  </div>
                  <div className="font-mono font-tabular text-right shrink-0">
                    <span className="font-bold">{s.count}</span> · {formatInr(s.total_value)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Rep Leaderboard & Call Dispositions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
          <div className="flex items-center gap-2">
            <TrophyIcon className="w-4 h-4 text-[var(--accent-primary)]" />
            <h2 className="font-display text-base font-bold">Rep Leaderboard</h2>
          </div>
          {leaderboard.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">No rep activity recorded in this window.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {leaderboard.slice(0, 8).map((rep, idx) => (
                <div key={rep.user_id} className="flex items-center justify-between py-2.5 first:pt-1 last:pb-1 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] font-mono font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{rep.name}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {rep.calls_made} calls ({rep.interested_rate_pct}% interested)
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono font-tabular shrink-0">
                    <div className="font-bold">{formatInr(rep.revenue_closed)}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{rep.deals_won} won</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold">Cold Call Dispositions</h2>
            <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px]">
              <button
                type="button"
                onClick={() => setDispositionMode('attempts')}
                className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                  dispositionMode === 'attempts'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Call Attempts
              </button>
              <button
                type="button"
                onClick={() => setDispositionMode('unique')}
                className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                  dispositionMode === 'unique'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Unique Leads
              </button>
            </div>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            {dispositionMode === 'unique'
              ? (metricDefs.unique_lead_dispositions?.rule || 'Each lead counted once under its latest call outcome.')
              : (metricDefs.call_dispositions?.rule || 'Counts every logged dial attempt in the selected window.')}
          </p>
          {dispositions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">No cold calls logged in this window.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)]">
              {dispositions.map((d) => (
                <Link
                  key={d.outcome}
                  to={d.outcome === 'callback' ? '/crm/tasks' : '/lead-ops/dashboard'}
                  className="flex items-center justify-between py-2.5 first:pt-1 last:pb-1 hover:text-[var(--accent-primary)] text-xs transition-colors"
                >
                  <span className="capitalize font-medium">{(d.outcome || 'unknown').replace('_', ' ')}</span>
                  <span className="font-mono font-bold">{d.count}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
