import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import TableSkeleton from '../components/common/TableSkeleton';
import api from '../api/api';
import { ShieldCheckIcon, ExclamationTriangleIcon, ClockIcon, XCircleIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';

const STATUS_CONFIG = {
  active: { label: 'Active', color: 'text-green-400', bg: 'bg-green-500/10 border-green-500/20', icon: ShieldCheckIcon },
  warning: { label: 'Expiring Soon', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20', icon: ExclamationTriangleIcon },
  critical: { label: 'Critical', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20', icon: ClockIcon },
  expired: { label: 'Expired', color: 'text-gray-400', bg: 'bg-gray-500/10 border-gray-500/20', icon: XCircleIcon },
};

export default function Warranty() {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['warranty-report', search],
    queryFn: () => api.get('/inventory/reports/warranty/', { params: search ? { search } : {} }).then(res => res.data),
  });

  const stats = data || { count: 0, active_count: 0, warning_count: 0, critical_count: 0, expired_count: 0, results: [] };
  const items = stats.results || [];

  const filteredItems = filter === 'all' ? items : items.filter(i => i.status === filter);

  return (
    <>
      <div className="p-6 md:p-10 space-y-8 animate-fade-up">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] mb-1 flex items-center gap-3">
            <ShieldCheckIcon className="w-8 h-8 text-[var(--accent-primary)]" />
            Warranty Tracker
          </h1>
          <p className="text-[var(--text-muted)] text-sm">Track warranty status for all sold products</p>
        </div>

        <div className="bento-card !p-4 flex items-center gap-3">
          <MagnifyingGlassIcon className="w-5 h-5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by invoice number or customer name"
            className="w-full bg-transparent text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none"
          />
          {search && (
            <button type="button" onClick={() => setSearch('')} className="text-xs text-[var(--accent-primary)] hover:opacity-80">
              Clear
            </button>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Active', count: stats.active_count, color: 'text-green-500', bg: 'from-green-500/10 to-green-600/5' },
            { label: 'Expiring Soon', count: stats.warning_count, color: 'text-yellow-500', bg: 'from-yellow-500/10 to-yellow-600/5' },
            { label: 'Critical', count: stats.critical_count, color: 'text-red-500', bg: 'from-red-500/10 to-red-600/5' },
            { label: 'Expired', count: stats.expired_count, color: 'text-[var(--text-muted)]', bg: 'from-slate-500/10 to-slate-600/5' },
          ].map(card => (
            <div key={card.label} className={`bento-card !p-5 bg-gradient-to-br ${card.bg}`}>
              <div className={`text-3xl font-bold ${card.color} mb-1`}>{isLoading ? '—' : card.count}</div>
              <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider font-medium">{card.label}</div>
            </div>
          ))}
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-2 px-2 scrollbar-hide">
          {['all', 'active', 'warning', 'critical', 'expired'].map(tab => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                filter === tab
                  ? 'bg-[var(--accent-primary)] text-white shadow-sm border border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
              }`}
            >
              {tab === 'all' ? 'All' : STATUS_CONFIG[tab]?.label || tab}
            </button>
          ))}
        </div>

        {/* Warranty Table (Responsive) */}
        <div className="bento-card !p-0 overflow-hidden bg-transparent border-none shadow-none">
          {isLoading ? (
            <TableSkeleton rows={5} columns={5} messages={["Loading warranty claims…", "Checking serial numbers…"]} />
          ) : filteredItems.length === 0 ? (
            <div className="bento-card p-12 text-center text-[var(--text-muted)]">
              <ShieldCheckIcon className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>No warranty records found</p>
              <p className="text-xs mt-1 text-[var(--text-muted)]">Warranty tracking starts when you sell products that have a warranty duration set</p>
            </div>
          ) : (
            <>
              {/* Desktop View */}
              <div className="hidden lg:block bento-card !p-0 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-[var(--border-subtle)] text-sm">
                    <thead className="bg-[var(--bg-primary)] border-b border-[var(--border-subtle)]">
                      <tr className="border-b border-[var(--border-subtle)]">
                        <th className="px-6 py-4 text-left text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Product</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Customer</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Invoice</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Warranty Period</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Start</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">End</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Countdown</th>
                        <th className="px-6 py-4 text-left text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {filteredItems.map((item, idx) => {
                        const cfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.active;
                        const Icon = cfg.icon;
                        return (
                          <tr key={idx} className="hover:bg-[var(--bg-primary)] transition-colors">
                            <td className="px-6 py-4 text-[var(--text-primary)] font-medium">{item.product_name}</td>
                            <td className="px-6 py-4 text-[var(--text-secondary)]">{item.customer_name}</td>
                            <td className="px-6 py-4 text-[var(--text-muted)] font-mono text-xs">{item.invoice_number}</td>
                            <td className="px-6 py-4 text-[var(--text-secondary)]">{item.warranty_months} months</td>
                            <td className="px-6 py-4 text-[var(--text-muted)]">{item.warranty_start}</td>
                            <td className="px-6 py-4 text-[var(--text-muted)]">{item.warranty_end}</td>
                            <td className="px-6 py-4">
                              <span className={`font-semibold ${cfg.color}`}>
                                {item.countdown}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.color}`}>
                                <Icon className="w-3.5 h-3.5" />
                                {cfg.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile View */}
              <div className="lg:hidden space-y-4 px-1">
                {filteredItems.map((item, idx) => {
                  const cfg = STATUS_CONFIG[item.status] || STATUS_CONFIG.active;
                  const Icon = cfg.icon;
                  return (
                    <div key={idx} className="bento-card p-5 space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="text-[var(--text-primary)] font-bold text-lg mb-1">{item.product_name}</div>
                          <div className="text-[var(--text-muted)] text-sm">{item.customer_name}</div>
                        </div>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-black uppercase tracking-widest border ${cfg.bg} ${cfg.color}`}>
                          <Icon className="w-3 h-3" />
                          {cfg.label}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4 py-4 border-y border-[var(--border-subtle)]">
                        <div>
                          <div className="text-xs font-black uppercase tracking-widest text-[var(--text-muted)] mb-1">Invoice</div>
                          <div className="text-[var(--text-primary)] font-mono text-xs">{item.invoice_number}</div>
                        </div>
                        <div>
                          <div className="text-xs font-black uppercase tracking-widest text-[var(--text-muted)] mb-1">Period</div>
                          <div className="text-[var(--text-primary)] text-xs">{item.warranty_months} Months</div>
                        </div>
                        <div>
                          <div className="text-xs font-black uppercase tracking-widest text-[var(--text-muted)] mb-1">Starts</div>
                          <div className="text-[var(--text-secondary)] text-xs">{item.warranty_start}</div>
                        </div>
                        <div>
                          <div className="text-xs font-black uppercase tracking-widest text-[var(--text-muted)] mb-1">Ends</div>
                          <div className="text-[var(--text-secondary)] text-xs">{item.warranty_end}</div>
                        </div>
                      </div>

                      <div className="flex justify-between items-center">
                        <div className="text-xs font-black uppercase tracking-widest text-[var(--text-muted)]">Remaining Time</div>
                        <div className={`text-sm font-black ${cfg.color} tracking-tighter`}>{item.countdown}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
