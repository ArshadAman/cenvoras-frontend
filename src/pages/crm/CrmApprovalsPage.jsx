import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { ArrowTopRightOnSquareIcon, TrashIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

const STATUS_FILTERS = ['all', 'pending', 'approved', 'changes_requested'];

export default function CrmApprovalsPage() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [dealId, setDealId] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [description, setDescription] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);

  const approvalsQuery = useQuery({
    queryKey: ['crm', 'approvals'],
    queryFn: () => crmApi.listApprovals(),
  });
  const dealsQuery = useQuery({
    queryKey: ['crm', 'deals-mini'],
    queryFn: () => crmApi.listDeals(),
  });

  if (approvalsQuery.isLoading) return <Loader />;
  const allApprovals = approvalsQuery.data?.results || approvalsQuery.data || [];
  const approvals = statusFilter === 'all' ? allApprovals : allApprovals.filter((a) => a.status === statusFilter);
  const deals = dealsQuery.data?.results || dealsQuery.data || [];

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!title || !dealId) return;
    setSaving(true);
    try {
      await crmApi.createApproval({
        title,
        deal: dealId,
        external_url: externalUrl,
        description,
      });
      setTitle('');
      setExternalUrl('');
      setDescription('');
      toast.success('Deliverable shared for client approval');
      queryClient.invalidateQueries({ queryKey: ['crm', 'approvals'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to create approval request');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await crmApi.deleteApproval(id);
      toast.success('Approval removed');
      queryClient.invalidateQueries({ queryKey: ['crm', 'approvals'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Could not delete approval');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Client Approvals</h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Share mockups, proofs, and deliverables directly to your Client Portal for sign-off.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid sm:grid-cols-2 gap-3"
      >
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Deliverable title (e.g. Homepage Design v2)"
          className="form-input text-xs min-h-[42px]"
        />
        <select
          required
          value={dealId}
          onChange={(e) => setDealId(e.target.value)}
          className="form-input text-xs min-h-[42px]"
        >
          <option value="">Select Deal</option>
          {deals.map((d) => (
            <option key={d.id} value={d.id}>{d.title}</option>
          ))}
        </select>
        <input
          type="url"
          value={externalUrl}
          onChange={(e) => setExternalUrl(e.target.value)}
          placeholder="File / Canva / Figma / Drive URL"
          className="form-input text-xs min-h-[42px] sm:col-span-2"
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Notes for client (optional)"
          className="form-input text-xs min-h-[42px] sm:col-span-2"
        />
        <div className="sm:col-span-2 flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary !text-xs px-5 min-h-[42px]">
            {saving ? 'Sharing...' : 'Share for Approval'}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize border min-h-[36px] ${
              statusFilter === s
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
            }`}
          >
            {s.replace('_', ' ')}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {approvals.map((a) => (
          <div
            key={a.id}
            className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="text-sm font-bold">{a.title}</div>
              {a.description && <div className="text-xs text-[var(--text-muted)]">{a.description}</div>}
              {a.client_comment && (
                <div className="text-xs italic text-[var(--text-muted)]">
                  Client note: &ldquo;{a.client_comment}&rdquo;
                </div>
              )}
              {(a.external_url || a.file_url) && (
                <a
                  href={a.external_url || a.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-primary)] underline"
                >
                  <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                  <span>Open Deliverable</span>
                </a>
              )}
            </div>
            <div className="flex items-center gap-2 self-start">
              <span className="px-3 py-1 rounded-full text-[11px] font-mono uppercase bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]">
                {a.status.replace('_', ' ')}
              </span>
              <button
                type="button"
                onClick={() => handleDelete(a.id)}
                className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg"
                title="Delete approval"
              >
                <TrashIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        {approvals.length === 0 && (
          <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)]">
            No approvals match this filter.
          </div>
        )}
      </div>
    </div>
  );
}
