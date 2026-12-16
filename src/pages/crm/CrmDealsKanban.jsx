import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ExclamationTriangleIcon,
  ListBulletIcon,
  LockClosedIcon,
  PlusIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { CRM_MOTION, TAP_FEEDBACK } from '../../styles/crmMotionTokens';
import DealDetailDrawer from '../../components/crm/DealDetailDrawer';
import DynamicCustomFields from '../../components/crm/DynamicCustomFields';
import CrmModal from '../../components/crm/CrmModal';
import CrmPageHeader from '../../components/crm/CrmPageHeader';

function formatInr(val) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(val || 0));
}

export default function CrmDealsKanban() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState('board');
  const [selectedPipelineId, setSelectedPipelineId] = useState(null);
  const [mobileStageId, setMobileStageId] = useState(null);
  const [activeDeal, setActiveDeal] = useState(null);
  const [draggedDeal, setDraggedDeal] = useState(null);
  const [dragOverStageId, setDragOverStageId] = useState(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newDealForm, setNewDealForm] = useState({
    title: '',
    value: '',
    stage: '',
    account: '',
    primary_contact: '',
    expected_close_date: '',
    source: 'direct',
    next_step: '',
    notes: '',
    custom_data: {},
  });
  const [errorBanner, setErrorBanner] = useState('');

  const accountsQuery = useQuery({
    queryKey: ['crm', 'accounts', 'picker'],
    queryFn: () => crmApi.listAccounts({}),
    enabled: showNewModal,
  });
  const contactsQuery = useQuery({
    queryKey: ['crm', 'contacts', 'picker'],
    queryFn: () => crmApi.listContacts({}),
    enabled: showNewModal,
  });
  const accountsList = accountsQuery.data?.results || accountsQuery.data || [];
  const contactsList = contactsQuery.data?.results || contactsQuery.data || [];

  const pipelinesQuery = useQuery({
    queryKey: ['crm', 'pipelines'],
    queryFn: crmApi.listPipelines,
  });

  const pipelines = pipelinesQuery.data || [];
  const currentPipeline = useMemo(() => {
    if (!pipelines.length) return null;
    if (selectedPipelineId) {
      return pipelines.find((p) => p.id === selectedPipelineId) || pipelines[0];
    }
    return pipelines.find((p) => p.is_default) || pipelines[0];
  }, [pipelines, selectedPipelineId]);

  const stages = currentPipeline?.stages || [];

  const dealsQuery = useQuery({
    queryKey: ['crm', 'deals', currentPipeline?.id],
    queryFn: () => crmApi.listDeals({ pipeline: currentPipeline.id }),
    enabled: Boolean(currentPipeline?.id),
  });

  const deals = dealsQuery.data?.results || dealsQuery.data || [];

  const moveStageMutation = useMutation({
    mutationFn: ({ dealId, stageId, lostReason }) =>
      crmApi.moveDealStage(dealId, stageId, lostReason),
    onMutate: async ({ dealId, stageId }) => {
      setErrorBanner('');
      await queryClient.cancelQueries({ queryKey: ['crm', 'deals', currentPipeline?.id] });
      const prev = queryClient.getQueryData(['crm', 'deals', currentPipeline?.id]);
      const targetStage = stages.find((s) => s.id === stageId);
      queryClient.setQueryData(['crm', 'deals', currentPipeline?.id], (old) => {
        const list = Array.isArray(old) ? old : old?.results || [];
        const updated = list.map((d) =>
          d.id === dealId
            ? {
                ...d,
                stage: stageId,
                stage_name: targetStage?.name || d.stage_name,
                is_rotten: false,
              }
            : d
        );
        return Array.isArray(old) ? updated : { ...old, results: updated };
      });
      return { prev };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prev) {
        queryClient.setQueryData(['crm', 'deals', currentPipeline?.id], ctx.prev);
      }
      setErrorBanner(err?.response?.data?.detail || err?.response?.data?.lost_reason || 'Could not move deal stage.');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'deals', currentPipeline?.id] });
    },
  });

  const createDealMutation = useMutation({
    mutationFn: (payload) => crmApi.createDeal(payload),
    onSuccess: () => {
      setShowNewModal(false);
      setNewDealForm({
        title: '',
        value: '',
        stage: '',
        account: '',
        primary_contact: '',
        expected_close_date: '',
        source: 'direct',
        next_step: '',
        notes: '',
        custom_data: {},
      });
      queryClient.invalidateQueries({ queryKey: ['crm', 'deals', currentPipeline?.id] });
    },
  });

  const dealsByStage = useMemo(() => {
    const grouped = {};
    stages.forEach((s) => {
      grouped[s.id] = [];
    });
    deals.forEach((d) => {
      if (!grouped[d.stage]) grouped[d.stage] = [];
      grouped[d.stage].push(d);
    });
    return grouped;
  }, [stages, deals]);

  const activeMobileStage = mobileStageId || stages[0]?.id || null;

  const handleMoveStage = (deal, stageId, lostReason = '') => {
    moveStageMutation.mutate({ dealId: deal.id, stageId, lostReason });
    if (activeDeal?.id === deal.id) {
      const targetStage = stages.find((s) => s.id === stageId);
      setActiveDeal({ ...deal, stage: stageId, stage_name: targetStage?.name || deal.stage_name });
    }
  };

  return (
    <div className="space-y-6">
      <CrmPageHeader
        title="Deals Pipeline"
        subtitle="Drag & drop opportunities across stages or tap any deal to inspect its 360° timeline"
        actions={
          <div className="flex items-center gap-2.5 flex-wrap">
            {pipelines.length > 1 && (
              <select
                value={currentPipeline?.id || ''}
                onChange={(e) => setSelectedPipelineId(e.target.value)}
                className="form-input !w-auto min-h-[44px] text-xs font-semibold"
              >
                {pipelines.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            )}
            <div className="inline-flex p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)]">
              <button
                type="button"
                onClick={() => setViewMode('board')}
                aria-label="Board view"
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  viewMode === 'board'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Squares2X2Icon className="w-4 h-4" />
                <span>Board</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="List view"
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <ListBulletIcon className="w-4 h-4" />
                <span>List</span>
              </button>
            </div>
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={() => setShowNewModal(true)}
              className="btn-primary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              <span>New Deal</span>
            </motion.button>
          </div>
        }
      />

      {errorBanner && (
        <div className="p-3 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-xs text-[var(--status-danger-text)]">
          {errorBanner}
        </div>
      )}

      {viewMode === 'list' ? (
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <th className="py-3.5 px-4 font-semibold">Deal</th>
                <th className="py-3.5 px-4 font-semibold">Account / Contact</th>
                <th className="py-3.5 px-4 font-semibold">Stage</th>
                <th className="py-3.5 px-4 font-semibold text-right">Value</th>
                <th className="py-3.5 px-4 font-semibold">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {deals.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[var(--text-muted)]">
                    No deals yet. Click &ldquo;New Deal&rdquo; to create your first opportunity.
                  </td>
                </tr>
              ) : (
                deals.map((deal) => (
                  <tr
                    key={deal.id}
                    onClick={() => setActiveDeal(deal)}
                    className="hover:bg-[var(--bg-primary)]/60 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-[var(--text-primary)]">{deal.title}</td>
                    <td className="py-3.5 px-4 text-[var(--text-muted)]">{deal.account_name || deal.contact_name || 'Direct Deal'}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                        {deal.stage_name}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold">{formatInr(deal.value)}</td>
                    <td className="py-3.5 px-4 text-[var(--text-muted)]">{deal.owner_name || 'Unassigned'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <>
      {/* Mobile Stage Filter Pills (< 768px) */}
      <div className="md:hidden flex gap-2 overflow-x-auto pb-1">
        {stages.map((s) => {
          const active = activeMobileStage === s.id;
          const count = (dealsByStage[s.id] || []).length;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setMobileStageId(s.id)}
              className={`relative min-h-[44px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                active
                  ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] border-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]'
              }`}
            >
              {s.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Mobile Single-Column Card List (< 768px) */}
      <div className="md:hidden space-y-3">
        {(dealsByStage[activeMobileStage] || []).map((deal) => (
          <motion.div
            key={deal.id}
            layout
            transition={CRM_MOTION.springResponsive}
            onClick={() => setActiveDeal(deal)}
            className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2 cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold text-sm text-[var(--text-primary)]">{deal.title}</div>
              {deal.is_rotten && <ExclamationTriangleIcon className="w-4 h-4 text-[var(--status-warning)] shrink-0" />}
            </div>
            {deal.custom_data?.meta_ads?.campaign_name && (
              <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#1877F2]/10 text-[#1877F2] truncate max-w-full">
                Meta · {deal.custom_data.meta_ads.campaign_name}
              </span>
            )}
            <div className="text-xs text-[var(--text-muted)]">
              {deal.account_name || deal.contact_name || 'Direct Deal'}
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="font-mono font-bold text-sm text-[var(--text-primary)]">
                {formatInr(deal.value)}
              </span>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">Tap to move / view</span>
            </div>
          </motion.div>
        ))}
        {(dealsByStage[activeMobileStage] || []).length === 0 && (
          <div className="p-8 rounded-2xl border border-dashed border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
            No deals in this stage.
          </div>
        )}
      </div>

      {/* Desktop / Tablet Fluid Multi-Column Kanban (>= 768px — fits all stages without horizontal cutoff) */}
      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5 items-start">
        {stages.map((stage) => {
          const colDeals = dealsByStage[stage.id] || [];
          const totalVal = colDeals.reduce((acc, d) => acc + Number(d.value || 0), 0);
          const isOver = dragOverStageId === stage.id;
          return (
            <div
              key={stage.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverStageId(stage.id);
              }}
              onDragLeave={() => setDragOverStageId(null)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverStageId(null);
                if (draggedDeal && draggedDeal.stage !== stage.id) {
                  if (stage.is_lost) {
                    setActiveDeal(draggedDeal);
                  } else {
                    handleMoveStage(draggedDeal, stage.id);
                  }
                }
                setDraggedDeal(null);
              }}
              className={`min-w-0 w-full flex flex-col gap-3 transition-colors rounded-2xl p-1 ${
                isOver ? 'bg-[var(--accent-primary)]/5 ring-1 ring-[var(--accent-primary)]/40' : ''
              }`}
            >
              <div className="flex items-center justify-between px-1 pb-2.5 border-b border-[var(--border-default)]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: stage.color || '#3B82F6' }} />
                  <span className="font-display text-xs font-bold truncate">{stage.name}</span>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">({colDeals.length})</span>
                </div>
                <span className="text-[11px] font-mono font-bold text-[var(--text-muted)]">
                  {formatInr(totalVal)}
                </span>
              </div>

              <div className="space-y-2.5 min-h-[120px]">
                {colDeals.map((deal) => (
                  <motion.div
                    key={deal.id}
                    layout
                    transition={CRM_MOTION.springResponsive}
                    draggable
                    onDragStart={() => setDraggedDeal(deal)}
                    onDragEnd={() => {
                      setDraggedDeal(null);
                      setDragOverStageId(null);
                    }}
                    onClick={() => setActiveDeal(deal)}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    className="p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]/60 cursor-pointer space-y-2 shadow-xs hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--text-primary)] leading-snug">{deal.title}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        {deal.is_rotten && (
                          <ExclamationTriangleIcon title="Rotting deal" className="w-3.5 h-3.5 text-[var(--status-warning)]" />
                        )}
                        {deal.is_locked && (
                          <LockClosedIcon title="Locked by manager" className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        )}
                      </div>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {deal.account_name || deal.contact_name || 'Direct Deal'}
                    </div>
                    {deal.custom_data?.meta_ads?.campaign_name && (
                      <div className="truncate">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#1877F2]/10 text-[#1877F2] truncate max-w-full">
                          Meta · {deal.custom_data.meta_ads.campaign_name}
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]/60">
                      <span className="font-mono font-bold text-xs text-[var(--text-primary)]">
                        {formatInr(deal.value)}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--text-muted)]">
                        {deal.owner_name || 'Unassigned'}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
        </>
      )}

      {/* New Deal Modal */}
      <CrmModal
        isOpen={showNewModal}
        onClose={() => setShowNewModal(false)}
        title="New Deal"
        subtitle="Link an account, contact, expected close date, and pipeline stage"
        maxWidth="max-w-xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newDealForm.title.trim() || !stages[0]) return;
            createDealMutation.mutate({
              pipeline: currentPipeline.id,
              stage: newDealForm.stage || stages[0].id,
              title: newDealForm.title.trim(),
              value: Number(newDealForm.value || 0),
              account: newDealForm.account || null,
              primary_contact: newDealForm.primary_contact || null,
              expected_close_date: newDealForm.expected_close_date || null,
              source: newDealForm.source || 'direct',
              next_step: newDealForm.next_step.trim(),
              notes: newDealForm.notes.trim(),
              custom_data: newDealForm.custom_data,
            });
          }}
          className="space-y-4"
        >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="form-label">Deal Title *</label>
                <input
                  type="text"
                  required
                  value={newDealForm.title}
                  onChange={(e) => setNewDealForm({ ...newDealForm, title: e.target.value })}
                  placeholder="e.g. Prestige Tower 3BHK / Annual Retainer"
                  className="form-input min-h-[44px]"
                />
              </div>
              <div>
                <label className="form-label">Estimated Value (INR)</label>
                <input
                  type="number"
                  min="0"
                  value={newDealForm.value}
                  onChange={(e) => setNewDealForm({ ...newDealForm, value: e.target.value })}
                  placeholder="150000"
                  className="form-input min-h-[44px]"
                />
              </div>
              <div>
                <label className="form-label">Initial Stage</label>
                <select
                  value={newDealForm.stage || stages[0]?.id || ''}
                  onChange={(e) => setNewDealForm({ ...newDealForm, stage: e.target.value })}
                  className="form-input min-h-[44px] text-xs"
                >
                  {stages.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.win_probability ?? 0}%)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">Account / Company</label>
                <select
                  value={newDealForm.account}
                  onChange={(e) => setNewDealForm({ ...newDealForm, account: e.target.value })}
                  className="form-input min-h-[44px] text-xs"
                >
                  <option value="">-- Optional Account --</option>
                  {accountsList.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">Primary Contact</label>
                <select
                  value={newDealForm.primary_contact}
                  onChange={(e) => setNewDealForm({ ...newDealForm, primary_contact: e.target.value })}
                  className="form-input min-h-[44px] text-xs"
                >
                  <option value="">-- Optional Contact --</option>
                  {contactsList.map((c) => (
                    <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">Expected Close Date</label>
                <input
                  type="date"
                  value={newDealForm.expected_close_date}
                  onChange={(e) => setNewDealForm({ ...newDealForm, expected_close_date: e.target.value })}
                  className="form-input min-h-[44px] text-xs"
                />
              </div>
              <div>
                <label className="form-label">Lead Source</label>
                <select
                  value={newDealForm.source}
                  onChange={(e) => setNewDealForm({ ...newDealForm, source: e.target.value })}
                  className="form-input min-h-[44px] text-xs"
                >
                  <option value="direct">Direct</option>
                  <option value="webform">Web Form</option>
                  <option value="cold_call">Cold Call</option>
                  <option value="referral">Referral</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="ads">Paid Ads</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="form-label">Next Step</label>
                <input
                  type="text"
                  value={newDealForm.next_step}
                  onChange={(e) => setNewDealForm({ ...newDealForm, next_step: e.target.value })}
                  placeholder="e.g. Send proposal & schedule discovery call"
                  className="form-input min-h-[44px] text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="form-label">Description / Notes</label>
                <textarea
                  rows={2}
                  value={newDealForm.notes}
                  onChange={(e) => setNewDealForm({ ...newDealForm, notes: e.target.value })}
                  placeholder="Key requirements, budget notes, decision makers..."
                  className="form-input text-xs w-full"
                />
              </div>
            </div>
            <DynamicCustomFields
              entityType="deal"
              values={newDealForm.custom_data}
              onChange={(cd) => setNewDealForm({ ...newDealForm, custom_data: cd })}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createDealMutation.isPending}
                className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]"
              >
                {createDealMutation.isPending ? 'Creating...' : 'Create Deal'}
              </button>
            </div>
          </form>
      </CrmModal>

      {/* Deal 360 Detail Drawer */}
      <DealDetailDrawer
        deal={activeDeal}
        stages={stages}
        onClose={() => setActiveDeal(null)}
        onMoveStage={handleMoveStage}
        onDealUpdated={(updated) => {
          setActiveDeal(updated);
          queryClient.invalidateQueries({ queryKey: ['crm', 'deals', currentPipeline?.id] });
        }}
      />
    </div>
  );
}
