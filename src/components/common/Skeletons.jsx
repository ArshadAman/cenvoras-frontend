import React from 'react';
import LoadingCompanion from './LoadingCompanion';

/**
 * Layout-matched directional shimmer skeletons using Cenvora's semantic tokens,
 * paired with an active Lottie companion bar so users never stare at static boxes.
 */
export function CardGridSkeleton({
  count = 4,
  columns = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  companion = true,
  messages,
}) {
  return (
    <div className="space-y-4 w-full">
      {companion && <LoadingCompanion messages={messages} />}
      <div className={`grid ${columns} gap-4 w-full`} aria-hidden="true">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={`card-skel-${idx}`}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 cenvora-shimmer"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="h-3.5 w-24 rounded bg-[var(--text-muted)]/20" />
              <div className="h-8 w-8 rounded-xl bg-[var(--text-muted)]/15" />
            </div>
            <div className="h-7 w-32 rounded-md bg-[var(--text-muted)]/20 mb-2" />
            <div className="h-3 w-20 rounded bg-[var(--text-muted)]/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function FormSkeleton({ fields = 6, companion = true, messages }) {
  return (
    <div className="space-y-4 w-full">
      {companion && <LoadingCompanion messages={messages} />}
      <div
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5 cenvora-shimmer"
        aria-hidden="true"
      >
        <div className="h-6 w-48 rounded-md bg-[var(--text-muted)]/20" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: fields }).map((_, idx) => (
            <div key={`field-skel-${idx}`} className="space-y-2">
              <div className="h-3 w-24 rounded bg-[var(--text-muted)]/15" />
              <div className="h-10 w-full rounded-xl bg-[var(--text-muted)]/10 border border-[var(--border-subtle)]" />
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-3 pt-2">
          <div className="h-9 w-24 rounded-xl bg-[var(--text-muted)]/15" />
          <div className="h-9 w-28 rounded-xl bg-[var(--accent-primary)]/20" />
        </div>
      </div>
    </div>
  );
}

export function ChartSkeleton({ height = 'h-64', companion = false, messages }) {
  const heights = ['42%', '68%', '55%', '84%', '62%', '90%', '72%'];
  return (
    <div className="space-y-4 w-full">
      {companion && <LoadingCompanion messages={messages} />}
      <div
        className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between ${height} cenvora-shimmer`}
        aria-hidden="true"
      >
        <div className="flex items-center justify-between">
          <div className="h-4 w-36 rounded bg-[var(--text-muted)]/20" />
          <div className="h-6 w-24 rounded-lg bg-[var(--text-muted)]/15" />
        </div>
        <div className="flex items-end gap-3 flex-1 pt-6 px-2">
          {heights.map((h, idx) => (
            <div
              key={`bar-skel-${idx}`}
              className="flex-1 rounded-t-lg bg-[var(--text-muted)]/15"
              style={{ height: h }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ListRowSkeleton({ rows = 5, companion = true, messages }) {
  return (
    <div className="space-y-3 w-full">
      {companion && <LoadingCompanion messages={messages} />}
      <div className="space-y-3 w-full" aria-hidden="true">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={`list-skel-${idx}`}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex items-center justify-between gap-4 cenvora-shimmer"
          >
            <div className="flex items-center gap-3 flex-1">
              <div className="h-9 w-9 rounded-xl bg-[var(--text-muted)]/15 shrink-0" />
              <div className="space-y-2 flex-1 max-w-xs">
                <div className="h-3.5 w-3/4 rounded bg-[var(--text-muted)]/20" />
                <div className="h-3 w-1/2 rounded bg-[var(--text-muted)]/10" />
              </div>
            </div>
            <div className="h-6 w-20 rounded-full bg-[var(--text-muted)]/15" />
          </div>
        ))}
      </div>
    </div>
  );
}
