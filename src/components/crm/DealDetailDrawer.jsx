import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowTopRightOnSquareIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
  PencilSquareIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { getMetaAdUrl } from '../../utils/metaDeepLinks';
import {
  CRM_MOTION,
  TAP_FEEDBACK,
} from '../../styles/crmMotionTokens';

export default function DealDetailDrawer({ deal, stages = [], onClose, onMoveStage, onDealUpdated }) {
  const [noteText, setNoteText] = useState('');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [lostReasonModal, setLostReasonModal] = useState(null);
  const [lostReason, setLostReason] = useState('');
  const queryClient = useQueryClient();

  useEffect(() => {
    if (deal) {
      setEditForm({
        title: deal.title || '',
        value: deal.value ?? 0,
        account: deal.account || '',
        primary_contact: deal.primary_contact || '',
        expected_close_date: deal.expected_close_date || '',
        source: deal.source || 'direct',
        next_step: deal.next_step || '',
        notes: deal.notes || '',
      });
      setEditing(false);
    }
  }, [deal]);

  useEffect(() => {
    if (!deal) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deal, onClose]);

  const accountsQuery = useQuery({
    queryKey: ['crm', 'accounts', 'drawer-picker'],
    queryFn: () => crmApi.listAccounts({}),
    enabled: Boolean(editing),
  });
  const contactsQuery = useQuery({
    queryKey: ['crm', 'contacts', 'drawer-picker'],
    queryFn: () => crmApi.listContacts({}),
    enabled: Boolean(editing),
  });
  const updateDealMutation = useMutation({
    mutationFn: (payload) => crmApi.updateDeal(deal.id, payload),
    onSuccess: (updated) => {
      setEditing(false);
      if (onDealUpdated) onDealUpdated(updated);
    },
  });

  const deleteDealMutation = useMutation({
    mutationFn: () => crmApi.deleteDeal(deal.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'deals'] });
      queryClient.invalidateQueries({ queryKey: ['crm', 'analytics'] });
      if (onDealUpdated) onDealUpdated(null);
      onClose();
    },
  });

  const activitiesQuery = useQuery({
    queryKey: ['crm', 'activities', 'deal', deal?.id],
    queryFn: () => crmApi.listActivities({ deal: deal.id, limit: 25 }),
    enabled: Boolean(deal?.id),
  });

  const addNoteMutation = useMutation({
    mutationFn: (body) =>
      crmApi.createActivity({
        activity_type: 'note',
        subject: 'Deal Note',
        body,
        deal: deal.id,
        contact: deal.primary_contact || null,
        account: deal.account || null,
      }),
    onSuccess: () => {
      setNoteText('');
      queryClient.invalidateQueries({ queryKey: ['crm', 'activities', 'deal', deal.id] });
    },
  });

  if (!deal || typeof document === 'undefined') return null;

  const handleStageSelect = (stage) => {
    if (stage.id === deal.stage) return;
    if (stage.is_lost) {
      setLostReasonModal(stage);
      return;
    }
    onMoveStage(deal, stage.id, '');
  };

  return createPortal(
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:justify-end p-0 sm:p-4 bg-black/60 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        {/* Responsive Bottom Sheet (<640px) / Floating Inspector Card (>=640px) */}
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={CRM_MOTION.springSoft}
          className="relative z-10 w-full sm:w-[540px] max-w-full h-[92dvh] sm:h-[calc(100dvh-2rem)] bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Mobile drag bar */}
          <div className="sm:hidden pt-2.5 flex justify-center shrink-0">
            <div className="w-10 h-1 rounded-full bg-[var(--border-default)]" />
          </div>

          {/* Header */}
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3 shrink-0">
            <div className="min-w-0 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[var(--accent-primary)]/12 text-[var(--accent-primary)] border border-[var(--accent-primary)]/25">
                  {deal.stage_name}
                </span>
                {deal.is_rotten && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--status-warning-bg)] text-[var(--status-warning)]">
                    <ExclamationTriangleIcon className="w-3.5 h-3.5" /> Rotting
                  </span>
                )}
                {deal.is_locked && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--bg-primary)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                    <LockClosedIcon className="w-3.5 h-3.5" /> Locked
                  </span>
                )}
              </div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)] truncate">
                {deal.title}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {deal.account_name || deal.contact_name || 'No linked contact'} ·{' '}
                <span className="font-mono font-bold text-[var(--text-primary)]">
                  {deal.currency || 'INR'} {Number(deal.value || 0).toLocaleString('en-IN')}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Edit deal details"
                onClick={() => setEditing((v) => !v)}
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  editing
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]'
                    : 'border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <PencilSquareIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Delete deal"
                disabled={deleteDealMutation.isPending}
                onClick={() => {
                  if (window.confirm(`Delete deal "${deal.title}"?`)) {
                    deleteDealMutation.mutate();
                  }
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-default)] text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
              >
                <TrashIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Close deal drawer"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {/* Stage Switcher */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Pipeline Stage
                </span>
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  {editing ? 'Hide Editor' : 'Edit Details & Links'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {stages.map((s) => {
                  const active = s.id === deal.stage;
                  return (
                    <motion.button
                      key={s.id}
                      type="button"
                      {...TAP_FEEDBACK}
                      onClick={() => handleStageSelect(s)}
                      className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)] border-[var(--accent-primary)] shadow-sm'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {s.name}
                    </motion.button>
                  );
                })}
              </div>
              {deal.custom_data?.meta_ads && (
                <div className="mt-3 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#1877F2]/10 text-[#1877F2]">
                      Meta · {deal.custom_data.meta_ads.campaign_name || 'Meta Lead Ad'}
                    </span>
                    {deal.custom_data.meta_ads.ad_name && (
                      <div className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
                        Ad: {deal.custom_data.meta_ads.ad_name}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {deal.custom_data.meta_ads.ad_id && (
                      <a
                        href={getMetaAdUrl('', deal.custom_data.meta_ads.ad_id)}
                        target="_blank"
                        rel="noreferrer"
                        className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold inline-flex items-center gap-1 hover:border-[var(--accent-primary)]/60"
                      >
                        <span>Open Ad in Meta</span>
                        <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <Link
                      to={`/crm/ads/meta/campaigns/new?audience_stage=${encodeURIComponent(deal.stage_name || '')}`}
                      className="min-h-[36px] px-2.5 rounded-lg bg-[#1877F2] text-white text-[11px] font-semibold inline-flex items-center"
                    >
                      Retarget This Stage
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {editing && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateDealMutation.mutate({
                    title: editForm.title,
                    value: Number(editForm.value || 0),
                    account: editForm.account || null,
                    primary_contact: editForm.primary_contact || null,
                    expected_close_date: editForm.expected_close_date || null,
                    source: editForm.source || 'direct',
                    next_step: editForm.next_step || '',
                    notes: editForm.notes || '',
                  });
                }}
                className="p-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-primary)] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="form-label">Deal Title</label>
                    <input className="form-input text-xs min-h-[42px]" value={editForm.title || ''} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Value (INR)</label>
                    <input type="number" min="0" className="form-input text-xs min-h-[42px]" value={editForm.value ?? ''} onChange={(e) => setEditForm({ ...editForm, value: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Expected Close Date</label>
                    <input type="date" className="form-input text-xs min-h-[42px]" value={editForm.expected_close_date || ''} onChange={(e) => setEditForm({ ...editForm, expected_close_date: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Account</label>
                    <select className="form-input text-xs min-h-[42px]" value={editForm.account || ''} onChange={(e) => setEditForm({ ...editForm, account: e.target.value })}>
                      <option value="">-- Unlinked --</option>
                      {(accountsQuery.data?.results || accountsQuery.data || []).map((a) => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Primary Contact</label>
                    <select className="form-input text-xs min-h-[42px]" value={editForm.primary_contact || ''} onChange={(e) => setEditForm({ ...editForm, primary_contact: e.target.value })}>
                      <option value="">-- Unlinked --</option>
                      {(contactsQuery.data?.results || contactsQuery.data || []).map((c) => (
                        <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="form-label">Next Step</label>
                    <input className="form-input text-xs min-h-[42px]" value={editForm.next_step || ''} onChange={(e) => setEditForm({ ...editForm, next_step: e.target.value })} />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button type="submit" disabled={updateDealMutation.isPending} className="btn-primary !text-xs !py-2.5 px-5 min-h-[42px]">
                    {updateDealMutation.isPending ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            )}

            {lostReasonModal && (
              <div className="p-4 rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] space-y-3">
                <div className="text-xs font-bold text-[var(--status-danger-text)]">
                  Lost Reason Required for &ldquo;{lostReasonModal.name}&rdquo;
                </div>
                <input
                  type="text"
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  placeholder="e.g. Budget mismatch, went with competitor..."
                  className="form-input text-xs min-h-[42px]"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setLostReasonModal(null)}
                    className="btn-secondary !text-xs !py-2 px-3 min-h-[40px]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!lostReason.trim()}
                    onClick={() => {
                      onMoveStage(deal, lostReasonModal.id, lostReason.trim());
                      setLostReasonModal(null);
                      setLostReason('');
                    }}
                    className="btn-primary !text-xs !py-2 px-4 min-h-[40px]"
                  >
                    Confirm Lost
                  </button>
                </div>
              </div>
            )}

            {/* Quick Cross-Navigation */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Connected Workspace
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <Link to="/crm/contacts" className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-default)] text-xs font-semibold flex items-center justify-center hover:border-[var(--accent-primary)] transition-colors">
                  Contacts
                </Link>
                <Link to="/crm/accounts" className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-default)] text-xs font-semibold flex items-center justify-center hover:border-[var(--accent-primary)] transition-colors">
                  Accounts
                </Link>
                <Link to="/crm/tasks" className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-default)] text-xs font-semibold flex items-center justify-center hover:border-[var(--accent-primary)] transition-colors">
                  Tasks
                </Link>
                <Link to="/crm/billing" className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-default)] text-xs font-semibold flex items-center justify-center hover:border-[var(--accent-primary)] transition-colors text-center">
                  Quote / Bill
                </Link>
              </div>
            </div>

            {/* Add Quick Note */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (noteText.trim()) addNoteMutation.mutate(noteText.trim());
              }}
              className="space-y-2.5"
            >
              <label className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                Add Timeline Note
              </label>
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Log a call summary, site visit update, or next step..."
                className="form-input text-xs w-full"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!noteText.trim() || addNoteMutation.isPending}
                  className="btn-primary !text-xs !py-2.5 px-5 min-h-[42px]"
                >
                  {addNoteMutation.isPending ? 'Saving...' : 'Add Note'}
                </button>
              </div>
            </form>

            {/* Timeline */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--text-muted)]">
                360° Activity Timeline
              </div>
              {activitiesQuery.isLoading ? (
                <div className="space-y-2 animate-pulse">
                  <div className="h-14 rounded-xl bg-[var(--bg-primary)]" />
                  <div className="h-14 rounded-xl bg-[var(--bg-primary)]" />
                </div>
              ) : (activitiesQuery.data?.results || activitiesQuery.data || []).length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center rounded-2xl border border-dashed border-[var(--border-subtle)]">
                  No activity recorded yet. Add a note or move stages above.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {(activitiesQuery.data?.results || activitiesQuery.data || []).map((act) => (
                    <div
                      key={act.id}
                      className="py-3 first:pt-1 last:pb-1 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">{act.subject}</span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {new Date(act.created_at).toLocaleString()}
                        </span>
                      </div>
                      {act.body && <p className="text-[var(--text-muted)]">{act.body}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
