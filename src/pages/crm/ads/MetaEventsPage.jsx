import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowTopRightOnSquareIcon, BoltIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../../api/crm';
import MetaDevBanner, { UnderDevBadge } from '../../../components/crm/MetaDevBanner';
import { getMetaPixelUrl } from '../../../utils/metaDeepLinks';

export default function MetaEventsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('capi');

  const capiQuery = useQuery({
    queryKey: ['crm', 'meta', 'capi-events'],
    queryFn: () => crmApi.listMetaCapiEvents(),
    enabled: tab === 'capi',
  });
  const webhookQuery = useQuery({
    queryKey: ['crm', 'meta', 'events'],
    queryFn: () => crmApi.listMetaWebhookEvents(),
    enabled: tab === 'webhooks',
  });

  const retryCapiMutation = useMutation({
    mutationFn: (id) => crmApi.retryMetaCapiEvent(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'capi-events'] }),
  });
  const retryWebhookMutation = useMutation({
    mutationFn: (id) => crmApi.retryMetaWebhookEvent(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'events'] }),
  });

  const capiEvents = capiQuery.data?.results || capiQuery.data || [];
  const webhookEvents = webhookQuery.data?.results || webhookQuery.data || [];

  return (
    <div className="space-y-6">
      <MetaDevBanner />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.75rem)] flex items-center gap-2">
            <BoltIcon className="w-6 h-6 text-[var(--accent-primary)]" />
            Conversions &amp; Webhooks
            <UnderDevBadge />
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Monitor outbound Conversions API (CAPI) stage feedback and inbound Instant Lead webhook delivery
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5 shrink-0">
          {[
            { id: 'capi', label: 'CAPI Conversions' },
            { id: 'webhooks', label: 'Leadgen Webhooks' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                tab === t.id
                  ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t.label}
            </button>
          ))}
          <a
            href={getMetaPixelUrl()}
            target="_blank"
            rel="noreferrer"
            className="min-h-[34px] px-3 rounded-lg text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1"
          >
            Events Manager <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        {tab === 'capi' ? (
          capiEvents.length === 0 ? (
            <div className="p-10 text-center text-xs text-[var(--text-muted)]">
              No Conversions API events logged yet. Configure a Dataset / Pixel ID in CRM Settings → Ad Integrations and move a Deal across stages.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[var(--bg-primary)] text-[var(--text-muted)] uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Deal</th>
                    <th className="py-3 px-4">Stage / Event</th>
                    <th className="py-3 px-4 text-right">Value</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {capiEvents.map((e) => (
                    <tr key={e.id}>
                      <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">{e.deal_title || '—'}</td>
                      <td className="py-3 px-4">
                        <span className="text-[var(--text-primary)]">{e.stage_name}</span>
                        <span className="ml-1.5 text-[10px] font-mono text-[var(--text-muted)]">({e.meta_event_name})</span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">₹{Number(e.value || 0).toLocaleString('en-IN')}</td>
                      <td className="py-3 px-4 capitalize">{e.status}</td>
                      <td className="py-3 px-4 text-right">
                        {e.status === 'failed' && (
                          <button
                            type="button"
                            onClick={() => retryCapiMutation.mutate(e.id)}
                            className="px-2.5 py-1 rounded-lg bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] font-semibold cursor-pointer"
                          >
                            Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : webhookEvents.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">
            No inbound Meta leadgen webhook deliveries yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--bg-primary)] text-[var(--text-muted)] uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Page</th>
                  <th className="py-3 px-4">Leadgen ID</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Attempts</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {webhookEvents.map((e) => (
                  <tr key={e.id}>
                    <td className="py-3 px-4 text-[var(--text-primary)]">{e.page_name || e.page_id}</td>
                    <td className="py-3 px-4 font-mono text-[var(--text-secondary)]">{e.leadgen_id}</td>
                    <td className="py-3 px-4 capitalize">{e.status}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{e.attempts}</td>
                    <td className="py-3 px-4 text-right">
                      {e.status === 'failed' && (
                        <button
                          type="button"
                          onClick={() => retryWebhookMutation.mutate(e.id)}
                          className="px-2.5 py-1 rounded-lg bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] font-semibold cursor-pointer"
                        >
                          Retry
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
