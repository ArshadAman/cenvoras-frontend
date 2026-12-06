import React from 'react';
import { motion } from 'framer-motion';
import {
  ShieldCheckIcon,
  DocumentArrowDownIcon,
  BuildingStorefrontIcon,
} from '@heroicons/react/24/outline';
import { useTheme } from '../context/ThemeContext';

export default function HeroShowcase() {
  const { isDark } = useTheme();

  const dashboardSrc = isDark ? '/dashboard-dark.png?v=2' : '/dashboard-light.png?v=2';
  const invoiceSrc = isDark ? '/billing-demo-dark.png?v=2' : '/billing-demo-light.png?v=2';

  return (
    <div className="relative w-full max-w-[620px] mx-auto lg:ml-auto py-4 sm:py-6">
      {/* Soft ambient glow behind the product frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[2.5rem] bg-gradient-to-tr from-[var(--accent-primary)]/15 via-transparent to-emerald-500/10 blur-2xl"
      />

      {/* Primary Layer: Live Dashboard Window */}
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 bezel-shell shadow-[0_24px_64px_-18px_rgba(0,0,0,0.28)]"
      >
        <div className="bezel-core overflow-hidden">
          {/* Browser Chrome */}
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-[var(--bg-primary)] border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--text-muted)]/35" />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--text-muted)]/50" />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--text-muted)]/65" />
            </div>
            <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] px-2.5 py-0.5 rounded-md border border-[var(--border-subtle)] font-mono text-[10px] text-[var(--text-muted)]">
              <ShieldCheckIcon className="w-3 h-3 text-[var(--accent-primary)]" />
              <span>cenvora.co.in/dashboard</span>
            </div>
            <span className="text-[10px] font-mono text-emerald-500 font-semibold hidden sm:inline">
              LIVE
            </span>
          </div>

          {/* Crisp 2x Screenshot */}
          <div className="bg-[var(--bg-primary)]">
            <img
              src={dashboardSrc}
              alt={`Cenvora Live Dashboard (${isDark ? 'Dark' : 'Light'} Mode)`}
              className="w-full h-auto block object-cover object-top"
            />
          </div>
        </div>
      </motion.div>

      {/* Secondary Layer: Overlapping New Invoice Card Peek */}
      <motion.div
        initial={{ opacity: 0, y: 24, x: 12 }}
        animate={{ opacity: 1, y: 0, x: 0 }}
        transition={{ duration: 0.7, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="hidden sm:block relative z-20 -mt-20 ml-auto w-[62%] mr-2 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-1.5 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.35)]"
      >
        <div className="rounded-xl overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-primary)]">
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <span className="text-[10px] font-mono font-semibold text-[var(--text-primary)]">
              New GST Tax Invoice
            </span>
            <span className="text-[9px] font-mono text-[var(--accent-primary)]">
              CGST · SGST · IGST
            </span>
          </div>
          <img
            src={invoiceSrc}
            alt={`Cenvora New Invoice (${isDark ? 'Dark' : 'Light'} Mode)`}
            className="w-full h-auto block object-cover object-top"
          />
        </div>
      </motion.div>

      {/* Floating Badge 1: Top-Right (GSTR-2B Shield) */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: [0, -4, 0] }}
        transition={{
          opacity: { duration: 0.5, delay: 0.25 },
          y: { duration: 5, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="hidden sm:flex items-center gap-2.5 absolute -top-2 -right-2 lg:-right-5 z-30 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-3.5 py-2 shadow-lg"
      >
        <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
        <div className="leading-tight">
          <div className="text-[11px] font-semibold text-[var(--text-primary)] font-display">
            GSTR-2B Shield
          </div>
          <div className="text-[10px] font-mono text-[var(--text-muted)]">
            ITC Reconciled
          </div>
        </div>
      </motion.div>

      {/* Floating Badge 2: Mid-Left (Multi-Warehouse) */}
      <motion.div
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.35 }}
        className="hidden sm:flex items-center gap-2.5 absolute top-[46%] -left-3 lg:-left-6 z-30 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-3.5 py-2 shadow-lg"
      >
        <BuildingStorefrontIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
        <div className="leading-tight">
          <div className="text-[11px] font-semibold text-[var(--text-primary)] font-display">
            Multi-Warehouse
          </div>
          <div className="text-[10px] font-mono text-[var(--text-muted)]">
            Batch &amp; Stock Synced
          </div>
        </div>
      </motion.div>

      {/* Floating Badge 3: Bottom-Left (Tally XML) */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: [0, 4, 0] }}
        transition={{
          opacity: { duration: 0.5, delay: 0.45 },
          y: { duration: 6, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="hidden sm:flex items-center gap-2.5 absolute bottom-6 left-2 lg:-left-4 z-30 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-3.5 py-2 shadow-lg"
      >
        <DocumentArrowDownIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
        <div className="leading-tight">
          <div className="text-[11px] font-semibold text-[var(--text-primary)] font-display">
            1-Click Tally XML
          </div>
          <div className="text-[10px] font-mono text-[var(--text-muted)]">
            CA Portal Ready
          </div>
        </div>
      </motion.div>
    </div>
  );
}
