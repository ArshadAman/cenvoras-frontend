import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  CalendarDaysIcon,
  CheckIcon,
  ClockIcon,
  ExclamationCircleIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { CRM_MOTION, TAP_FEEDBACK } from '../../styles/crmMotionTokens';

const TASK_TYPES = [
  { id: 'follow_up', label: 'Follow-up' },
  { id: 'callback', label: 'Callback' },
  { id: 'call', label: 'Call' },
  { id: 'site_visit', label: 'Site Visit' },
  { id: 'meeting', label: 'Meeting' },
  { id: 'email', label: 'Email' },
  { id: 'todo', label: 'To-Do' },
];

export default function CrmTasks() {
  const queryClient = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    title: '',
    task_type: 'follow_up',
    priority: 'medium',
    due_at: new Date(Date.now() + 3600 * 1000).toISOString().slice(0, 16),
    description: '',
  });

  const agendaQuery = useQuery({
    queryKey: ['crm', 'tasks', 'agenda'],
    queryFn: crmApi.getTaskAgenda,
  });

  const createMutation = useMutation({
    mutationFn: (payload) => crmApi.createTask(payload),
    onSuccess: () => {
      setShowNew(false);
      setForm({ ...form, title: '', description: '' });
      queryClient.invalidateQueries({ queryKey: ['crm', 'tasks'] });
    },
  });

  const completeMutation = useMutation({
    mutationFn: (id) => crmApi.completeTask(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'tasks'] });
    },
  });

  const overdue = agendaQuery.data?.overdue || [];
  const today = agendaQuery.data?.today || [];
  const upcoming = agendaQuery.data?.upcoming || [];

  const renderBucket = (title, items, badgeClass, Icon) => (
    <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-[var(--accent-primary)]" />
          <h2 className="font-display text-sm font-bold">{title}</h2>
        </div>
        <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold ${badgeClass}`}>
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)] py-4 text-center">All clear here.</p>
      ) : (
        <div className="space-y-2.5">
          {items.map((t) => (
            <motion.div
              key={t.id}
              layout
              transition={CRM_MOTION.springResponsive}
              className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] flex items-start justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="text-xs font-bold text-[var(--text-primary)]">{t.title}</div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {t.task_type.replace('_', ' ')} · {new Date(t.due_at).toLocaleString()}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {t.lead_name && (
                    <Link
                      to={t.campaign_id ? `/lead-ops/campaigns/${t.campaign_id}` : '/lead-ops/dashboard'}
                      className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 hover:underline"
                    >
                      Lead: {t.lead_name}
                    </Link>
                  )}
                  {t.deal_title && (
                    <Link
                      to="/crm/deals"
                      className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] hover:underline"
                    >
                      Deal: {t.deal_title}
                    </Link>
                  )}
                  {t.assigned_employee_name && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                      Owner: {t.assigned_employee_name}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                    {t.reminder_15m_sent ? 'Reminder Sent' : '15m Reminder Armed'}
                  </span>
                </div>
              </div>
              <motion.button
                type="button"
                {...TAP_FEEDBACK}
                onClick={() => completeMutation.mutate(t.id)}
                aria-label="Mark task complete"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--status-success)] hover:text-[var(--status-success)] cursor-pointer shrink-0"
              >
                <CheckIcon className="w-4 h-4" />
              </motion.button>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.875rem)]">
            Tasks &amp; Agenda
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Callbacks, site visits &amp; follow-ups with automated 15-minute reminders
          </p>
        </div>
        <motion.button
          type="button"
          {...TAP_FEEDBACK}
          onClick={() => setShowNew(true)}
          className="btn-primary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <PlusIcon className="w-4 h-4" />
          <span>New Task</span>
        </motion.button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {renderBucket('Overdue', overdue, 'bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]', ExclamationCircleIcon)}
        {renderBucket('Today', today, 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]', ClockIcon)}
        {renderBucket('Upcoming', upcoming, 'bg-[var(--bg-primary)] text-[var(--text-muted)]', CalendarDaysIcon)}
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate({ ...form, due_at: new Date(form.due_at).toISOString() });
            }}
            className="w-full max-w-md p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
          >
            <h2 className="font-display text-lg font-bold">New Follow-Up Task</h2>
            <div>
              <label className="form-label">Title *</label>
              <input required className="form-input min-h-[44px]" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Call back about 3BHK site visit" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="form-label">Type</label>
                <select className="form-input min-h-[44px] text-xs" value={form.task_type} onChange={(e) => setForm({ ...form, task_type: e.target.value })}>
                  {TASK_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Priority</label>
                <select className="form-input min-h-[44px] text-xs" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div>
              <label className="form-label">Due Date &amp; Time *</label>
              <input type="datetime-local" required className="form-input min-h-[44px] text-xs" value={form.due_at} onChange={(e) => setForm({ ...form, due_at: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNew(false)} className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]">Cancel</button>
              <button type="submit" disabled={createMutation.isPending} className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]">
                {createMutation.isPending ? 'Saving...' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
