import React from 'react';
import LoadingCompanion from './LoadingCompanion';

/**
 * Universal Table Skeleton Component
 * Strictly adheres to Cenvora's semantic color tokens with GPU-composited directional shimmer
 * and an active Lottie companion bar.
 */
export default function TableSkeleton({ rows = 6, columns = 5, companion = true, messages }) {
  return (
    <div className="space-y-3 w-full">
      {companion && <LoadingCompanion messages={messages} />}
      <div
        className="w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 cenvora-shimmer"
        aria-hidden="true"
      >
      <div className="grid gap-2">
        <div className="grid pb-2 border-b border-[var(--border-subtle)]" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((_, idx) => (
            <div key={`header-${idx}`} className="h-4 rounded bg-[var(--text-muted)]/20 mx-2" />
          ))}
        </div>

        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div
            key={`row-${rowIndex}`}
            className="grid py-2.5"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              opacity: Math.max(0.45, 1 - rowIndex * 0.08),
            }}
          >
            {Array.from({ length: columns }).map((_, colIndex) => (
              <div
                key={`cell-${rowIndex}-${colIndex}`}
                className="h-3 rounded bg-[var(--text-muted)]/15 mx-2"
                style={{ width: colIndex === 0 ? '80%' : colIndex === columns - 1 ? '60%' : '72%' }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
    </div>
  );
}

/**
 * Valid <tbody> skeleton rows for inline table loading states,
 * with a compact Lottie companion header row.
 */
export function TableRowSkeleton({ rows = 5, columns = 5, companion = true, messages }) {
  return (
    <>
      {companion && (
        <tr>
          <td colSpan={columns} className="px-4 pt-3 pb-1">
            <LoadingCompanion messages={messages} />
          </td>
        </tr>
      )}
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr
          key={`tr-skel-${rowIndex}`}
          className="border-b border-[var(--border-subtle)]/50"
          style={{ opacity: Math.max(0.45, 1 - rowIndex * 0.08) }}
          aria-hidden="true"
        >
          {Array.from({ length: columns }).map((_, colIndex) => (
            <td key={`td-skel-${rowIndex}-${colIndex}`} className="px-6 py-3.5">
              <div
                className="h-3.5 rounded bg-[var(--text-muted)]/15 cenvora-shimmer"
                style={{ width: colIndex === 0 ? '78%' : colIndex === columns - 1 ? '55%' : '68%' }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
