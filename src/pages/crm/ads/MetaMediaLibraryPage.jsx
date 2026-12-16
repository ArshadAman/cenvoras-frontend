import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FilmIcon, PhotoIcon, PlusIcon } from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import { crmApi } from '../../../api/crm';
import MetaDevBanner, { UnderDevBadge } from '../../../components/crm/MetaDevBanner';

export default function MetaMediaLibraryPage() {
  const queryClient = useQueryClient();
  const connectionsQuery = useQuery({
    queryKey: ['crm', 'meta', 'connections'],
    queryFn: crmApi.listMetaConnections,
  });
  const adConnections = (connectionsQuery.data?.results || connectionsQuery.data || []).filter(
    (c) => c.status === 'active' && c.ad_account_id
  );
  const connId = adConnections[0]?.id;

  const mediaQuery = useQuery({
    queryKey: ['crm', 'meta', 'media', connId],
    queryFn: () => crmApi.listMetaMedia(connId),
    enabled: !!connId,
  });

  const uploadMutation = useMutation({
    mutationFn: (file) => crmApi.uploadMetaMedia(connId, file),
    onSuccess: (asset) => {
      toast.success(`Uploaded ${asset.filename}!`);
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'media', connId] });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Upload failed.'),
  });

  const assets = mediaQuery.data?.assets || [];

  return (
    <div className="space-y-6">
      <MetaDevBanner />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.75rem)] flex items-center gap-2">
            <PhotoIcon className="w-6 h-6 text-[var(--accent-primary)]" />
            Ad Media Library
            <UnderDevBadge />
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Upload images (&lt;=8MB) and Reels/Feed videos (MP4/MOV &lt;=100MB) once and reuse across any campaign
          </p>
        </div>

        {connId && (
          <label className="min-h-[38px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
            <PlusIcon className="w-4 h-4" />
            {uploadMutation.isPending ? 'Uploading...' : 'Upload Media'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && uploadMutation.mutate(e.target.files[0])}
            />
          </label>
        )}
      </div>

      {assets.length === 0 ? (
        <div className="p-10 text-center rounded-2xl border border-dashed border-[var(--border-default)] text-xs text-[var(--text-muted)]">
          No ad media uploaded yet. Upload your first image or video above to reuse it inside Campaign Studio.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {assets.map((a) => (
            <div key={a.id} className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[var(--text-primary)] truncate">{a.filename}</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-primary)] text-[10px] font-semibold uppercase">
                  {a.media_type === 'video' ? <FilmIcon className="w-3 h-3" /> : <PhotoIcon className="w-3 h-3" />}
                  {a.media_type}
                </span>
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                {a.meta_image_hash ? `Hash: ${a.meta_image_hash}` : `Video ID: ${a.meta_video_id}`}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {(Number(a.file_size || 0) / (1024 * 1024)).toFixed(2)} MB
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
