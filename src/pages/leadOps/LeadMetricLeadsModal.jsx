import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftIcon, ChartBarIcon, ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import { leadOpsApi } from '../../api/leadOps';
import EmptyState from '../../components/common/EmptyState';
import { AppleModal, CallOutcomeBadge, LeadStatusBadge } from './LeadOpsShared';

const METRICS = {
  total: { title: 'Total Leads', eyebrow: 'Pipeline metric' },
  called: { title: 'Unique Called', eyebrow: 'Pipeline metric' },
  approved: { title: 'Approved', eyebrow: 'Pipeline metric' },
  closed: { title: 'Closed / Done', eyebrow: 'Pipeline metric' },
};

const PAGE_SIZE = 15;

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
}

function LeadDetail({ lead, campaignName, onBack }) {
  const completedStages = (lead.stages || []).filter(
    (stage) => stage.status === 'completed' || stage.notes
  );

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-sm font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
      >
        <ArrowLeftIcon className="h-4 w-4" aria-hidden="true" />
        Back to leads
      </button>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold font-['Outfit'] text-[var(--text-primary)]">
              {lead.name}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {[lead.company, campaignName].filter(Boolean).join(' · ') || 'No company or campaign name'}
            </p>
          </div>
          <LeadStatusBadge status={lead.status} />
        </div>

        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Phone</dt>
            <dd className="mt-0.5 text-[var(--text-primary)]">{lead.phone || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Email</dt>
            <dd className="mt-0.5 break-all text-[var(--text-primary)]">{lead.email || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Latest call outcome</dt>
            <dd className="mt-1">
              {lead.latest_call_outcome ? <CallOutcomeBadge outcome={lead.latest_call_outcome} /> : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Last called</dt>
            <dd className="mt-0.5 text-[var(--text-primary)]">{formatDate(lead.called_at) || '—'}</dd>
          </div>
        </dl>

        {lead.call_notes && (
          <div className="border-t border-[var(--border-subtle)] pt-3">
            <h4 className="text-xs font-semibold text-[var(--text-secondary)]">Latest call notes</h4>
            <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--text-primary)]">{lead.call_notes}</p>
          </div>
        )}
      </section>

      {completedStages.length > 0 && (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Stage progress and notes
          </h4>
          {completedStages.map((stage) => (
            <div
              key={stage.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text-primary)]">{stage.stage_name}</span>
                <span className="text-xs text-[var(--text-muted)]">{formatDate(stage.completed_at)}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--text-secondary)]">
                {stage.notes || 'No notes recorded.'}
              </p>
            </div>
          ))}
        </section>
      )}

      {(lead.call_logs || []).length > 0 && (
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Call history
          </h4>
          {lead.call_logs.map((call) => (
            <div
              key={call.id}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CallOutcomeBadge outcome={call.outcome} />
                <span className="text-xs text-[var(--text-muted)]">{formatDate(call.called_at)}</span>
              </div>
              {call.notes && (
                <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--text-secondary)]">{call.notes}</p>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

export default function LeadMetricLeadsModal({
  metric,
  campaignIds = [],
  campaigns = [],
  onClose,
}) {
  const [page, setPage] = useState(1);
  const [selectedLeadId, setSelectedLeadId] = useState(null);
  const metricInfo = METRICS[metric];
  const campaignIdsKey = useMemo(
    () => [...campaignIds].sort().join(','),
    [campaignIds]
  );
  const campaignNameById = useMemo(
    () => Object.fromEntries(campaigns.map((campaign) => [campaign.id, campaign.name])),
    [campaigns]
  );

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['lead-ops-metric-leads', metric, campaignIdsKey, page],
    queryFn: () =>
      leadOpsApi.getLeads({
        campaign_ids: campaignIdsKey,
        metric,
        page,
        page_size: PAGE_SIZE,
      }).then((response) => response.data),
    enabled: Boolean(metricInfo && campaignIdsKey),
  });

  if (!metricInfo) return null;

  const leads = Array.isArray(data?.results) ? data.results : [];
  const selectedLead = leads.find((lead) => lead.id === selectedLeadId);
  const pageCount = Math.max(Number(data?.total_pages) || 1, 1);
  const subtitle = data
    ? `${data.count} ${data.count === 1 ? 'lead' : 'leads'} · Page ${data.current_page} of ${pageCount}`
    : 'Browse matching leads and inspect their details.';
  const errorDetail = error?.response?.data?.detail;
  const errorMessage = typeof errorDetail === 'string' ? errorDetail : error?.message;

  return (
    <AppleModal
      isOpen
      onClose={onClose}
      title={metricInfo.title}
      subtitle={subtitle}
      eyebrow={metricInfo.eyebrow}
      icon={ChartBarIcon}
      maxWidth="max-w-3xl"
    >
      {selectedLead ? (
        <LeadDetail
          lead={selectedLead}
          campaignName={campaignNameById[selectedLead.campaign]}
          onBack={() => setSelectedLeadId(null)}
        />
      ) : (
        <>
          {isLoading && (
            <div className="space-y-3" role="status" aria-label="Loading leads">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-[68px] animate-pulse motion-reduce:animate-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                />
              ))}
            </div>
          )}

          {isError && (
            <div role="alert" className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4">
              <p className="text-sm font-semibold text-[var(--status-danger-text)]">
                Could not load leads. {errorMessage || ''}
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                className="mt-3 min-h-[44px] rounded-xl border border-[var(--status-danger-border)] px-4 text-sm font-semibold text-[var(--status-danger-text)]"
              >
                Try again
              </button>
            </div>
          )}

          {!isLoading && !isError && leads.length === 0 && (
            <EmptyState
              title={`No ${metricInfo.title.toLowerCase()} leads`}
              description="There are no matching leads in the campaigns currently included in this dashboard."
            />
          )}

          {!isLoading && !isError && leads.length > 0 && (
            <div className="space-y-2">
              {leads.map((lead) => (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => setSelectedLeadId(lead.id)}
                  aria-label={`View details for ${lead.name}`}
                  className="flex min-h-[64px] w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-4 py-3 text-left transition-colors hover:border-[var(--border-default)] hover:bg-[var(--bg-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[var(--text-primary)]">
                      {lead.name}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-[var(--text-secondary)]">
                      {[lead.company, campaignNameById[lead.campaign]].filter(Boolean).join(' · ') || 'No company or campaign name'}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <LeadStatusBadge status={lead.status} />
                    <ChevronRightIcon className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          )}

          {data && data.count > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs text-[var(--text-secondary)]">
              <span>
                Showing {leads.length} of {data.count} leads
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!data.previous}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-default)] px-3 font-semibold hover:bg-[var(--bg-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={!data.next}
                  onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[var(--border-default)] px-3 font-semibold hover:bg-[var(--bg-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRightIcon className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </AppleModal>
  );
}
