import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ExclamationTriangleIcon,
  LockClosedIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import {
  CRM_MOTION,
  DRAWER_RIGHT_VARIANTS,
  SHEET_BOTTOM_VARIANTS,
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

  if (!deal) return null;

  const handleStageSelect = (stage) => {
    if (stage.id === deal.stage) return;
    if (stage.is_lost) {
      setLostReasonModal(stage);
      return;
    }
    onMoveStage(deal, stage.id, '');
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex justify-end items-end md:items-stretch">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={CRM_MOTION.fast}
          onClick={onClose}
          className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        />

        {/* Desktop Right Drawer / Mobile Bottom Sheet */}
        <motion.div
          variants={typeof window !== 'undefined' && window.innerWidth < 768 ? SHEET_BOTTOM_VARIANTS : DRAWER_RIGHT_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
          className="relative z-10 w-full md:w-[520px] h-[92dvh] md:h-full bg-[var(--bg-surface)] border-t md:border-t-0 md:border-l border-[var(--border-subtle)] rounded-t-3xl md:rounded-none flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="p-5 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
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
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)] mt-1.5 truncate">
                {deal.title}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {deal.account_name || deal.contact_name || 'No linked contact'} ·{' '}
                <span className="font-mono font-bold text-[var(--text-primary)]">
                  {deal.currency} {Number(deal.value || 0).toLocaleString('en-IN')}
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                aria-label="Delete deal"
                disabled={deleteDealMutation.isPending}
                onClick={() => {
                  if (window.confirm(`Delete deal "${deal.title}"?`)) {
                    deleteDealMutation.mutate();
                  }
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
              >
                <TrashIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Close deal drawer"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-muted)] cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            {/* Stage Switcher */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Move Stage
                </div>
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  {editing ? 'Close Edit' : 'Edit Details & Links'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {stages.map((s) => {
                  const active = s.id === deal.stage;
                  return (
                    <motion.button
                      key={s.id}
                      type="button"
                      {...TAP_FEEDBACK}
                      onClick={() => handleStageSelect(s)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)] border-[var(--accent-primary)]'
                          : 'bg-[var(--bg-primary)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {s.name}
                    </motion.button>
                  );
                })}
              </div>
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
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="form-label">Deal Title</label>
                    <input className="form-input text-xs min-h-[40px]" value={editForm.title || ''} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Value (INR)</label>
                    <input type="number" min="0" className="form-input text-xs min-h-[40px]" value={editForm.value ?? ''} onChange={(e) => setEditForm({ ...editForm, value: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Expected Close Date</label>
                    <input type="date" className="form-input text-xs min-h-[40px]" value={editForm.expected_close_date || ''} onChange={(e) => setEditForm({ ...editForm, expected_close_date: e.target.value })} />
                  </div>
                  <div>
                    <label className="form-label">Account</label>
                    <select className="form-input text-xs min-h-[40px]" value={editForm.account || ''} onChange={(e) => setEditForm({ ...editForm, account: e.target.value })}>
                      <option value="">-- Unlinked --</option>
                      {(accountsQuery.data?.results || accountsQuery.data || []).map((a) => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Primary Contact</label>
                    <select className="form-input text-xs min-h-[40px]" value={editForm.primary_contact || ''} onChange={(e) => setEditForm({ ...editForm, primary_contact: e.target.value })}>
                      <option value="">-- Unlinked --</option>
                      {(contactsQuery.data?.results || contactsQuery.data || []).map((c) => (
                        <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="form-label">Next Step</label>
                    <input className="form-input text-xs min-h-[40px]" value={editForm.next_step || ''} onChange={(e) => setEditForm({ ...editForm, next_step: e.target.value })} />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button type="submit" disabled={updateDealMutation.isPending} className="btn-primary !text-xs !py-2 px-4 min-h-[38px]">
                    {updateDealMutation.isPending ? 'Saving...' : 'Save Deal'}
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              <Link to="/crm/contacts" className="px-2.5 py-1 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-semibold hover:border-[var(--accent-primary)]">
                Contacts
              </Link>
              <Link to="/crm/accounts" className="px-2.5 py-1 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-semibold hover:border-[var(--accent-primary)]">
                Accounts
              </Link>
              <Link to="/crm/tasks" className="px-2.5 py-1 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-semibold hover:border-[var(--accent-primary)]">
                Tasks
              </Link>
              <Link to="/crm/billing" className="px-2.5 py-1 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-semibold hover:border-[var(--accent-primary)]">
                Create Quote / Invoice
              </Link>
            </div>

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
                  className="form-input text-xs"
                />
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setLostReasonModal(null)}
                    className="btn-secondary !text-xs !py-2 px-3 min-h-[36px]"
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
                    className="btn-primary !text-xs !py-2 px-4 min-h-[36px]"
                  >
                    Confirm Lost
                  </button>
                </div>
              </div>
            )}

            {/* Add Quick Note */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (noteText.trim()) addNoteMutation.mutate(noteText.trim());
              }}
              className="space-y-2"
            >
              <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
                Add Timeline Note
              </label>
              <textarea
                rows={2}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Log a call summary, site visit update, or next step..."
                className="form-input text-xs w-full"
              />
              <div className="flex justify-end">
                <motion.button
                  type="submit"
                  {...TAP_FEEDBACK}
                  disabled={!noteText.trim() || addNoteMutation.isPending}
                  className="btn-primary !text-xs !py-2 px-4 min-h-[40px] cursor-pointer"
                >
                  {addNoteMutation.isPending ? 'Saving...' : 'Add Note'}
                </motion.button>
              </div>
            </form>

            {/* 360 Timeline */}
            <div>
              <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                360° Activity Timeline
              </div>
              <div className="space-y-2.5">
                {(activitiesQuery.data?.results || []).map((act) => (
                  <div
                    key={act.id}
                    className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{act.subject}</span>
                      <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                        {new Date(act.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    {act.body && <p className="text-[var(--text-muted)] leading-relaxed">{act.body}</p>}
                  </div>
                ))}
                {activitiesQuery.data?.results?.length === 0 && (
                  <p className="text-xs text-[var(--text-muted)] text-center py-4">No activity recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
