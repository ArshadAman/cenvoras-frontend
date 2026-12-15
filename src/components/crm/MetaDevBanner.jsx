import React from 'react';
import { WrenchScrewdriverIcon } from '@heroicons/react/24/outline';

export function UnderDevBadge({ className = '' }) {
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] border-[var(--status-warning-border)] shrink-0 ${className}`}
    >
      Under Dev
    </span>
  );
}

export default function MetaDevBanner() {
  return (
    <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] text-xs">
      <WrenchScrewdriverIcon className="w-4 h-4 shrink-0 mt-0.5" />
      <p>
        <strong className="font-bold">Under Development:</strong> Meta Ads &amp; Growth features are currently in active development and Meta App Review. Some live metrics and sync actions may be limited.
      </p>
    </div>
  );
}
