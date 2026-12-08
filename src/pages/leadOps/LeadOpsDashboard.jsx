import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  ArrowRightIcon,
  CheckBadgeIcon,
  PencilSquareIcon,
  PhoneArrowUpRightIcon,
  PlusIcon,
  SparklesIcon,
  TrashIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import { leadOpsApi } from '../../api/leadOps';
import { CardGridSkeleton, ListRowSkeleton } from '../../components/common/Skeletons';
import EmptyState from '../../components/common/EmptyState';
import {
  AppleModal,
  DoubleBezelCard,
  EyebrowTag,
  ManagerLockBadge,
  PillCtaButton,
  ProgressRing,
  ScaleProgressBar,
} from './LeadOpsShared';
import LeadMetricLeadsModal from './LeadMetricLeadsModal';

const unwrapList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
};

export default function LeadOpsDashboard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showNewCampaign, setShowNewCampaign] = useState(false);
  const [selectedMetric, setSelectedMetric] = useState(null);
  const [campaignForm, setCampaignForm] = useState({
    group: '',
    name: '',
    description: '',
    target_cold_calls: '',
    target_approvals: '',
    status: 'active',
  });

  const { data: campaignsRaw, isLoading: campaignsLoading } = useQuery({
    queryKey: ['lead-ops-campaigns'],
    queryFn: () => leadOpsApi.getCampaigns().then((r) => r.data),
  });

  const { data: groupsRaw, isLoading: groupsLoading } = useQuery({
    queryKey: ['lead-ops-groups'],
    queryFn: () => leadOpsApi.getGroups().then((r) => r.data),
  });

  const campaigns = useMemo(() => unwrapList(campaignsRaw), [campaignsRaw]);
  const groups = useMemo(() => unwrapList(groupsRaw), [groupsRaw]);

  const aggregate = useMemo(() => {
    const active = campaigns.filter((c) => c.status === 'active');
    const source = active.length > 0 ? active : campaigns;
    const callsDone = source.reduce((acc, c) => acc + (Number(c.calls_done) || 0), 0);
    const targetCalls = source.reduce((acc, c) => acc + (Number(c.target_cold_calls) || 0), 0);
    const approvalsDone = source.reduce((acc, c) => acc + (Number(c.approvals_done) || 0), 0);
    const targetApprovals = source.reduce((acc, c) => acc + (Number(c.target_approvals) || 0), 0);
    const stagesCompleted = source.reduce((acc, c) => acc + (Number(c.completed_leads_count) || 0), 0);
    const totalLeads = source.reduce((acc, c) => acc + (Number(c.total_leads) || 0), 0);
    const conversionPct = callsDone > 0 ? Math.round((approvalsDone / callsDone) * 100) : 0;

    return {
      activeCount: active.length,
      callsDone,
      targetCalls,
      approvalsDone,
      targetApprovals,
      stagesCompleted,
      totalLeads,
      conversionPct,
      campaignIds: source.map((campaign) => campaign.id),
    };
  }, [campaigns]);

  const [editingCampaign, setEditingCampaign] = useState(null);

  const createCampaignMutation = useMutation({
    mutationFn: (payload) =>
      editingCampaign
        ? leadOpsApi.updateCampaign(editingCampaign.id, payload).then((r) => r.data)
        : leadOpsApi.createCampaign(payload).then((r) => r.data),
    onSuccess: (saved) => {
      toast.success(
        editingCampaign ? `Campaign "${saved.name}" updated` : `Campaign "${saved.name}" created`
      );
      queryClient.invalidateQueries({ queryKey: ['lead-ops-campaigns'] });
      const wasCreate = !editingCampaign;
      setShowNewCampaign(false);
      setEditingCampaign(null);
      setCampaignForm({
        group: '',
        name: '',
        description: '',
        target_cold_calls: '',
        target_approvals: '',
        status: 'active',
      });
      if (wasCreate && saved?.id) {
        navigate(`/lead-ops/campaigns/${saved.id}`);
      }
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || err?.response?.data?.error || 'Failed to save campaign');
    },
  });

  const deleteCampaignMutation = useMutation({
    mutationFn: (id) => leadOpsApi.deleteCampaign(id),
    onSuccess: () => {
      toast.success('Campaign deleted');
      queryClient.invalidateQueries({ queryKey: ['lead-ops-campaigns'] });
    },
    onError: (err) => {
      toast.error(err?.response?.data?.detail || err?.response?.data?.error || 'Could not delete campaign');
    },
  });

  const openEditCampaign = (e, camp) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingCampaign(camp);
    setCampaignForm({
      group: camp.group,
      name: camp.name || '',
      description: camp.description || '',
      target_cold_calls: camp.target_cold_calls ?? '',
      target_approvals: camp.target_approvals ?? '',
      status: camp.status || 'active',
    });
    setShowNewCampaign(true);
  };

  const handleCreateCampaign = (e) => {
    e.preventDefault();
    if (!campaignForm.group || !campaignForm.name.trim()) {
      toast.warning('Select a group and enter a campaign name.');
      return;
    }
    createCampaignMutation.mutate({
      ...campaignForm,
      target_cold_calls: Number(campaignForm.target_cold_calls) || 0,
      target_approvals: Number(campaignForm.target_approvals) || 0,
    });
  };

  const isLoading = campaignsLoading || groupsLoading;

  return (
    <div className="min-h-[100dvh] p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <EyebrowTag>
            <PhoneArrowUpRightIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lead Operations</span>
          </EyebrowTag>
          <h1
            className="font-['Outfit'] font-bold tracking-[-0.02em] text-[var(--text-primary)] mt-2"
            style={{ fontSize: 'clamp(1.35rem, 2.2vw, 2rem)' }}
          >
            Pipeline &amp; Group Command
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Track department cold-call velocity, approval gates, and post-approval stage execution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/lead-ops/groups"
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-full text-sm font-medium border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <UserGroupIcon className="w-4 h-4" aria-hidden="true" />
            <span>Employee Groups</span>
          </Link>
          <PillCtaButton
            icon={PlusIcon}
            onClick={() => setShowNewCampaign(true)}
            disabled={groups.length === 0}
          >
            New Campaign
          </PillCtaButton>
        </div>
      </header>

      {isLoading ? (
        <div className="space-y-6">
          <CardGridSkeleton count={4} columns="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4" />
          <ListRowSkeleton rows={4} />
        </div>
      ) : (
        <>
          {/* Asymmetrical Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
            {/* Hero Funnel Card (8 cols) */}
            <DoubleBezelCard className="lg:col-span-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[var(--border-subtle)]">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--text-muted)]">
                    Active Pipeline Targets
                  </span>
                  <h2 className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)] mt-0.5">
                    Campaign Target Velocity
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <SparklesIcon className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span className="tabular-nums">{aggregate.activeCount} Active Campaigns</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6" aria-live="polite">
                <ProgressRing
                  value={aggregate.callsDone}
                  target={aggregate.targetCalls}
                  label="Unique Cold Calls"
                  sublabel={`${aggregate.totalLeads} total leads queued`}
                  tone="accent"
                />
                <ProgressRing
                  value={aggregate.approvalsDone}
                  target={aggregate.targetApprovals}
                  label="Approvals Unlocked"
                  sublabel={`${aggregate.conversionPct}% call-to-approval quality`}
                  tone={aggregate.approvalsDone >= aggregate.targetApprovals ? 'success' : 'warning'}
                />
              </div>

              {/* Milestone Strip */}
              <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { id: 'total', label: 'Total Leads', val: aggregate.totalLeads, tip: 'Unique leads queued across active campaigns.' },
                  { id: 'called', label: 'Unique Called', val: aggregate.callsDone, tip: 'Unique leads with at least one logged call attempt (excludes repeat dial counts).' },
                  { id: 'approved', label: 'Approved', val: aggregate.approvalsDone, tip: 'Unique leads approved by Manager/Coordinator for closing/CRM.' },
                  { id: 'closed', label: 'Closed / Done', val: aggregate.stagesCompleted, tip: 'Unique leads marked Completed after finishing stages.' },
                ].map((stat) => (
                  <button
                    key={stat.id}
                    type="button"
                    title={stat.tip}
                    disabled={aggregate.campaignIds.length === 0}
                    onClick={() => setSelectedMetric(stat.id)}
                    aria-label={`View ${stat.label} leads`}
                    className="rounded-xl bg-[var(--bg-elevated)]/60 border border-[var(--border-subtle)] px-3.5 py-2.5 text-left transition-colors hover:border-[var(--border-default)] hover:bg-[var(--bg-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <p className="text-[11px] text-[var(--text-muted)]">{stat.label}</p>
                    <p className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)] tabular-nums">
                      {stat.val}
                    </p>
                  </button>
                ))}
              </div>
            </DoubleBezelCard>

            {/* Group Health Summary (4 cols) */}
            <DoubleBezelCard className="lg:col-span-4">
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--text-muted)]">
                    Department Pods
                  </span>
                  <h2 className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)] mt-0.5">
                    Group Health
                  </h2>
                </div>
                <Link
                  to="/lead-ops/groups"
                  className="text-xs font-semibold text-[var(--accent-primary)] hover:underline min-h-[44px] inline-flex items-center"
                >
                  Manage
                </Link>
              </div>

              {groups.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-sm text-[var(--text-secondary)]">
                    No employee groups configured yet.
                  </p>
                  <Link
                    to="/lead-ops/groups"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-primary)] hover:underline min-h-[44px]"
                  >
                    <span>Set up first group</span>
                    <ArrowRightIcon className="w-4 h-4" />
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)] mt-2">
                  {groups.slice(0, 4).map((g) => (
                    <li key={g.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {g.name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] truncate">
                          {g.department_name || 'Department'} •{' '}
                          {g.coordinator_name ? `Coord: ${g.coordinator_name}` : 'No coordinator'}
                        </p>
                      </div>
                      <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-medium bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] tabular-nums">
                        {g.member_count ?? g.members_detail?.length ?? g.members?.length ?? 0} reps
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </DoubleBezelCard>
          </div>

          {/* Active Campaigns List */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)]">
                Campaign Workspaces
              </h2>
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                {campaigns.length} total
              </span>
            </div>

            {campaigns.length === 0 ? (
              <EmptyState
                title={groups.length === 0 ? 'Create an Employee Group first' : 'No campaigns created yet'}
                description={
                  groups.length === 0
                    ? 'Set up a department Employee Group with active employees and a coordinator before launching your first campaign.'
                    : 'Launch a campaign to upload CSV/Excel leads, distribute calls, and track approvals.'
                }
                action={
                  groups.length === 0
                    ? { label: 'Setup Employee Groups', onClick: () => navigate('/lead-ops/groups') }
                    : { label: 'Create First Campaign', icon: PlusIcon, onClick: () => setShowNewCampaign(true) }
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {campaigns.map((camp) => {
                  const callsDone = Number(camp.calls_done) || 0;
                  const targetCalls = Number(camp.target_cold_calls) || 0;
                  const approvalsDone = Number(camp.approvals_done) || 0;
                  const targetApprovals = Number(camp.target_approvals) || 0;

                  return (
                    <Link
                      key={camp.id}
                      to={`/lead-ops/campaigns/${camp.id}`}
                      className="group block rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-default)] hover:bg-[var(--bg-surface-hover)] p-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[11px] uppercase tracking-wider font-semibold text-[var(--text-muted)]">
                            {camp.group_name || 'Group'}
                          </span>
                          <h3 className="text-base font-bold font-['Outfit'] text-[var(--text-primary)] truncate mt-0.5 group-hover:text-[var(--accent-primary)] transition-colors">
                            {camp.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <ManagerLockBadge locked={camp.locked_by_manager} />
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium capitalize bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                            {camp.status}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 space-y-3">
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[var(--text-secondary)]">Cold Calls</span>
                            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                              {callsDone} / {targetCalls}
                            </span>
                          </div>
                          <ScaleProgressBar value={callsDone} target={targetCalls} tone="accent" />
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[var(--text-secondary)]">Approvals</span>
                            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                              {approvalsDone} / {targetApprovals}
                            </span>
                          </div>
                          <ScaleProgressBar
                            value={approvalsDone}
                            target={targetApprovals}
                            tone={approvalsDone >= targetApprovals ? 'success' : 'warning'}
                          />
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <CheckBadgeIcon className="w-4 h-4 text-[var(--status-success-text)]" aria-hidden="true" />
                          <span className="tabular-nums">{camp.total_leads || 0} leads</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => openEditCampaign(e, camp)}
                            aria-label={`Edit ${camp.name}`}
                            className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                          >
                            <PencilSquareIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (window.confirm(`Delete campaign "${camp.name}" and its leads?`)) {
                                deleteCampaignMutation.mutate(camp.id);
                              }
                            }}
                            aria-label={`Delete ${camp.name}`}
                            className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                          </button>
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] ml-1">
                            Open <ArrowRightIcon className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Create / Edit Campaign Modal */}
      <AppleModal
        isOpen={showNewCampaign}
        onClose={() => {
          setShowNewCampaign(false);
          setEditingCampaign(null);
        }}
        title={editingCampaign ? 'Edit Lead Campaign' : 'Create Lead Campaign'}
        subtitle="Set cold-call and approval targets for a department group."
        eyebrow={editingCampaign ? 'Edit Campaign' : 'New Campaign'}
        icon={SparklesIcon}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleCreateCampaign} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Employee Group *
                </label>
                <select
                  required
                  value={campaignForm.group}
                  onChange={(e) => setCampaignForm((p) => ({ ...p, group: e.target.value }))}
                  className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)]"
                >
                  <option value="">Select group...</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.department_name || 'Dept'})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Campaign Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Q4 Enterprise Outbound Sprint"
                  value={campaignForm.name}
                  onChange={(e) => setCampaignForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Cold Call Target
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="e.g., 150"
                    value={campaignForm.target_cold_calls}
                    onChange={(e) =>
                      setCampaignForm((p) => ({ ...p, target_cold_calls: e.target.value }))
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Approval Soft-Cap Target
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="e.g., 25"
                    value={campaignForm.target_approvals}
                    onChange={(e) =>
                      setCampaignForm((p) => ({ ...p, target_approvals: e.target.value }))
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)] tabular-nums"
                  />
                </div>
              </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Status
                  </label>
                  <select
                    value={campaignForm.status}
                    onChange={(e) => setCampaignForm((p) => ({ ...p, status: e.target.value }))}
                    className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)]"
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Description
                  </label>
                  <input
                    type="text"
                    value={campaignForm.description}
                    onChange={(e) => setCampaignForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Optional script focus..."
                    className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => {
                    setShowNewCampaign(false);
                    setEditingCampaign(null);
                  }}
                  className="min-h-[44px] px-4 rounded-xl border border-[var(--border-default)] text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createCampaignMutation.isPending}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] text-sm font-semibold shadow-sm transition-[background-color,transform,opacity] duration-100 active:scale-[0.97] cursor-pointer disabled:opacity-50"
                >
                  <SparklesIcon className="w-4 h-4" />
                  <span>
                    {createCampaignMutation.isPending
                      ? 'Saving...'
                      : editingCampaign
                        ? 'Save Changes'
                        : 'Launch Campaign'}
                  </span>
                </button>
              </div>
            </form>
      </AppleModal>
      {selectedMetric && (
            <LeadMetricLeadsModal
              metric={selectedMetric}
              campaignIds={aggregate.campaignIds}
              campaigns={campaigns}
              onClose={() => setSelectedMetric(null)}
            />
      )}
    </div>
  );
}
