import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowTopRightOnSquareIcon, SparklesIcon, UserGroupIcon } from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import { crmApi } from '../../../api/crm';
import MetaDevBanner, { UnderDevBadge } from '../../../components/crm/MetaDevBanner';
import { getMetaAudienceUrl } from '../../../utils/metaDeepLinks';

export default function MetaAudiencesPage() {
  const queryClient = useQueryClient();
  const audiencesQuery = useQuery({
    queryKey: ['crm', 'meta', 'audiences'],
    queryFn: crmApi.listMetaAudiences,
  });

  const lookalikeMutation = useMutation({
    mutationFn: (audId) => crmApi.createLookalikeAudience(audId, { ratio: 0.01, country: 'IN' }),
    onSuccess: () => {
      toast.success('1% Lookalike Audience created on Meta!');
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'audiences'] });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not create Lookalike Audience.'),
  });

  const audiences = audiencesQuery.data?.results || audiencesQuery.data || [];

  return (
    <div className="space-y-6">
      <MetaDevBanner />
      <div>
        <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.75rem)] flex items-center gap-2">
          <UserGroupIcon className="w-6 h-6 text-[var(--accent-primary)]" />
          Custom Audiences
          <UnderDevBadge />
        </h1>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Real-time SHA-256 hashed retargeting audiences updated automatically whenever a Deal moves stages
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        {audiencesQuery.isLoading ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)]">Loading synced audiences...</div>
        ) : audiences.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--text-muted)]">
            No stage audiences created yet. Move a Deal with a contact email or phone to automatically create and sync its Meta Custom Audience.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--bg-primary)] text-[var(--text-muted)] uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Audience Name</th>
                  <th className="py-3 px-4">Page</th>
                  <th className="py-3 px-4">Meta Audience ID</th>
                  <th className="py-3 px-4 text-right">Synced Members</th>
                  <th className="py-3 px-4 text-right">Last Updated</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {audiences.map((aud) => (
                  <tr key={aud.id}>
                    <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">{aud.audience_name}</td>
                    <td className="py-3 px-4 text-[var(--text-secondary)]">{aud.page_name}</td>
                    <td className="py-3 px-4 font-mono text-[var(--text-muted)]">{aud.meta_audience_id}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[var(--text-primary)]">
                      {aud.member_count_est}
                    </td>
                    <td className="py-3 px-4 text-right text-[var(--text-muted)] whitespace-nowrap">
                      {aud.last_synced_at ? new Date(aud.last_synced_at).toLocaleString('en-IN') : '—'}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!String(aud.stage_key || '').startsWith('lal_') && (
                          <button
                            type="button"
                            disabled={lookalikeMutation.isPending}
                            onClick={() => lookalikeMutation.mutate(aud.id)}
                            className="min-h-[30px] px-2.5 rounded-lg bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <SparklesIcon className="w-3.5 h-3.5" />
                            1% Lookalike
                          </button>
                        )}
                        <a
                          href={getMetaAudienceUrl('', aud.meta_audience_id)}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[30px] px-2 rounded-lg border border-[var(--border-default)] inline-flex items-center"
                          title="Open in Meta Audiences"
                        >
                          <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                        </a>
                      </div>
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
