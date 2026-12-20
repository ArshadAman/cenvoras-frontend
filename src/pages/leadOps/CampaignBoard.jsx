import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ArrowsRightLeftIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CloudArrowDownIcon,
  CloudArrowUpIcon,
  Cog6ToothIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
  LockOpenIcon,
  MagnifyingGlassIcon,
  PhoneIcon,
  PlusIcon,
  ShieldCheckIcon,
  TrashIcon,
  UserGroupIcon,
  UserPlusIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';
import { leadOpsApi } from '../../api/leadOps';
import { crmApi } from '../../api/crm';
import { getUserRole } from '../../utils/auth';
import { getStaggerRowTransition, LEAD_OPS_SPRING } from '../../utils/motion';
import { ListRowSkeleton } from '../../components/common/Skeletons';
import EmptyState from '../../components/common/EmptyState';
import UploadLeadsModal from './UploadLeadsModal';
import LeadDetailDrawer from './LeadDetailDrawer';
import {
  AppleModal,
  CallOutcomeBadge,
  EyebrowTag,
  LeadStatusBadge,
  ManagerLockBadge,
  PillCtaButton,
  ScaleProgressBar,
} from './LeadOpsShared';

const unwrapList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
};

const OUTCOME_LABELS = {
  interested: 'Interested',
  callback: 'Callback',
  no_answer: 'No Answer',
  not_interested: 'Not Interested',
  wrong_number: 'Wrong Number',
};

const ACTION_TITLES = {
  stage_updated: 'Stage Updated',
  lead_approved: 'Lead Approved',
  lead_rejected: 'Lead Rejected',
  call_logged: 'Call Logged',
  lead_assigned: 'Leads Assigned',
  leads_imported: 'Leads Imported',
  lock_toggled: 'Lock Updated',
  manager_override: 'Manager Override',
  lead_updated: 'Lead Updated',
  lead_deleted: 'Lead Deleted',
  coordinator_assigned: 'Coordinator Updated',
};

