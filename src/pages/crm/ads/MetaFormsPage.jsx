import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDownTrayIcon, ArrowTopRightOnSquareIcon, DocumentDuplicateIcon, PlusIcon } from '@heroicons/react/24/outline';
import { getMetaLeadFormUrl } from '../../../utils/metaDeepLinks';
import { toast } from 'react-toastify';
import { crmApi } from '../../../api/crm';
import api from '../../../api/api';
import MetaDevBanner, { UnderDevBadge } from '../../../components/crm/MetaDevBanner';
import MetaLeadTosAlert, { showMetaErrorToast } from '../../../components/crm/MetaLeadTosAlert';
import CrmModal from '../../../components/crm/CrmModal';

export default function MetaFormsPage() {
  const queryClient = useQueryClient();
  const [selectedConnId, setSelectedConnId] = useState('');
  const [rows, setRows] = useState([]);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newFormName, setNewFormName] = useState('');
  const [leadTosError, setLeadTosError] = useState('');

  const connectionsQuery = useQuery({
    queryKey: ['crm', 'meta', 'connections'],
    queryFn: crmApi.listMetaConnections,
  });
  const connections = (connectionsQuery.data?.results || connectionsQuery.data || []).filter(
    (c) => c.status === 'active'
  );

  useEffect(() => {
    if (!selectedConnId && connections.length) {
      setSelectedConnId(connections[0].id);
    }
  }, [connections, selectedConnId]);

  const formsQuery = useQuery({
    queryKey: ['crm', 'meta', 'forms', selectedConnId],
    queryFn: () => crmApi.getMetaConnectionForms(selectedConnId),
    enabled: !!selectedConnId,
  });

  const campaignsQuery = useQuery({
    queryKey: ['lead-ops', 'campaigns'],
    queryFn: () => api.get('/lead-ops/campaigns/').then((r) => r.data),
  });
  const pipelinesQuery = useQuery({
    queryKey: ['crm', 'pipelines'],
    queryFn: crmApi.listPipelines,
  });

  useEffect(() => {
    if (formsQuery.data?.forms) {
      setRows(formsQuery.data.forms);
    }
  }, [formsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () => crmApi.saveMetaConnectionForms(selectedConnId, rows),
    onSuccess: () => {
      toast.success('Form routing rules saved.');
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'forms', selectedConnId] });
    },
    onError: () => toast.error('Could not save form routing rules.'),
  });

  const backfillMutation = useMutation({
    mutationFn: (days) => crmApi.backfillMetaLeads(selectedConnId, days),
    onSuccess: (data) => toast.success(`Historical backfill queued (${data.days} days).`),
    onError: (err) => toast.error(err?.response?.data?.detail || 'Backfill failed to queue.'),
  });

  const createFormMutation = useMutation({
    mutationFn: () => crmApi.createMetaLeadForm(selectedConnId, { name: newFormName.trim() }),
    onSuccess: () => {
      toast.success('Instant Lead Form created on Facebook!');
      setNewFormName('');
      setNewModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'forms', selectedConnId] });
    },
    onError: (err) => showMetaErrorToast(err, 'Could not create Lead Form.', setLeadTosError),
  });

  const campaigns = campaignsQuery.data?.results || campaignsQuery.data || [];
  const pipelines = pipelinesQuery.data?.results || pipelinesQuery.data || [];

  const updateRow = (idx, patch) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  return (
    <div className="space-y-6">
      <MetaDevBanner />
      <MetaLeadTosAlert message={leadTosError} onDismiss={() => setLeadTosError('')} />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.75rem)] flex items-center gap-2">
            <DocumentDuplicateIcon className="w-6 h-6 text-[var(--accent-primary)]" />
            Lead Forms &amp; Backfill
            <UnderDevBadge />
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Route each Meta Instant Lead Form to its own campaign or pipeline and safely backfill past leads
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {connections.length > 1 && (
            <select
              value={selectedConnId}
              onChange={(e) => setSelectedConnId(e.target.value)}
              className="min-h-[38px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)]"
            >
              {connections.map((c) => (
                <option key={c.id} value={c.id}>{c.page_name || c.page_id}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={!selectedConnId || backfillMutation.isPending}
            onClick={() => backfillMutation.mutate(30)}
            className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ArrowDownTrayIcon className="w-4 h-4" />
            Backfill 30D
          </button>
          <button
            type="button"
            disabled={!selectedConnId || backfillMutation.isPending}
            onClick={() => backfillMutation.mutate(90)}
            className="min-h-[38px] px-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <ArrowDownTrayIcon className="w-4 h-4" />
            Backfill 90D
          </button>
          <button
            type="button"
            disabled={!selectedConnId}
            onClick={() => setNewModalOpen(true)}
            className="min-h-[38px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <PlusIcon className="w-4 h-4" />
            New Lead Form
          </button>
          {selectedConnId && (
            <a
              href={getMetaLeadFormUrl(connections.find((c) => c.id === selectedConnId)?.page_id)}
              target="_blank"
              rel="noreferrer"
              className="min-h-[38px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1"
            >
              Open in Meta <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        {formsQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">Fetching Instant Lead Forms from Meta...</div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">
            No Instant Lead Forms found on this Facebook Page yet. Create a Lead Form in Meta Ads Manager and refresh.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-primary)] text-[var(--text-muted)] uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Form Name</th>
                    <th className="py-3 px-4">Target Type</th>
                    <th className="py-3 px-4">Destination</th>
                    <th className="py-3 px-4 text-right">Captured</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {rows.map((r, idx) => (
                    <tr key={r.meta_form_id}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[var(--text-primary)]">{r.meta_form_name || r.meta_form_id}</div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)]">{r.meta_form_id}</div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={r.target_type}
                          onChange={(e) => updateRow(idx, { target_type: e.target.value })}
                          className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-primary)] text-xs text-[var(--text-primary)]"
                        >
                          <option value="lead_campaign">Lead Campaign</option>
                          <option value="deal_pipeline">Deals Pipeline</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        {r.target_type === 'lead_campaign' ? (
                          <select
                            value={r.target_campaign || ''}
                            onChange={(e) => updateRow(idx, { target_campaign: e.target.value || null })}
                            className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-primary)] text-xs text-[var(--text-primary)]"
                          >
                            <option value="">Page default</option>
                            {campaigns.map((c) => (
                              <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                          </select>
                        ) : (
                          <select
                            value={r.target_pipeline || ''}
                            onChange={(e) => updateRow(idx, { target_pipeline: e.target.value || null })}
                            className="min-h-[34px] px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-primary)] text-xs text-[var(--text-primary)]"
                          >
                            <option value="">Page default</option>
                            {pipelines.map((p) => (
                              <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[var(--text-primary)]">
                        {r.leads_captured || 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex justify-end">
              <button
                type="button"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                className="min-h-[38px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saveMutation.isPending ? 'Saving...' : 'Save Routing Rules'}
              </button>
            </div>
          </>
        )}
      </div>

      <CrmModal
        isOpen={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="New Instant Lead Form"
        subtitle="Publishes directly to your connected Facebook Page with Name, Phone & Email fields."
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs">
          <label className="block space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">Form Name *</span>
            <input
              type="text"
              value={newFormName}
              onChange={(e) => setNewFormName(e.target.value)}
              placeholder="e.g. Free Consultation Lead Form"
              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewModalOpen(false)}
              className="min-h-[38px] px-4 rounded-xl border border-[var(--border-default)] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!newFormName.trim() || createFormMutation.isPending}
              onClick={() => createFormMutation.mutate()}
              className="min-h-[38px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] font-bold cursor-pointer disabled:opacity-50"
            >
              {createFormMutation.isPending ? 'Creating...' : 'Publish Lead Form'}
            </button>
          </div>
        </div>
      </CrmModal>
    </div>
  );
}
