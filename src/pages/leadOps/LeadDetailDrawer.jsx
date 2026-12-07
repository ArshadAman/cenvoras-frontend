import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  CheckCircleIcon,
  LockClosedIcon,
  LockOpenIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PhoneIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { leadOpsApi } from '../../api/leadOps';
import {
  backdropVariants,
  drawerSlideVariants,
  LEAD_OPS_DURATION,
} from '../../utils/motion';
import {
  CallOutcomeBadge,
  LeadStatusBadge,
  ManagerLockBadge,
} from './LeadOpsShared';

const OUTCOMES = [
  { value: 'interested', label: 'Interested' },
  { value: 'callback', label: 'Callback' },
  { value: 'no_answer', label: 'No Answer' },
  { value: 'not_interested', label: 'Not Interested' },
  { value: 'wrong_number', label: 'Wrong Number' },
];

export default function LeadDetailDrawer({
  leadId,
  onClose,
  canManageLocks = false,
  canEditLead = false,
  campaignId,
  onNextLead,
  hasNextLead = false,
}) {
  const prefersReduced = useReducedMotion();
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState('interested');
  const [notes, setNotes] = useState('');
  const [isEditingContact, setIsEditingContact] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', phone: '', email: '', company: '' });

  useEffect(() => {
    if (!leadId) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [leadId, onClose]);

  const { data: lead, isLoading } = useQuery({
    queryKey: ['lead-ops-lead', leadId],
    queryFn: () => leadOpsApi.getLead(leadId).then((r) => r.data),
    enabled: Boolean(leadId),
  });

  useEffect(() => {
    setIsEditingContact(false);
    if (lead) {
      setEditForm({
        name: lead.name || '',
        phone: lead.phone || '',
        email: lead.email || '',
        company: lead.company || '',
      });
    }
  }, [lead]);

  const invalidateLead = () => {
    queryClient.invalidateQueries({ queryKey: ['lead-ops-lead', leadId] });
    queryClient.invalidateQueries({ queryKey: ['lead-ops-leads'] });
    if (campaignId) {
      queryClient.invalidateQueries({ queryKey: ['lead-ops-campaign', campaignId] });
    }
    queryClient.invalidateQueries({ queryKey: ['my-lead-ops'] });
  };

  const logCallMutation = useMutation({
    mutationFn: ({ andNext = false } = {}) =>
      leadOpsApi.logCallAttempt(leadId, { outcome, notes }).then((res) => ({ res, andNext })),
    onSuccess: ({ andNext }) => {
      toast.success('Call outcome logged');
      setNotes('');
      invalidateLead();
      if (andNext && onNextLead) onNextLead();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || err?.response?.data?.error || 'Could not log call'),
  });

  const updateLeadMutation = useMutation({
    mutationFn: (payload) => leadOpsApi.updateLead(leadId, payload),
    onSuccess: () => {
      toast.success('Lead updated');
      setIsEditingContact(false);
      invalidateLead();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || err?.response?.data?.error || 'Could not update lead'),
  });

  const deleteLeadMutation = useMutation({
    mutationFn: () => leadOpsApi.deleteLead(leadId),
    onSuccess: () => {
      toast.success('Lead deleted');
      invalidateLead();
      onClose();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || err?.response?.data?.error || 'Could not delete lead'),
  });

  const submitApprovalMutation = useMutation({
    mutationFn: () => leadOpsApi.submitForApproval(leadId),
    onSuccess: () => {
      toast.success('Lead submitted for approval');
      invalidateLead();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not submit for approval'),
  });

  const toggleLockMutation = useMutation({
    mutationFn: () => leadOpsApi.toggleLeadLock(leadId),
    onSuccess: () => {
      toast.success(lead?.locked_by_manager ? 'Lead unlocked' : 'Lead locked by Manager');
      invalidateLead();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not toggle lock'),
  });

  const isLockedForCurrent = Boolean(lead?.locked_by_manager) && !canManageLocks;
  const metadataEntries = Object.entries(lead?.metadata || {});

  return (
    <AnimatePresence>
      {leadId && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Lead details"
        >
          <Motion.div
            variants={prefersReduced ? undefined : backdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />

          <Motion.aside
            variants={prefersReduced ? undefined : drawerSlideVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            transition={prefersReduced ? { duration: LEAD_OPS_DURATION.instant } : undefined}
            className="relative z-10 w-full max-w-lg h-full bg-[var(--bg-elevated)] border-l border-[var(--border-default)] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Sticky Drawer Header */}
            <div className="p-5 border-b border-[var(--border-subtle)] flex items-start justify-between gap-3 bg-[var(--bg-surface)]/80 backdrop-blur-md">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  {lead && <LeadStatusBadge status={lead.status} />}
                  <ManagerLockBadge locked={lead?.locked_by_manager} />
                </div>
                <h2 className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)] truncate">
                  {isLoading ? 'Loading lead...' : lead?.name || 'Lead Details'}
                </h2>
                {lead?.company && (
                  <p className="text-xs text-[var(--text-secondary)] truncate">{lead.company}</p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {canManageLocks && lead && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleLockMutation.mutate()}
                      aria-label={lead.locked_by_manager ? 'Unlock lead' : 'Lock lead'}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {lead.locked_by_manager ? (
                        <LockClosedIcon className="w-5 h-5 text-[var(--status-warning-text)]" />
                      ) : (
                        <LockOpenIcon className="w-5 h-5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={deleteLeadMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`Delete lead "${lead.name}"?`)) {
                          deleteLeadMutation.mutate();
                        }
                      }}
                      aria-label="Delete lead"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--status-danger-border)] text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] cursor-pointer disabled:opacity-50"
                    >
                      <TrashIcon className="w-5 h-5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close drawer"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] cursor-pointer"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {lead && (
                <>
                  {/* Contact Info */}
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2 pb-1">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Contact Details
                      </span>
                      {(canEditLead || canManageLocks) && !isLockedForCurrent && (
                        <button
                          type="button"
                          onClick={() => setIsEditingContact((v) => !v)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                        >
                          <PencilSquareIcon className="w-3.5 h-3.5" />
                          <span>{isEditingContact ? 'Cancel' : 'Edit'}</span>
                        </button>
                      )}
                    </div>

                    {isEditingContact ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          updateLeadMutation.mutate(editForm);
                        }}
                        className="space-y-2.5"
                      >
                        <input
                          type="text"
                          required
                          value={editForm.name}
                          onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                          placeholder="Lead Name *"
                          className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-xs text-[var(--text-primary)]"
                        />
                        <input
                          type="text"
                          required
                          value={editForm.phone}
                          onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                          placeholder="Phone *"
                          className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-xs text-[var(--text-primary)] font-mono"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="email"
                            value={editForm.email}
                            onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                            placeholder="Email"
                            className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-xs text-[var(--text-primary)]"
                          />
                          <input
                            type="text"
                            value={editForm.company}
                            onChange={(e) => setEditForm((p) => ({ ...p, company: e.target.value }))}
                            placeholder="Company"
                            className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] text-xs text-[var(--text-primary)]"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={updateLeadMutation.isPending}
                            className="min-h-[36px] px-3.5 rounded-xl bg-[var(--action-primary)] text-[var(--action-primary-text)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {updateLeadMutation.isPending ? 'Saving...' : 'Save Changes'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-[var(--text-muted)]">Phone</span>
                          <a
                            href={`tel:${lead.phone}`}
                            className="inline-flex items-center gap-1.5 font-mono font-semibold text-[var(--accent-primary)] hover:underline min-h-[36px]"
                          >
                            <PhoneIcon className="w-4 h-4" />
                            <span>{lead.phone}</span>
                          </a>
                        </div>
                        {lead.email && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-[var(--text-muted)]">Email</span>
                            <span className="text-xs text-[var(--text-primary)] truncate">
                              {lead.email}
                            </span>
                          </div>
                        )}
                        {lead.source && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-[var(--text-muted)]">Source</span>
                            <span className="text-xs text-[var(--text-secondary)]">{lead.source}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Quick Call Logger */}
                  <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
                    <h3 className="text-sm font-bold font-['Outfit'] text-[var(--text-primary)]">
                      Log Call Attempt
                    </h3>

                    <div className="flex flex-wrap gap-2">
                      {OUTCOMES.map((item) => {
                        const active = outcome === item.value;
                        return (
                          <button
                            key={item.value}
                            type="button"
                            disabled={isLockedForCurrent}
                            onClick={() => setOutcome(item.value)}
                            className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                              active
                                ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)] border-[var(--accent-primary)]'
                                : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>

                    <textarea
                      rows={2}
                      disabled={isLockedForCurrent}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Call notes, next callback time, or prospect objections..."
                      className="w-full rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] p-3 text-sm text-[var(--text-primary)] disabled:opacity-50"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      {['called', 'cold_call_assigned', 'new'].includes(lead.status) && (
                        <button
                          type="button"
                          disabled={isLockedForCurrent || submitApprovalMutation.isPending}
                          onClick={() => submitApprovalMutation.mutate()}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircleIcon className="w-4 h-4" />
                          <span>Submit for Approval</span>
                        </button>
                      )}

                      <div className="ml-auto flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isLockedForCurrent || logCallMutation.isPending}
                          onClick={() => logCallMutation.mutate({ andNext: false })}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <PaperAirplaneIcon className="w-4 h-4" />
                          <span>{logCallMutation.isPending ? 'Saving...' : 'Save Call Log'}</span>
                        </button>
                        {hasNextLead && onNextLead && (
                          <button
                            type="button"
                            disabled={isLockedForCurrent || logCallMutation.isPending}
                            onClick={() => logCallMutation.mutate({ andNext: true })}
                            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl border border-[var(--action-primary-border)] bg-[var(--action-primary-bg)] text-[var(--accent-primary)] text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                          >
                            <span>Save &amp; Next</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </section>

                  {/* Extra Excel Metadata */}
                  {metadataEntries.length > 0 && (
                    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Imported Metadata
                      </h3>
                      <dl className="grid grid-cols-2 gap-2 text-xs">
                        {metadataEntries.map(([k, v]) => (
                          <div key={k} className="bg-[var(--bg-elevated)] rounded-lg p-2">
                            <dt className="text-[var(--text-muted)] truncate">{k}</dt>
                            <dd className="text-[var(--text-primary)] font-medium truncate">
                              {String(v ?? '-')}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  )}

                  {/* Call History (LeadCallLog) */}
                  <section className="space-y-2.5">
                    <h3 className="text-sm font-bold font-['Outfit'] text-[var(--text-primary)]">
                      Call History ({lead.call_logs?.length || 0})
                    </h3>
                    {!lead.call_logs || lead.call_logs.length === 0 ? (
                      <p className="text-xs text-[var(--text-muted)]">No call attempts logged yet.</p>
                    ) : (
                      <ul className="space-y-2">
                        {lead.call_logs.map((log) => (
                          <li
                            key={log.id}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <CallOutcomeBadge outcome={log.outcome} />
                              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                                {log.called_at
                                  ? new Date(log.called_at).toLocaleString()
                                  : ''}
                              </span>
                            </div>
                            {log.notes && (
                              <p className="text-xs text-[var(--text-secondary)]">{log.notes}</p>
                            )}
                            {log.caller_name && (
                              <p className="text-[11px] text-[var(--text-muted)]">
                                By {log.caller_name}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </>
              )}
            </div>
          </Motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