function formatActivitySummary(log, memberNameById) {
  const d = log?.details || {};
  const leadPrefix = log?.lead_name ? `${log.lead_name} — ` : '';
  const resolveMember = (id) => (id && memberNameById[id]) || 'Team Member';

  switch (log?.action) {
    case 'stage_updated': {
      const stage = d.stage_name || 'Stage';
      const st = String(d.status || '').replace(/_/g, ' ');
      return `${leadPrefix}Marked "${stage}" as ${st || 'updated'}.`;
    }
    case 'lead_approved': {
      const closer = d.closer_id ? resolveMember(d.closer_id) : 'assigned caller';
      const capNote = d.soft_cap_warning ? ' (beyond target cap)' : '';
      return `${leadPrefix}Approved and assigned to ${closer}${capNote}.`;
    }
    case 'lead_rejected':
      return `${leadPrefix}Lead rejected.`;
    case 'call_logged': {
      const label = OUTCOME_LABELS[d.outcome] || String(d.outcome || '').replace(/_/g, ' ');
      return `${leadPrefix}Call outcome recorded: ${label || 'Logged'}.`;
    }
    case 'lead_assigned': {
      if (d.mode === 'auto_distribute') {
        const count = d.distributed_count ?? 0;
        const breakdown = Object.entries(d.assignments || {})
          .filter(([, n]) => Number(n) > 0)
          .map(([id, n]) => `${resolveMember(id)}: ${n}`)
          .join(', ');
        return `Auto-distributed ${count} ${count === 1 ? 'lead' : 'leads'}${breakdown ? ` (${breakdown})` : ''}.`;
      }
      const emp = d.employee_id ? resolveMember(d.employee_id) : 'team member';
      const count = d.assigned_count ?? d.count ?? 1;
      return `Assigned ${count} ${count === 1 ? 'lead' : 'leads'} to ${emp}.`;
    }
    case 'leads_imported':
      return `Imported ${d.created ?? 0} leads${d.skipped_duplicates ? ` (${d.skipped_duplicates} duplicates skipped)` : ''}.`;
    case 'lock_toggled':
      return `${leadPrefix}${d.locked_by_manager ? 'Locked by Manager (read-only for coordinators).' : 'Unlocked by Manager.'}`;
    case 'manager_override':
      return `${leadPrefix}Manager updated or overrode coordinator changes.`;
    case 'lead_deleted':
      return `Deleted lead${d.name ? ` "${d.name}"` : ''}.`;
    default: {
      const cleanEntries = Object.entries(d)
        .filter(([k, v]) => !k.endsWith('_id') && v !== null && v !== undefined && typeof v !== 'object')
        .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v).replace(/_/g, ' ')}`);
      return cleanEntries.length > 0 ? `${leadPrefix}${cleanEntries.join(' · ')}` : '';
    }
  }
}

const TABS = [
  { id: 'calls', label: 'Cold Call Queue' },
  { id: 'approvals', label: 'Approval Queue' },
  { id: 'stages', label: 'Stage Execution' },
  { id: 'closed', label: 'Closed Leads' },
  { id: 'activity', label: 'Activity & Overrides' },
];

export default function CampaignBoard() {
  const { id: campaignId } = useParams();
  const prefersReduced = useReducedMotion();
  const queryClient = useQueryClient();
  const role = getUserRole();
  const canManageLocks = ['admin', 'hr', 'manager'].includes(role);

  const [activeTab, setActiveTab] = useState('calls');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [callbackOnly, setCallbackOnly] = useState(false);
  const [callerFilter, setCallerFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [closedPage, setClosedPage] = useState(1);
  const [closedPageSize, setClosedPageSize] = useState(15);
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [bulkEmployeeId, setBulkEmployeeId] = useState('');
  const [closerSelection, setCloserSelection] = useState({});
  const [mobileStageFilter, setMobileStageFilter] = useState('all');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showAddLeadModal, setShowAddLeadModal] = useState(false);
  const [newLeadForm, setNewLeadForm] = useState({ name: '', phone: '', email: '', company: '', source: 'Manual' });
  const [showStagesModal, setShowStagesModal] = useState(false);
  const [stageDrafts, setStageDrafts] = useState([]);
  const [drawerLeadId, setDrawerLeadId] = useState(null);
  const [showWorkloadStrip, setShowWorkloadStrip] = useState(true);
  const [showManualDistModal, setShowManualDistModal] = useState(false);
  const [manualDistSource, setManualDistSource] = useState('unassigned');
  const [manualDistMode, setManualDistMode] = useState('split');
  const [manualSingleEmpId, setManualSingleEmpId] = useState('');
  const [manualSplitCounts, setManualSplitCounts] = useState({});
  const [sourceFilter, setSourceFilter] = useState('all');
  const [showMetaFetchModal, setShowMetaFetchModal] = useState(false);
  const [metaFetchForm, setMetaFetchForm] = useState({
    connection_id: '',
    form_id: '',
    days: 30,
    assignment_mode: 'round_robin',
    assign_to_employee_id: '',
  });

  const { data: campaign, isLoading: campLoading } = useQuery({
    queryKey: ['lead-ops-campaign', campaignId],
    queryFn: () => leadOpsApi.getCampaign(campaignId).then((r) => r.data),
    enabled: Boolean(campaignId),
  });

  const { data: callsRaw, isLoading: leadsLoading } = useQuery({
    queryKey: [
      'lead-ops-leads',
      campaignId,
      'calls',
      page,
      pageSize,
      search,
      statusFilter,
      callbackOnly,
      callerFilter,
      sourceFilter,
    ],
    queryFn: () =>
      leadOpsApi
        .getLeads({
          campaign: campaignId,
          page,
          page_size: pageSize,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter !== 'all' ? { status: statusFilter } : {}),
          ...(callbackOnly ? { outcome: 'callback' } : {}),
          ...(callerFilter ? { assigned_caller: callerFilter } : {}),
          ...(sourceFilter !== 'all' ? { source: sourceFilter } : {}),
        })
        .then((r) => r.data),
    enabled: Boolean(campaignId),
  });

  const metaConnectionsQuery = useQuery({
    queryKey: ['crm', 'meta', 'connections'],
    queryFn: crmApi.listMetaConnections,
    enabled: showMetaFetchModal,
  });
  const activeMetaConnections = (metaConnectionsQuery.data?.results || metaConnectionsQuery.data || []).filter(
    (c) => c.status === 'active'
  );
  const selectedMetaConnId = metaFetchForm.connection_id || activeMetaConnections[0]?.id || '';
  const metaFormsQuery = useQuery({
    queryKey: ['crm', 'meta', 'forms', selectedMetaConnId],
    queryFn: () => crmApi.getMetaConnectionForms(selectedMetaConnId),
    enabled: showMetaFetchModal && Boolean(selectedMetaConnId),
  });
  const fetchMetaLeadsMutation = useMutation({
    mutationFn: () =>
      leadOpsApi.fetchMetaLeads(campaignId, {
        connection_id: selectedMetaConnId,
        form_id: metaFetchForm.form_id || '',
        days: Number(metaFetchForm.days || 30),
        assignment_mode: metaFetchForm.assignment_mode,
        assign_to_employee_id:
          metaFetchForm.assignment_mode === 'specific_rep' ? metaFetchForm.assign_to_employee_id : '',
      }),
    onSuccess: () => {
      toast.success('Meta lead fetch queued! New leads will appear shortly.');
      setShowMetaFetchModal(false);
      queryClient.invalidateQueries({ queryKey: ['lead-ops-leads', campaignId] });
    },
    onError: (err) => toast.error(err?.response?.data?.error || 'Could not queue Meta lead fetch.'),
  });

  const { data: approvalsRaw } = useQuery({
    queryKey: ['lead-ops-leads', campaignId, 'approvals'],
    queryFn: () =>
      leadOpsApi
        .getLeads({ campaign: campaignId, status: 'pending_approval', page_size: 200 })
        .then((r) => r.data),
    enabled: Boolean(campaignId) && activeTab === 'approvals',
  });

  const { data: stagesRaw } = useQuery({
    queryKey: ['lead-ops-leads', campaignId, 'stages'],
    queryFn: () =>
      leadOpsApi
        .getLeads({ campaign: campaignId, status: 'approved,in_stages,completed', page_size: 200 })
        .then((r) => r.data),
    enabled: Boolean(campaignId) && activeTab === 'stages',
  });

  const {
    data: closedRaw,
    isLoading: closedLoading,
    isError: closedError,
    error: closedQueryError,
    refetch: refetchClosed,
  } = useQuery({
    queryKey: ['lead-ops-leads', campaignId, 'closed', closedPage, closedPageSize],
    queryFn: () =>
      leadOpsApi
        .getLeads({
          campaign: campaignId,
          status: 'completed',
          page: closedPage,
          page_size: closedPageSize,
        })
        .then((r) => r.data),
    enabled: Boolean(campaignId) && activeTab === 'closed',
  });

  const { data: stageTemplatesRaw } = useQuery({
    queryKey: ['lead-ops-stage-templates', campaignId],
    queryFn: () => leadOpsApi.getStageTemplates(campaignId).then((r) => r.data),
    enabled: Boolean(campaignId) && showStagesModal,
  });

  const { data: groupData } = useQuery({
    queryKey: ['lead-ops-group', campaign?.group],
    queryFn: () => leadOpsApi.getGroup(campaign.group).then((r) => r.data),
    enabled: Boolean(campaign?.group),
  });

  const { data: logsRaw } = useQuery({
    queryKey: ['lead-ops-campaign-logs', campaignId],
    queryFn: () => leadOpsApi.getCampaignActivityLogs(campaignId).then((r) => r.data),
    enabled: Boolean(campaignId) && activeTab === 'activity',
  });

  const { data: callerStats } = useQuery({
    queryKey: ['lead-ops-caller-stats', campaignId],
    queryFn: () => leadOpsApi.getCampaignCallerStats(campaignId).then((r) => r.data),
    enabled: Boolean(campaignId),
  });

  const leads = useMemo(() => unwrapList(callsRaw), [callsRaw]);
  const totalLeadsCount = callsRaw?.count ?? leads.length;
  const totalPages = callsRaw?.total_pages ?? 1;
  const approvalsQueueLeads = useMemo(() => unwrapList(approvalsRaw), [approvalsRaw]);
  const stageExecLeads = useMemo(() => unwrapList(stagesRaw), [stagesRaw]);
  const closedLeads = useMemo(() => unwrapList(closedRaw), [closedRaw]);
  const activityLogs = useMemo(() => unwrapList(logsRaw), [logsRaw]);
  const groupMembers = useMemo(
    () => (groupData?.members_detail || groupData?.member_details || []).filter((m) => m.status === 'active'),
    [groupData]
  );
  const memberNameById = useMemo(
    () => Object.fromEntries(groupMembers.map((m) => [m.id, m.full_name])),
    [groupMembers]
  );

  const callerStatsList = useMemo(() => callerStats?.callers || [], [callerStats]);
  const callerStatsById = useMemo(
    () => Object.fromEntries(callerStatsList.map((c) => [c.employee_id, c])),
    [callerStatsList]
  );
  const currentEmployeeId = callerStats?.current_employee_id || null;
  const canDistribute = callerStats?.can_distribute ?? canManageLocks;
  const unassignedColdCallCount = callerStats?.unassigned_cold_call_count ?? 0;

  const invalidateBoard = () => {
    queryClient.invalidateQueries({ queryKey: ['lead-ops-campaign', campaignId] });
    queryClient.invalidateQueries({ queryKey: ['lead-ops-leads', campaignId] });
    queryClient.invalidateQueries({ queryKey: ['lead-ops-campaign-logs', campaignId] });
    queryClient.invalidateQueries({ queryKey: ['lead-ops-caller-stats', campaignId] });
  };

  const createLeadMutation = useMutation({
    mutationFn: (payload) => leadOpsApi.createLead({ ...payload, campaign: campaignId }),
    onSuccess: () => {
      toast.success('Lead added to campaign');
      setShowAddLeadModal(false);
      setNewLeadForm({ name: '', phone: '', email: '', company: '', source: 'Manual' });
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || err?.response?.data?.error || 'Could not add lead'),
  });

  const saveStagesMutation = useMutation({
    mutationFn: (stages) => leadOpsApi.saveStageTemplates(campaignId, { stages }),
    onSuccess: () => {
      toast.success('Campaign stage template saved');
      setShowStagesModal(false);
      queryClient.invalidateQueries({ queryKey: ['lead-ops-stage-templates', campaignId] });
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || err?.response?.data?.error || 'Could not save stages'),
  });

  const reassignCloserMutation = useMutation({
    mutationFn: ({ leadId, closerId }) => leadOpsApi.reassignCloser(leadId, closerId),
    onSuccess: () => {
      toast.success('Closer reassigned');
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || err?.response?.data?.error || 'Could not reassign closer'),
  });

  const openStagesEditor = () => {
    const existing = unwrapList(stageTemplatesRaw);
    setStageDrafts(
      existing.length > 0
        ? existing.map((s, idx) => ({ name: s.name, order: idx + 1, is_required: s.is_required ?? true }))
        : [
            { name: 'Discovery / Follow-up', order: 1, is_required: true },
            { name: 'Proposal / Demo', order: 2, is_required: true },
            { name: 'Negotiation / Docs', order: 3, is_required: true },
            { name: 'Closed / Completed', order: 4, is_required: true },
          ]
    );
    setShowStagesModal(true);
  };

  const toggleCampaignLockMutation = useMutation({
    mutationFn: () => leadOpsApi.toggleCampaignLock(campaignId),
    onSuccess: () => {
      toast.success(campaign?.locked_by_manager ? 'Campaign unlocked' : 'Campaign locked by Manager');
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not toggle lock'),
  });

  const bulkAssignMutation = useMutation({
    mutationFn: () =>
      leadOpsApi.bulkAssignLeads({
        campaign_id: campaignId,
        lead_ids: selectedLeadIds,
        employee_id: bulkEmployeeId === 'unassigned' ? null : bulkEmployeeId,
        unassign: bulkEmployeeId === 'unassigned',
      }),
    onSuccess: () => {
      toast.success(
        bulkEmployeeId === 'unassigned'
          ? `Unassigned ${selectedLeadIds.length} leads`
          : `Assigned ${selectedLeadIds.length} leads`
      );
      setSelectedLeadIds([]);
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.error || err?.response?.data?.detail || 'Bulk assign failed'),
  });

  const inlineAssignMutation = useMutation({
    mutationFn: ({ leadId, employeeId }) =>
      leadOpsApi.bulkAssignLeads({
        campaign_id: campaignId,
        lead_ids: [leadId],
        employee_id: employeeId || null,
        unassign: !employeeId,
      }),
    onSuccess: (_res, vars) => {
      toast.success(vars.employeeId ? 'Lead assigned' : 'Lead unassigned');
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.error || err?.response?.data?.detail || 'Assignment failed'),
  });

  const manualDistributeMutation = useMutation({
    mutationFn: (payload) => leadOpsApi.manualDistributeLeads(campaignId, payload),
    onSuccess: (res) => {
      const count = res?.data?.distributed_count ?? 0;
      toast.success(`Manually distributed ${count} ${count === 1 ? 'lead' : 'leads'}`);
      setShowManualDistModal(false);
      setSelectedLeadIds([]);
      setManualSplitCounts({});
      setManualSingleEmpId('');
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.error || err?.response?.data?.detail || 'Manual distribute failed'),
  });

  const autoDistributeMutation = useMutation({
    mutationFn: () =>
      leadOpsApi.autoDistributeLeads({
        campaign_id: campaignId,
        lead_ids: selectedLeadIds.length > 0 ? selectedLeadIds : undefined,
      }),
    onSuccess: (res) => {
      toast.success(res?.data?.message || 'Leads distributed round-robin across active members');
      setSelectedLeadIds([]);
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Auto-distribute failed'),
  });

  const approveMutation = useMutation({
    mutationFn: ({ leadId, closerId }) =>
      leadOpsApi.approveLead(leadId, closerId ? { closer_id: closerId } : {}),
    onSuccess: () => {
      toast.success('Lead approved & stages initialized');
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not approve lead'),
  });

  const rejectMutation = useMutation({
    mutationFn: (leadId) => leadOpsApi.rejectLead(leadId, {}),
    onSuccess: () => {
      toast.info('Lead rejected');
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not reject lead'),
  });

  const updateStageMutation = useMutation({
    mutationFn: ({ leadId, stageId, status }) =>
      leadOpsApi.updateLeadStage(leadId, stageId, { status }),
    onSuccess: () => {
      toast.success('Stage updated');
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not update stage'),
  });

  const toggleLeadLockMutation = useMutation({
    mutationFn: (leadId) => leadOpsApi.toggleLeadLock(leadId),
    onSuccess: () => {
      toast.success('Lead lock updated');
      invalidateBoard();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not toggle lead lock'),
  });

  const filteredCallLeads = leads;

  const approvalLeads = approvalsQueueLeads;
  const stageLeads = stageExecLeads;
  const closedTotalCount = closedRaw?.count ?? 0;
  const closedTotalPages = Math.max(closedRaw?.total_pages ?? 1, 1);

  const currentDrawerIndex = filteredCallLeads.findIndex((l) => l.id === drawerLeadId);
  const hasNextLead = currentDrawerIndex >= 0 && currentDrawerIndex < filteredCallLeads.length - 1;
  const handleNextLead = () => {
    if (hasNextLead) {
      setDrawerLeadId(filteredCallLeads[currentDrawerIndex + 1].id);
    }
  };

  const callsDone = Number(campaign?.calls_done) || 0;
  const targetCalls = Number(campaign?.target_cold_calls) || 0;
  const approvalsDone = Number(campaign?.approvals_done) || 0;
  const targetApprovals = Number(campaign?.target_approvals) || 0;
  const softCapReached = approvalsDone >= targetApprovals;

  const toggleSelectLead = (id) => {
    setSelectedLeadIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllCalls = () => {
    if (selectedLeadIds.length === filteredCallLeads.length) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(filteredCallLeads.map((l) => l.id));
    }
  };

  const isLoading = campLoading || leadsLoading;

  return (
    <div className="min-h-[100dvh] p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <header className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to={role === 'employee' ? '/employee/portal' : '/lead-ops/dashboard'}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-2"
            >
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              <span>{role === 'employee' ? 'Back to Employee Portal' : 'Back to Dashboard'}</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <EyebrowTag>{campaign?.group_name || 'Campaign Workspace'}</EyebrowTag>
              <ManagerLockBadge locked={campaign?.locked_by_manager} />
            </div>
            <h1
              className="font-['Outfit'] font-bold tracking-[-0.02em] text-[var(--text-primary)] mt-2"
              style={{ fontSize: 'clamp(1.35rem, 2.2vw, 2rem)' }}
            >
              {campaign?.name || 'Campaign Board'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openStagesEditor}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
            >
              <Cog6ToothIcon className="w-4 h-4" />
              <span>Stages</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddLeadModal(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Add Lead</span>
            </button>

            {canManageLocks && campaign && (
              <button
                type="button"
                onClick={() => toggleCampaignLockMutation.mutate()}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
              >
                {campaign.locked_by_manager ? (
                  <>
                    <LockClosedIcon className="w-4 h-4 text-[var(--status-warning-text)]" />
                    <span>Unlock Campaign</span>
                  </>
                ) : (
                  <>
                    <LockOpenIcon className="w-4 h-4" />
                    <span>Manager Lock</span>
                  </>
                )}
              </button>
            )}

            {canDistribute && (
              <button
                type="button"
                onClick={() => setShowMetaFetchModal(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-full border border-[#1877F2]/40 bg-[#1877F2]/10 text-xs font-semibold text-[#1877F2] hover:bg-[#1877F2]/15 cursor-pointer"
              >
                <CloudArrowDownIcon className="w-4 h-4" />
                <span>Fetch Meta Leads</span>
              </button>
            )}

            <PillCtaButton icon={CloudArrowUpIcon} onClick={() => setShowUploadModal(true)}>
              Upload Leads
            </PillCtaButton>
          </div>
        </div>

        {/* Target Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4" aria-live="polite">
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-[var(--text-secondary)]">Cold Call Milestone</span>
              <span className="font-bold font-['Outfit'] text-[var(--text-primary)] tabular-nums">
                {callsDone} / {targetCalls}
              </span>
            </div>
            <ScaleProgressBar value={callsDone} target={targetCalls} tone="accent" />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="font-medium text-[var(--text-secondary)]">Approval Gate Target</span>
              <span className="font-bold font-['Outfit'] text-[var(--text-primary)] tabular-nums">
                {approvalsDone} / {targetApprovals}
              </span>
            </div>
            <ScaleProgressBar
              value={approvalsDone}
              target={targetApprovals}
              tone={softCapReached ? 'success' : 'warning'}
            />
          </div>
        </div>

        {/* Segmented Tabs */}
        <nav
          aria-label="Campaign views"
          className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-[var(--border-subtle)]"
        >
          {TABS.map((t) => {
            const active = activeTab === t.id;
            const badgeCount =
              t.id === 'approvals'
                ? approvalLeads.length
                : t.id === 'stages'
                  ? stageLeads.length
                  : t.id === 'closed'
                    ? Number(campaign?.completed_leads_count) || 0
                    : null;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`relative shrink-0 min-h-[44px] px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span>{t.label}</span>
                  {badgeCount !== null && badgeCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] tabular-nums">
                      {badgeCount}
                    </span>
                  )}
                </span>
                {active && (
                  <Motion.div
                    layoutId="lead-ops-campaign-tab"
                    transition={prefersReduced ? { duration: 0 } : LEAD_OPS_SPRING.smooth}
                    className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-[var(--accent-primary)]"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {isLoading ? (
        <ListRowSkeleton rows={6} />
      ) : (
        <>
          {/* TAB 1: COLD CALL QUEUE */}
          {activeTab === 'calls' && (
            <section className="space-y-4">
              {/* Team Workload & Call Progress Strip */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowWorkloadStrip((v) => !v)}
                  className="w-full flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-[var(--bg-surface-hover)] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <UserGroupIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                      Team Workload &amp; Call Progress
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                      {unassignedColdCallCount} unassigned
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {currentEmployeeId && callerStatsById[currentEmployeeId] && (
                      <span className="text-xs text-[var(--text-secondary)] hidden sm:inline">
                        My progress:{' '}
                        <strong className="text-[var(--text-primary)] font-mono">
                          {callerStatsById[currentEmployeeId].leads_called}/{callerStatsById[currentEmployeeId].assigned_count}
                        </strong>{' '}
                        called ({callerStatsById[currentEmployeeId].total_calls_logged} logs)
                      </span>
                    )}
                    {showWorkloadStrip ? (
                      <ChevronUpIcon className="w-4 h-4 text-[var(--text-muted)]" />
                    ) : (
                      <ChevronDownIcon className="w-4 h-4 text-[var(--text-muted)]" />
                    )}
                  </div>
                </button>

                {showWorkloadStrip && (
                  <div className="px-4 pb-4 pt-1 border-t border-[var(--border-subtle)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCallerFilter((prev) => (prev === 'unassigned' ? '' : 'unassigned'));
                        setPage(1);
                      }}
                      className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                        callerFilter === 'unassigned'
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 hover:border-[var(--border-default)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">Unassigned Pool</span>
                        <span className="text-sm font-bold font-mono text-[var(--status-warning-text)]">
                          {unassignedColdCallCount}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)] mt-1">
                        {callerFilter === 'unassigned' ? 'Filtering unassigned leads' : 'Click to filter unassigned'}
                      </p>
                    </button>

                    {callerStatsList.map((member) => {
                      const isActiveFilter = callerFilter === member.employee_id;
                      const pct =
                        member.assigned_count > 0
                          ? Math.round((member.leads_called / member.assigned_count) * 100)
                          : 0;
                      return (
                        <button
                          key={member.employee_id}
                          type="button"
                          onClick={() => {
                            setCallerFilter((prev) =>
                              prev === member.employee_id ? '' : member.employee_id
                            );
                            setPage(1);
                          }}
                          className={`text-left rounded-xl border p-3 transition-all cursor-pointer ${
                            isActiveFilter
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 hover:border-[var(--border-default)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {member.full_name}
                              {currentEmployeeId === member.employee_id ? ' (You)' : ''}
                            </span>
                            <span className="text-[11px] font-mono font-semibold text-[var(--accent-primary)] shrink-0">
                              {member.assigned_count} assigned
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--accent-primary)] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-muted)] font-mono">
                            <span>Called: {member.leads_called} ({member.total_calls_logged} logs)</span>
                            <span>Left: {member.remaining_not_called}</span>
                            {member.qualified_or_pending > 0 && (
                              <span className="text-[var(--status-success-text)]">
                                Qual: {member.qualified_or_pending}
                              </span>
                            )}
                            {member.callbacks_count > 0 && (
                              <span className="text-[var(--status-warning-text)]">
                                CB: {member.callbacks_count}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Filter & Distribution Toolbar */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-sm">
                    <MagnifyingGlassIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Search lead name, phone, company..."
                      className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-sm text-[var(--text-primary)]"
                    />
                  </div>
                  <select
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by lead status"
                    className="min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value="all">All Statuses</option>
                    <option value="new">New (Unassigned)</option>
                    <option value="cold_call_assigned">Assigned</option>
                    <option value="called">Called</option>
                    <option value="pending_approval">Pending Approval</option>
                  </select>
                  <select
                    value={callerFilter}
                    onChange={(e) => {
                      setCallerFilter(e.target.value);
                      setPage(1);
                    }}
                    aria-label="Filter by assigned caller"
                    className="min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3 text-sm text-[var(--text-primary)]"
                  >
                    <option value="">All Callers</option>
                    <option value="unassigned">Unassigned ({unassignedColdCallCount})</option>
                    {groupMembers.map((m) => {
                      const st = callerStatsById[m.id];
                      return (
                        <option key={m.id} value={m.id}>
                          {m.full_name} {st ? `(${st.leads_called}/${st.assigned_count})` : ''}
                        </option>
                      );
                    })}
                  </select>
                  {currentEmployeeId && (
                    <button
                      type="button"
                      onClick={() => {
                        setCallerFilter((prev) => (prev === currentEmployeeId ? '' : currentEmployeeId));
                        setPage(1);
                      }}
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        callerFilter === currentEmployeeId
                          ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border-[var(--accent-primary)]/40'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      My Leads
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setCallbackOnly((v) => !v);
                      setPage(1);
                    }}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      callbackOnly
                        ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] border-[var(--status-warning-border)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Callbacks
                  </button>
                  {[
                    { id: 'all', label: 'All Sources' },
                    { id: 'meta_ads', label: 'Meta Ads' },
                    { id: 'Web Form', label: 'Web Forms' },
                    { id: 'Excel Import', label: 'CSV' },
                  ].map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => {
                        setSourceFilter(src.id);
                        setPage(1);
                      }}
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        sourceFilter === src.id
                          ? 'bg-[#1877F2]/15 text-[#1877F2] border-[#1877F2]/40'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {src.label}
                    </button>
                  ))}
                </div>

                {/* Bulk Assign, Distribute Manually & Auto-Distribute */}
                {canDistribute && (
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedLeadIds.length > 0 && (
                      <>
                        <select
                          value={bulkEmployeeId}
                          onChange={(e) => setBulkEmployeeId(e.target.value)}
                          aria-label="Select employee for bulk assign"
                          className="min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3 text-xs text-[var(--text-primary)]"
                        >
                          <option value="">Assign to employee...</option>
                          <option value="unassigned">Unassign (back to pool)</option>
                          {groupMembers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.full_name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!bulkEmployeeId || bulkAssignMutation.isPending}
                          onClick={() => bulkAssignMutation.mutate()}
                          className="min-h-[44px] px-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                        >
                          {bulkEmployeeId === 'unassigned'
                            ? `Unassign (${selectedLeadIds.length})`
                            : `Assign (${selectedLeadIds.length})`}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={leads.length === 0 && unassignedColdCallCount === 0}
                      onClick={() => {
                        setManualDistSource(
                          selectedLeadIds.length > 0
                            ? 'selected'
                            : unassignedColdCallCount > 0
                            ? 'unassigned'
                            : 'all_cold_call'
                        );
                        setShowManualDistModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer disabled:opacity-50"
                    >
                      <UserPlusIcon className="w-4 h-4" />
                      <span>Distribute Manually</span>
                    </button>
                    <button
                      type="button"
                      disabled={autoDistributeMutation.isPending || leads.length === 0}
                      onClick={() => autoDistributeMutation.mutate()}
                      className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border border-[var(--accent-primary)]/30 text-xs font-semibold hover:bg-[var(--accent-primary)]/25 cursor-pointer disabled:opacity-50"
                    >
                      <ArrowsRightLeftIcon className="w-4 h-4" />
                      <span>
                        {autoDistributeMutation.isPending ? 'Distributing...' : 'Auto-Distribute'}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {filteredCallLeads.length === 0 ? (
                <EmptyState
                  title="No leads in this queue"
                  description="Upload a CSV or Excel sheet to populate your cold-call pipeline."
                  action={{
                    label: 'Import CSV / Excel',
                    icon: CloudArrowUpIcon,
                    onClick: () => setShowUploadModal(true),
                  }}
                />
              ) : (
                <>
                  {/* Desktop Table (>= 768px) — 4 primary data points + 1 action */}
                  <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    <table className="min-w-full divide-y divide-[var(--border-subtle)] text-sm text-left">
                      <thead className="bg-[var(--bg-elevated)]/60 text-xs uppercase tracking-wider text-[var(--text-muted)]">
                        <tr>
                          <th scope="col" className="px-4 py-3.5 w-10">
                            <input
                              type="checkbox"
                              aria-label="Select all visible leads"
                              checked={
                                filteredCallLeads.length > 0 &&
                                selectedLeadIds.length === filteredCallLeads.length
                              }
                              onChange={toggleSelectAllCalls}
                              className="rounded"
                            />
                          </th>
                          <th scope="col" className="px-4 py-3.5 font-semibold">Lead Name</th>
                          <th scope="col" className="px-4 py-3.5 font-semibold">Phone</th>
                          <th scope="col" className="px-4 py-3.5 font-semibold">Company</th>
                          <th scope="col" className="px-4 py-3.5 font-semibold">Assigned To</th>
                          <th scope="col" className="px-4 py-3.5 font-semibold">Current Outcome</th>
                          <th scope="col" className="px-4 py-3.5 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {filteredCallLeads.map((lead, idx) => (
                          <Motion.tr
                            key={lead.id}
                            initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={getStaggerRowTransition(idx, prefersReduced)}
                            className="hover:bg-[var(--bg-surface-hover)] transition-colors"
                          >
                            <td className="px-4 py-3">
                              <input
                                type="checkbox"
                                aria-label={`Select ${lead.name}`}
                                checked={selectedLeadIds.includes(lead.id)}
                                onChange={() => toggleSelectLead(lead.id)}
                                className="rounded"
                              />
                            </td>
                            <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span>{lead.name}</span>
                                {(lead.source === 'meta_ads' || lead.metadata?.source === 'meta_ads') && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#1877F2]/10 text-[#1877F2]">
                                    Meta · {lead.metadata?.campaign_name || lead.metadata?.ad_name || 'Lead Ad'}
                                  </span>
                                )}
                                {lead.locked_by_manager && (
                                  <LockClosedIcon
                                    className="w-3.5 h-3.5 text-[var(--status-warning-text)]"
                                    title="Locked by Manager"
                                  />
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-[var(--text-secondary)]">
                              {lead.phone}
                            </td>
                            <td className="px-4 py-3 text-[var(--text-secondary)]">
                              {lead.company || '—'}
                            </td>
                            <td className="px-4 py-3">
                              {canDistribute && !(lead.locked_by_manager && !canManageLocks) ? (
                                <select
                                  value={lead.assigned_caller || ''}
                                  aria-label={`Assign caller for ${lead.name}`}
                                  disabled={inlineAssignMutation.isPending}
                                  onChange={(e) =>
                                    inlineAssignMutation.mutate({
                                      leadId: lead.id,
                                      employeeId: e.target.value,
                                    })
                                  }
                                  className="min-h-[34px] max-w-[165px] rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] px-2 text-xs text-[var(--text-primary)]"
                                >
                                  <option value="">Unassigned</option>
                                  {groupMembers.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.full_name}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span
                                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                                    lead.assigned_caller_name
                                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                                      : 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]'
                                  }`}
                                >
                                  {lead.assigned_caller_name || 'Unassigned'}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-col items-start gap-1">
                                <CallOutcomeBadge outcome={lead.latest_call_outcome} />
                                {(lead.call_count > 0 || lead.called_at) && (
                                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                                    {lead.call_count || 1} {lead.call_count === 1 ? 'call' : 'calls'}
                                    {lead.called_at
                                      ? ` · ${new Date(lead.called_at).toLocaleDateString()}`
                                      : ''}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setDrawerLeadId(lead.id)}
                                className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] text-xs font-semibold hover:bg-[var(--accent-primary)]/25 cursor-pointer"
                              >
                                <PhoneIcon className="w-3.5 h-3.5" />
                                <span>Log Call</span>
                              </button>
                            </td>
                          </Motion.tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card Collapse (< 768px) */}
                  <div className="md:hidden space-y-3">
                    {filteredCallLeads.map((lead) => (
                      <div
                        key={lead.id}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-[var(--text-primary)] truncate">
                              {lead.name}
                            </p>
                            <p className="text-xs text-[var(--text-muted)] truncate">
                              {lead.company || 'No company'}
                            </p>
                          </div>
                          <CallOutcomeBadge outcome={lead.latest_call_outcome} />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                          <span>
                            Caller:{' '}
                            <strong className="text-[var(--text-primary)]">
                              {lead.assigned_caller_name || 'Unassigned'}
                            </strong>
                          </span>
                          {(lead.call_count > 0 || lead.called_at) && (
                            <span className="font-mono text-[11px] text-[var(--text-muted)]">
                              {lead.call_count || 1} {lead.call_count === 1 ? 'call' : 'calls'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                          <a
                            href={`tel:${lead.phone}`}
                            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] font-mono text-xs font-semibold text-[var(--accent-primary)]"
                          >
                            <PhoneIcon className="w-4 h-4" />
                            <span>{lead.phone}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => setDrawerLeadId(lead.id)}
                            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-semibold cursor-pointer"
                          >
                            Log Call
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Server Pagination Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[var(--text-secondary)]">
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums">
                        Showing {leads.length} of {totalLeadsCount} leads (Page {page} of {Math.max(totalPages, 1)})
                      </span>
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setPage(1);
                        }}
                        aria-label="Leads per page"
                        className="min-h-[36px] rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] px-2 text-xs text-[var(--text-primary)]"
                      >
                        <option value={25}>25 / page</option>
                        <option value={50}>50 / page</option>
                        <option value={150}>150 / page</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="min-h-[38px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] font-semibold hover:bg-[var(--bg-surface-hover)] cursor-pointer disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="min-h-[38px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] font-semibold hover:bg-[var(--bg-surface-hover)] cursor-pointer disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          {/* TAB 2: APPROVAL QUEUE */}
          {activeTab === 'approvals' && (
            <section className="space-y-4">
              {softCapReached && (
                <div
                  role="status"
                  className="flex items-start gap-3 rounded-2xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 text-sm text-[var(--status-warning-text)]"
                >
                  <ExclamationTriangleIcon className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">
                      Approval target reached ({approvalsDone}/{targetApprovals})
                      {canManageLocks ? ' — Manager override active' : ''}
                    </p>
                    <p className="text-xs opacity-90 mt-0.5">
                      {canManageLocks
                        ? 'As Manager/Admin, you can approve additional qualified leads beyond the soft cap.'
                        : 'Only your Group Manager or Admin can approve leads beyond the target cap.'}
                    </p>
                  </div>
                </div>
              )}

              {approvalLeads.length === 0 ? (
                <EmptyState
                  title="Approval queue is clear"
                  description="Qualified leads submitted from the Cold Call Queue will appear here for approval and stage assignment."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {approvalLeads.map((lead) => (
                    <div
                      key={lead.id}
                      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold font-['Outfit'] text-[var(--text-primary)]">
                            {lead.name}
                          </h3>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {lead.company || '—'} • <span className="font-mono">{lead.phone}</span>
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                            Caller: <strong className="text-[var(--text-primary)]">{lead.assigned_caller_name || lead.called_by_name || 'Unassigned'}</strong>
                          </p>
                        </div>
                        <LeadStatusBadge status={lead.status} />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Assign Closer for Stages (defaults to caller)
                        </label>
                        <select
                          value={closerSelection[lead.id] ?? lead.assigned_caller ?? ''}
                          onChange={(e) =>
                            setCloserSelection((p) => ({ ...p, [lead.id]: e.target.value }))
                          }
                          className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3 text-xs text-[var(--text-primary)]"
                        >
                          <option value="">Keep original caller</option>
                          {groupMembers.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.full_name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                        <button
                          type="button"
                          onClick={() => rejectMutation.mutate(lead.id)}
                          disabled={rejectMutation.isPending}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs font-semibold cursor-pointer"
                        >
                          <XCircleIcon className="w-4 h-4" />
                          <span>Reject</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            approveMutation.mutate({
                              leadId: lead.id,
                              closerId: closerSelection[lead.id] || lead.assigned_caller || null,
                            })
                          }
                          disabled={approveMutation.isPending || (softCapReached && !canManageLocks)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[var(--status-success)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircleIcon className="w-4 h-4" />
                          <span>Approve &amp; Assign Stages</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: STAGE EXECUTION BOARD */}
          {activeTab === 'stages' && (
            <section className="space-y-4">
              {/* Mobile Stage Filter */}
              <div className="flex md:hidden items-center gap-2 overflow-x-auto pb-1">
                {['all', 'approved', 'in_stages', 'completed'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setMobileStageFilter(st)}
                    className={`shrink-0 min-h-[40px] px-3.5 rounded-full text-xs font-semibold border cursor-pointer ${
                      mobileStageFilter === st
                        ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)] border-[var(--accent-primary)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                    }`}
                  >
                    {st === 'all' ? 'All' : st.replace('_', ' ')}
                  </button>
                ))}
              </div>

              {stageLeads.length === 0 ? (
                <EmptyState
                  title="No approved leads in stages yet"
                  description="Approve qualified leads in the Approval Queue to begin multi-stage execution."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {stageLeads
                    .filter((l) => mobileStageFilter === 'all' || l.status === mobileStageFilter)
                    .map((lead) => {
                      const isLockedForUser = lead.locked_by_manager && !canManageLocks;
                      return (
                        <div
                          key={lead.id}
                          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setDrawerLeadId(lead.id)}
                                className="text-left font-bold font-['Outfit'] text-[var(--text-primary)] hover:text-[var(--accent-primary)] truncate cursor-pointer"
                              >
                                {lead.name}
                              </button>
                              <p className="text-xs text-[var(--text-muted)] truncate">
                                Caller: {lead.assigned_caller_name || lead.called_by_name || 'Unassigned'} · Closer:{' '}
                                {lead.assigned_closer_name || lead.assigned_caller_name || 'Unassigned'}
                              </p>
                              {!isLockedForUser && groupMembers.length > 0 && (
                                <select
                                  value={lead.assigned_closer || ''}
                                  aria-label={`Reassign closer for ${lead.name}`}
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      reassignCloserMutation.mutate({
                                        leadId: lead.id,
                                        closerId: e.target.value,
                                      });
                                    }
                                  }}
                                  className="mt-1.5 min-h-[32px] max-w-[190px] rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] px-2 text-[11px] text-[var(--text-primary)]"
                                >
                                  <option value="">Reassign closer...</option>
                                  {groupMembers.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.full_name}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {canManageLocks && (
                                <button
                                  type="button"
                                  onClick={() => toggleLeadLockMutation.mutate(lead.id)}
                                  aria-label={lead.locked_by_manager ? 'Unlock lead' : 'Lock lead'}
                                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] cursor-pointer"
                                >
                                  {lead.locked_by_manager ? (
                                    <LockClosedIcon className="w-4 h-4 text-[var(--status-warning-text)]" />
                                  ) : (
                                    <LockOpenIcon className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                              <LeadStatusBadge status={lead.status} />
                            </div>
                          </div>

                          <ManagerLockBadge locked={lead.locked_by_manager} />

                          <ul className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                            {(lead.stages || []).map((st) => {
                              const done = st.status === 'completed';
                              return (
                                <li
                                  key={st.id}
                                  className="flex items-center justify-between gap-2 text-xs"
                                >
                                  <span
                                    className={
                                      done
                                        ? 'line-through text-[var(--text-muted)]'
                                        : 'text-[var(--text-primary)] font-medium'
                                    }
                                  >
                                    {st.stage_name}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={isLockedForUser || st.locked_by_manager}
                                    onClick={() =>
                                      updateStageMutation.mutate({
                                        leadId: lead.id,
                                        stageId: st.id,
                                        status: done ? 'in_progress' : 'completed',
                                      })
                                    }
                                    className={`min-h-[34px] px-2.5 rounded-lg border font-semibold cursor-pointer disabled:opacity-50 ${
                                      done
                                        ? 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]'
                                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]'
                                    }`}
                                  >
                                    {done ? 'Completed' : 'Mark Done'}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })}
                </div>
              )}
            </section>
          )}

          {activeTab === 'closed' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)]">
                    Closed Leads
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    Leads whose required stages are complete.
                  </p>
                </div>
                <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1 text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
                  {closedLoading ? campaign?.completed_leads_count ?? '…' : closedTotalCount} total
                </span>
              </div>

              {closedLoading && <ListRowSkeleton rows={5} />}

              {closedError && (
                <div role="alert" className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-4">
                  <p className="text-sm text-[var(--status-danger-text)]">
                    Could not load closed leads. {closedQueryError?.response?.data?.detail || closedQueryError?.message || ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => refetchClosed()}
                    className="mt-3 min-h-[44px] rounded-xl border border-[var(--status-danger-border)] px-4 text-sm font-semibold text-[var(--status-danger-text)]"
                  >
                    Try again
                  </button>
                </div>
              )}

              {!closedLoading && !closedError && closedLeads.length === 0 && (
                <EmptyState
                  title="No closed leads yet"
                  description="A lead appears here after its required campaign stages are completed."
                />
              )}

              {!closedLoading && !closedError && closedLeads.length > 0 && (
                <>
                  <ul className="space-y-2">
                    {closedLeads.map((lead) => {
                      const completedStages = (lead.stages || []).filter((stage) => stage.status === 'completed');
                      const finalCompletedStage = completedStages[completedStages.length - 1];
                      return (
                        <li
                          key={lead.id}
                          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setDrawerLeadId(lead.id)}
                                className="min-h-[44px] text-left font-semibold text-[var(--text-primary)] hover:text-[var(--accent-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                              >
                                {lead.name}
                              </button>
                              <p className="text-xs text-[var(--text-secondary)]">
                                {[lead.company, lead.phone].filter(Boolean).join(' · ') || 'No company or phone'}
                              </p>
                              {finalCompletedStage?.notes && (
                                <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-xs text-[var(--text-muted)]">
                                  {finalCompletedStage.notes}
                                </p>
                              )}
                            </div>
                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              <LeadStatusBadge status={lead.status} />
                              {lead.latest_call_outcome && (
                                <CallOutcomeBadge outcome={lead.latest_call_outcome} />
                              )}
                              <button
                                type="button"
                                onClick={() => setDrawerLeadId(lead.id)}
                                aria-label={`View details for ${lead.name}`}
                                className="min-h-[44px] rounded-xl border border-[var(--border-default)] px-3 text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--bg-elevated)]"
                              >
                                View details
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>
                        Showing {closedLeads.length} of {closedTotalCount} leads (Page {closedPage} of {closedTotalPages})
                      </span>
                      <select
                        value={closedPageSize}
                        onChange={(e) => {
                          setClosedPageSize(Number(e.target.value));
                          setClosedPage(1);
                        }}
                        aria-label="Closed leads per page"
                        className="min-h-[40px] rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-2 text-xs text-[var(--text-primary)]"
                      >
                        {[15, 25, 50].map((size) => (
                          <option key={size} value={size}>{size} / page</option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={closedPage <= 1}
                        onClick={() => setClosedPage((current) => Math.max(1, current - 1))}
                        className="min-h-[40px] rounded-xl border border-[var(--border-default)] px-3 font-semibold hover:bg-[var(--bg-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={closedPage >= closedTotalPages}
                        onClick={() => setClosedPage((current) => Math.min(closedTotalPages, current + 1))}
                        className="min-h-[40px] rounded-xl border border-[var(--border-default)] px-3 font-semibold hover:bg-[var(--bg-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          {/* TAB 4: ACTIVITY & OVERRIDE LOG */}
          {activeTab === 'activity' && (
            <section className="space-y-3">
              {activityLogs.length === 0 ? (
                <EmptyState
                  title="No activity logged yet"
                  description="Coordinator actions, lead imports, and Manager overrides will appear in this audit timeline."
                />
              ) : (
                <ul className="space-y-2.5">
                  {activityLogs.map((log) => {
                    const summary = formatActivitySummary(log, memberNameById);
                    const roleLabel = (log.actor_role || '').toLowerCase() === 'hr'
                      ? 'HR'
                      : (log.actor_role || '').replace(/^./, (c) => c.toUpperCase());
                    return (
                      <li
                        key={log.id}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[var(--accent-primary)]">
                              <ShieldCheckIcon className="w-3.5 h-3.5" />
                              <span>{roleLabel || 'System'}</span>
                            </span>
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {ACTION_TITLES[log.action] || log.action?.replace(/_/g, ' ')}
                            </span>
                            {log.actor_name && (
                              <span className="text-xs text-[var(--text-secondary)]">
                                by {log.actor_name}
                              </span>
                            )}
                          </div>
                          {summary && (
                            <p className="text-xs text-[var(--text-secondary)]">
                              {summary}
                            </p>
                          )}
                        </div>
                        <span className="text-xs font-mono text-[var(--text-muted)] shrink-0">
                          {log.created_at ? new Date(log.created_at).toLocaleString() : ''}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </>
      )}

      <UploadLeadsModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        campaignId={campaignId}
        onSuccess={invalidateBoard}
      />

      {/* Manual Add Lead Modal */}
      <AppleModal
        isOpen={showAddLeadModal}
        onClose={() => setShowAddLeadModal(false)}
        title="Add Lead Manually"
        subtitle="Create a single lead directly inside this campaign."
        eyebrow="New Lead"
        icon={PlusIcon}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createLeadMutation.mutate(newLeadForm);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Lead Name *
            </label>
            <input
              type="text"
              required
              value={newLeadForm.name}
              onChange={(e) => setNewLeadForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., Priya Sharma"
              className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Phone *
            </label>
            <input
              type="text"
              required
              value={newLeadForm.phone}
              onChange={(e) => setNewLeadForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+91 98765 43210"
              className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm font-mono text-[var(--text-primary)]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={newLeadForm.email}
                onChange={(e) => setNewLeadForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="priya@acme.com"
                className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Company
              </label>
              <input
                type="text"
                value={newLeadForm.company}
                onChange={(e) => setNewLeadForm((p) => ({ ...p, company: e.target.value }))}
                placeholder="Acme Pvt Ltd"
                className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setShowAddLeadModal(false)}
              className="min-h-[44px] px-4 rounded-xl border border-[var(--border-default)] text-sm font-semibold text-[var(--text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createLeadMutation.isPending}
              className="min-h-[44px] px-5 rounded-xl bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {createLeadMutation.isPending ? 'Adding...' : 'Add Lead'}
            </button>
          </div>
        </form>
      </AppleModal>

      {/* Configure Campaign Stages Modal */}
      <AppleModal
        isOpen={showStagesModal}
        onClose={() => setShowStagesModal(false)}
        title="Configure Post-Approval Stages"
        subtitle="Customize the stages assigned to approved leads in this campaign."
        eyebrow="Stage Template"
        icon={Cog6ToothIcon}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <div className="space-y-2">
            {stageDrafts.map((st, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="w-6 text-xs font-mono font-semibold text-[var(--text-muted)] text-center">
                  {idx + 1}.
                </span>
                <input
                  type="text"
                  value={st.name}
                  onChange={(e) =>
                    setStageDrafts((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                    )
                  }
                  placeholder={`Stage ${idx + 1}`}
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-sm text-[var(--text-primary)]"
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() =>
                    setStageDrafts((prev) => {
                      const next = [...prev];
                      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                      return next;
                    })
                  }
                  aria-label="Move stage up"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUpIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={idx === stageDrafts.length - 1}
                  onClick={() =>
                    setStageDrafts((prev) => {
                      const next = [...prev];
                      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                      return next;
                    })
                  }
                  aria-label="Move stage down"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-secondary)] disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDownIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={stageDrafts.length <= 1}
                  onClick={() =>
                    setStageDrafts((prev) => prev.filter((_, i) => i !== idx))
                  }
                  aria-label="Remove stage"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[var(--status-danger-border)] text-[var(--status-danger-text)] disabled:opacity-30 cursor-pointer"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setStageDrafts((prev) => [
                ...prev,
                { name: '', order: prev.length + 1, is_required: true },
              ])
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add Stage</span>
          </button>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setShowStagesModal(false)}
              className="min-h-[44px] px-4 rounded-xl border border-[var(--border-default)] text-sm font-semibold text-[var(--text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saveStagesMutation.isPending}
              onClick={() => {
                const cleaned = stageDrafts
                  .map((s, i) => ({ name: s.name.trim(), order: i + 1, is_required: Boolean(s.is_required) }))
                  .filter((s) => s.name);
                if (cleaned.length === 0) {
                  toast.warning('Add at least one stage name.');
                  return;
                }
                saveStagesMutation.mutate(cleaned);
              }}
              className="min-h-[44px] px-5 rounded-xl bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {saveStagesMutation.isPending ? 'Saving...' : 'Save Stages'}
            </button>
          </div>
        </div>
      </AppleModal>

      <AppleModal
        open={showManualDistModal}
        onClose={() => setShowManualDistModal(false)}
        title="Distribute Leads Manually"
      >
        <div className="space-y-4">
          {/* Source Pool */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              1. Which leads to distribute
            </p>
            {selectedLeadIds.length > 0 ? (
              <div className="rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 px-3.5 py-2.5 text-xs text-[var(--text-primary)]">
                Distributing <strong>{selectedLeadIds.length}</strong> selected{' '}
                {selectedLeadIds.length === 1 ? 'lead' : 'leads'} from the queue.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setManualDistSource('unassigned')}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    manualDistSource === 'unassigned'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                      : 'border-[var(--border-default)] text-[var(--text-secondary)]'
                  }`}
                >
                  Unassigned ({unassignedColdCallCount})
                </button>
                <button
                  type="button"
                  onClick={() => setManualDistSource('all_cold_call')}
                  className={`min-h-[42px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    manualDistSource === 'all_cold_call'
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                      : 'border-[var(--border-default)] text-[var(--text-secondary)]'
                  }`}
                >
                  All Cold-Call Leads
                </button>
              </div>
            )}
          </div>

          {/* Allocation Mode */}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              2. Distribution mode
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setManualDistMode('split')}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                  manualDistMode === 'split'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'border-[var(--border-default)] text-[var(--text-secondary)]'
                }`}
              >
                Custom Count per Caller
              </button>
              <button
                type="button"
                onClick={() => setManualDistMode('single')}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                  manualDistMode === 'single'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                    : 'border-[var(--border-default)] text-[var(--text-secondary)]'
                }`}
              >
                Assign All to 1 Caller
              </button>
            </div>
          </div>

          {manualDistMode === 'single' ? (
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                Target Caller
              </label>
              <select
                value={manualSingleEmpId}
                onChange={(e) => setManualSingleEmpId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3 text-sm text-[var(--text-primary)]"
              >
                <option value="">Select caller...</option>
                {groupMembers.map((m) => {
                  const st = callerStatsById[m.id];
                  return (
                    <option key={m.id} value={m.id}>
                      {m.full_name} {st ? `(${st.assigned_count} assigned, ${st.leads_called} called)` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  Lead count per caller
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const poolCount =
                      selectedLeadIds.length > 0
                        ? selectedLeadIds.length
                        : manualDistSource === 'unassigned'
                        ? unassignedColdCallCount
                        : totalLeadsCount;
                    if (groupMembers.length === 0 || poolCount <= 0) return;
                    const base = Math.floor(poolCount / groupMembers.length);
                    let rem = poolCount % groupMembers.length;
                    const next = {};
                    groupMembers.forEach((m) => {
                      next[m.id] = base + (rem > 0 ? 1 : 0);
                      if (rem > 0) rem -= 1;
                    });
                    setManualSplitCounts(next);
                  }}
                  className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  Split Evenly
                </button>
              </div>
              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {groupMembers.map((m) => {
                  const st = callerStatsById[m.id];
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {m.full_name}
                        </p>
                        <p className="text-[11px] font-mono text-[var(--text-muted)]">
                          {st ? `${st.assigned_count} assigned · ${st.leads_called} called` : '0 assigned'}
                        </p>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={manualSplitCounts[m.id] ?? ''}
                        onChange={(e) =>
                          setManualSplitCounts((prev) => ({
                            ...prev,
                            [m.id]: e.target.value === '' ? '' : Math.max(0, Number(e.target.value)),
                          }))
                        }
                        placeholder="0"
                        className="w-20 min-h-[38px] rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] px-2.5 text-sm font-mono text-right text-[var(--text-primary)]"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setShowManualDistModal(false)}
              className="min-h-[44px] px-4 rounded-xl border border-[var(--border-default)] text-sm font-semibold text-[var(--text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={manualDistributeMutation.isPending}
              onClick={() => {
                const payload = {
                  ...(selectedLeadIds.length > 0
                    ? { lead_ids: selectedLeadIds }
                    : { source: manualDistSource }),
                };
                if (manualDistMode === 'single') {
                  if (!manualSingleEmpId) {
                    toast.warning('Please select a target caller.');
                    return;
                  }
                  payload.employee_id = manualSingleEmpId;
                } else {
                  const allocations = Object.entries(manualSplitCounts)
                    .map(([employee_id, count]) => ({ employee_id, count: Number(count || 0) }))
                    .filter((a) => a.count > 0);
                  if (allocations.length === 0) {
                    toast.warning('Enter a positive lead count for at least one caller.');
                    return;
                  }
                  payload.allocations = allocations;
                }
                manualDistributeMutation.mutate(payload);
              }}
              className="min-h-[44px] px-5 rounded-xl bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              {manualDistributeMutation.isPending ? 'Distributing...' : 'Distribute Leads'}
            </button>
          </div>
        </div>
      </AppleModal>

      <AppleModal
        open={showMetaFetchModal}
        onClose={() => setShowMetaFetchModal(false)}
        title="Fetch Meta Instant Form Leads"
        subtitle="Pull leads directly from your connected Facebook Page into this campaign with automatic deduplication"
      >
        <div className="space-y-4">
          {activeMetaConnections.length === 0 ? (
            <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs text-[var(--text-muted)] space-y-2">
              <p>No active Meta Page is connected yet.</p>
              <Link to="/crm/settings?tab=integrations" className="text-[var(--accent-primary)] font-semibold hover:underline inline-block">
                Connect Meta Ads in CRM Settings →
              </Link>
            </div>
          ) : (
            <>
              <div>
                <label className="form-label">Connected Facebook Page</label>
                <select
                  value={selectedMetaConnId}
                  onChange={(e) => setMetaFetchForm((p) => ({ ...p, connection_id: e.target.value, form_id: '' }))}
                  className="form-input min-h-[44px] text-xs"
                >
                  {activeMetaConnections.map((c) => (
                    <option key={c.id} value={c.id}>{c.page_name || c.page_id}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">Instant Lead Form (Optional)</label>
                <select
                  value={metaFetchForm.form_id}
                  onChange={(e) => setMetaFetchForm((p) => ({ ...p, form_id: e.target.value }))}
                  className="form-input min-h-[44px] text-xs"
                >
                  <option value="">All Active Forms on Page</option>
                  {(metaFormsQuery.data?.forms || metaFormsQuery.data?.results || []).map((f) => {
                    const formId = f.meta_form_id || f.id;
                    const formName = f.meta_form_name || f.name || formId;
                    return (
                      <option key={f.id || formId} value={formId}>{formName}</option>
                    );
                  })}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="form-label">Timeframe</label>
                  <select
                    value={metaFetchForm.days}
                    onChange={(e) => setMetaFetchForm((p) => ({ ...p, days: Number(e.target.value) }))}
                    className="form-input min-h-[44px] text-xs"
                  >
                    <option value={30}>Last 30 Days</option>
                    <option value={90}>Last 90 Days</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Auto-Assignment</label>
                  <select
                    value={metaFetchForm.assignment_mode}
                    onChange={(e) => setMetaFetchForm((p) => ({ ...p, assignment_mode: e.target.value }))}
                    className="form-input min-h-[44px] text-xs"
                  >
                    <option value="round_robin">Round-Robin Group</option>
                    <option value="specific_rep">Specific Rep</option>
                    <option value="unassigned">Leave Unassigned</option>
                  </select>
                </div>
              </div>
              {metaFetchForm.assignment_mode === 'specific_rep' && (
                <div>
                  <label className="form-label">Assign Leads To</label>
                  <select
                    value={metaFetchForm.assign_to_employee_id}
                    onChange={(e) => setMetaFetchForm((p) => ({ ...p, assign_to_employee_id: e.target.value }))}
                    className="form-input min-h-[44px] text-xs"
                  >
                    <option value="">Select rep...</option>
                    {groupMembers.map((m) => (
                      <option key={m.id} value={m.id}>{m.full_name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setShowMetaFetchModal(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-[var(--border-default)] text-sm font-semibold text-[var(--text-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    fetchMetaLeadsMutation.isPending ||
                    (metaFetchForm.assignment_mode === 'specific_rep' && !metaFetchForm.assign_to_employee_id)
                  }
                  onClick={() => fetchMetaLeadsMutation.mutate()}
                  className="min-h-[44px] px-5 rounded-xl bg-[#1877F2] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {fetchMetaLeadsMutation.isPending ? 'Fetching...' : 'Fetch Meta Leads'}
                </button>
              </div>
            </>
          )}
        </div>
      </AppleModal>

      <LeadDetailDrawer
        leadId={drawerLeadId}
        onClose={() => setDrawerLeadId(null)}
        canManageLocks={canManageLocks}
        canEditLead
        campaignId={campaignId}
        hasNextLead={hasNextLead}
        onNextLead={handleNextLead}
      />
    </div>
  );
}
