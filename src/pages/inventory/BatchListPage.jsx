import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import TableSkeleton from '../../components/common/TableSkeleton';
import { getProductBatches } from '../../api/inventory';
import Pagination from '../../components/common/Pagination';
import { CubeIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { getCurrencySymbol, formatCurrency } from '../../utils/currency';
import useResizableColumns from '../../hooks/useResizableColumns';
import { LIST_THEAD, LIST_TH } from '../../components/common/tableHeaderClasses';

const DEFAULT_COLUMN_WIDTHS = {
  product: 180,
  batch: 120,
  stock: 90,
  mfg: 110,
  expiry: 130,
  mrp: 100,
  cost: 100,
  sale: 110,
  status: 100,
  notes: 140,
};

export default function BatchListPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const { colWidths, renderResizeHandle } = useResizableColumns(
    'cenvoras_batch_list_col_widths',
    DEFAULT_COLUMN_WIDTHS
  );

  const { data, isLoading } = useQuery({
    queryKey: ['batches', search, page],
    queryFn: () => getProductBatches({ search, page }),
  });

  const batches = Array.isArray(data) ? data : data?.results || [];
  const totalPages = data?.total_pages || 1;
  const currentPage = data?.current_page || page;

  const getExpiryStatus = (expiryDate) => {
    if (!expiryDate) return null;
    const today = new Date();
    const expiry = new Date(expiryDate);
    const daysLeft = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
    if (daysLeft < 0) return { label: 'Expired', color: 'text-[var(--status-danger)] bg-[var(--status-danger-bg)] border-[var(--status-danger-border)]' };
    if (daysLeft <= 7) return { label: `${daysLeft}d`, color: 'text-[var(--status-danger)] bg-[var(--status-danger-bg)] border-[var(--status-danger-border)]' };
    if (daysLeft <= 30) return { label: `${daysLeft}d`, color: 'text-[var(--status-warning)] bg-[var(--status-warning-bg)] border-[var(--status-warning-border)]' };
    return null;
  };

  return (
    <>
      <div className="p-6 md:p-10 space-y-8 animate-fade-up">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] mb-1 flex items-center gap-3">
            <CubeIcon className="w-8 h-8 text-[var(--accent-primary)]" />
            All Batches
          </h1>
          <p className="text-[var(--text-muted)] text-sm">View all product batches with pricing, expiry, and stock information</p>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by product or batch #..."
            className="w-full pl-10 pr-4 py-2.5 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none transition-all"
          />
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-4"><TableSkeleton rows={6} columns={5} /></div>
          ) : batches.length === 0 ? (
            <div className="p-12 text-center text-[var(--text-muted)] text-sm">
              <CubeIcon className="w-12 h-12 mx-auto mb-3 opacity-40 text-[var(--text-muted)]" />
              <p>No batches found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full table-fixed divide-y divide-[var(--border-subtle)] text-sm">
                <colgroup>
                  <col style={{ width: `${colWidths.product}px` }} />
                  <col style={{ width: `${colWidths.batch}px` }} />
                  <col style={{ width: `${colWidths.stock}px` }} />
                  <col style={{ width: `${colWidths.mfg}px` }} />
                  <col style={{ width: `${colWidths.expiry}px` }} />
                  <col style={{ width: `${colWidths.mrp}px` }} />
                  <col style={{ width: `${colWidths.cost}px` }} />
                  <col style={{ width: `${colWidths.sale}px` }} />
                  <col style={{ width: `${colWidths.status}px` }} />
                  <col style={{ width: `${colWidths.notes}px` }} />
                </colgroup>
                <thead className={LIST_THEAD}>
                  <tr className="border-b border-[var(--border-subtle)]">
                    <th className={LIST_TH}>
                      Product
                      {renderResizeHandle('product')}
                    </th>
                    <th className={LIST_TH}>
                      Batch #
                      {renderResizeHandle('batch')}
                    </th>
                    <th className={LIST_TH}>
                      Stock
                      {renderResizeHandle('stock')}
                    </th>
                    <th className={LIST_TH}>
                      MFG Date
                      {renderResizeHandle('mfg')}
                    </th>
                    <th className={LIST_TH}>
                      Expiry Date
                      {renderResizeHandle('expiry')}
                    </th>
                    <th className={LIST_TH}>
                      MRP
                      {renderResizeHandle('mrp')}
                    </th>
                    <th className={LIST_TH}>
                      Cost
                      {renderResizeHandle('cost')}
                    </th>
                    <th className={LIST_TH}>
                      Sale Price
                      {renderResizeHandle('sale')}
                    </th>
                    <th className={LIST_TH}>
                      Status
                      {renderResizeHandle('status')}
                    </th>
                    <th className={LIST_TH}>
                      Notes
                      {renderResizeHandle('notes')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {batches.map((batch) => {
                    const expiryStatus = getExpiryStatus(batch.expiry_date);
                    return (
                      <tr key={batch.id} className="hover:bg-[var(--bg-primary)] transition-colors">
                        <td className="px-5 py-3.5 text-[var(--text-primary)] font-medium">{batch.product_name || '—'}</td>
                        <td className="px-5 py-3.5 text-[var(--text-secondary)] font-mono text-xs">
                          <div>{batch.batch_number}</div>
                          {batch.parent_batch_number && (
                            <div className="text-[10px] text-[var(--text-muted)] font-sans mt-0.5">
                              From: {batch.parent_batch_number}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-[var(--text-primary)]">{Number(batch.total_stock ?? batch.available_quantity ?? 0).toLocaleString('en-IN')}</td>
                        <td className="px-5 py-3.5 text-[var(--text-muted)] text-xs">{batch.manufacturing_date || '—'}</td>
                        <td className="px-5 py-3.5">
                          <span className="text-[var(--text-secondary)] text-xs">{batch.expiry_date || '—'}</span>
                          {expiryStatus && (
                            <span className={`ml-2 inline-flex px-2 py-0.5 rounded-full text-xs font-semibold border ${expiryStatus.color}`}>
                              {expiryStatus.label}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right text-[var(--text-secondary)] tabular-nums">{getCurrencySymbol()}{Number(batch.mrp || 0).toLocaleString('en-IN')}</td>
                        <td className="px-5 py-3.5 text-right text-[var(--text-muted)] tabular-nums">{getCurrencySymbol()}{Number(batch.cost_price || 0).toLocaleString('en-IN')}</td>
                        <td className="px-5 py-3.5 text-right text-[var(--accent-primary)] font-semibold tabular-nums">{getCurrencySymbol()}{Number(batch.sale_price || 0).toLocaleString('en-IN')}</td>
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap gap-1">
                            {batch.is_active ? (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold text-[var(--status-success)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)]">Active</span>
                            ) : (
                              <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold text-[var(--text-muted)] bg-[var(--border-subtle)]/20 border border-[var(--border-subtle)]">Inactive</span>
                            )}
                            {batch.quality_status === 'quarantine' && (
                              <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold text-amber-500 bg-amber-500/10 border border-amber-500/30">Quarantine</span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-[var(--text-muted)] text-xs max-w-[150px] truncate" title={batch.notes}>{batch.notes || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />
      </div>
    </>
  );
}
