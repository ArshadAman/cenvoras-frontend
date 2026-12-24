import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { TrashIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function CrmProfitPage() {
  const queryClient = useQueryClient();
  const [dealId, setDealId] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('General');
  const [amount, setAmount] = useState('');
  const [incurredDate, setIncurredDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receiptUrl, setReceiptUrl] = useState('');
  const [filterDeal, setFilterDeal] = useState('');
  const [saving, setSaving] = useState(false);

  const reportQuery = useQuery({
    queryKey: ['crm', 'deal-profit'],
    queryFn: () => crmApi.getDealProfitReport(),
  });
  const expensesQuery = useQuery({
    queryKey: ['crm', 'deal-expenses', filterDeal],
    queryFn: () => crmApi.listDealExpenses(filterDeal || undefined),
  });
  const dealsQuery = useQuery({
    queryKey: ['crm', 'deals-mini'],
    queryFn: () => crmApi.listDeals(),
  });

  if (reportQuery.isLoading) return <Loader />;
  const report = reportQuery.data || { rows: [], totals: {} };
  const expenses = expensesQuery.data?.results || expensesQuery.data || [];
  const deals = dealsQuery.data?.results || dealsQuery.data || [];

  const handleExportCsv = async () => {
    const blob = await crmApi.getDealProfitCsvBlob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'deal-profit-report.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!dealId || !description || !amount) return;
    setSaving(true);
    try {
      await crmApi.createDealExpense({
        deal: dealId,
        description,
        category,
        amount,
        incurred_date: incurredDate,
        ...(receiptUrl.trim() ? { receipt_url: receiptUrl.trim() } : {}),
      });
      setDescription('');
      setAmount('');
      setReceiptUrl('');
      toast.success('Expense logged (pending approval)');
      queryClient.invalidateQueries({ queryKey: ['crm', 'deal-expenses'] });
      queryClient.invalidateQueries({ queryKey: ['crm', 'deal-profit'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to log expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDecision = async (id, approve) => {
    try {
      if (approve) await crmApi.approveDealExpense(id);
      else await crmApi.rejectDealExpense(id);
      queryClient.invalidateQueries({ queryKey: ['crm', 'deal-expenses'] });
      queryClient.invalidateQueries({ queryKey: ['crm', 'deal-profit'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Action requires manager/admin role');
    }
  };

  const handleDelete = async (id) => {
    try {
      await crmApi.deleteDealExpense(id);
      toast.success('Expense deleted');
      queryClient.invalidateQueries({ queryKey: ['crm', 'deal-expenses'] });
      queryClient.invalidateQueries({ queryKey: ['crm', 'deal-profit'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Could not delete expense');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Deal Profit &amp; Expenses</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Track real net profit margin per deal with approved vs pending expenses.
          </p>
        </div>
        <button type="button" onClick={handleExportCsv} className="btn-secondary !text-xs px-4 min-h-[40px]">
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Revenue', val: report.totals?.revenue },
          { label: 'Approved Expenses', val: report.totals?.approved_expenses },
          { label: 'Pending Expenses', val: report.totals?.pending_expenses },
          { label: 'Net Profit', val: report.totals?.net_profit },
        ].map((card) => (
          <div
            key={card.label}
            className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">{card.label}</div>
            <div className="text-lg font-extrabold font-mono mt-1">
              INR {Number(card.val || 0).toLocaleString('en-IN')}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleAddExpense}
        className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid sm:grid-cols-2 lg:grid-cols-3 gap-3"
      >
        <select required value={dealId} onChange={(e) => setDealId(e.target.value)} className="form-input text-xs min-h-[42px]">
          <option value="">Select Deal</option>
          {deals.map((d) => (
            <option key={d.id} value={d.id}>{d.title}</option>
          ))}
        </select>
        <input required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Expense description" className="form-input text-xs min-h-[42px]" />
        <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="form-input text-xs min-h-[42px]" />
        <input required type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (INR)" className="form-input text-xs min-h-[42px]" />
        <input type="date" value={incurredDate} onChange={(e) => setIncurredDate(e.target.value)} className="form-input text-xs min-h-[42px]" />
        <div className="flex gap-2">
          <input type="url" value={receiptUrl} onChange={(e) => setReceiptUrl(e.target.value)} placeholder="Receipt URL (optional)" className="form-input text-xs min-h-[42px]" />
          <button type="submit" disabled={saving} className="btn-primary !text-xs px-4 min-h-[42px] shrink-0">
            Log
          </button>
        </div>
      </form>

      {/* Per-Deal Profit Breakdown Table */}
      <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
        <h2 className="text-sm font-bold mb-3">Per-Deal Profit Breakdown</h2>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono uppercase">
            <tr>
              <th className="py-2 pr-3">Deal</th>
              <th className="py-2 px-3 text-right">Revenue</th>
              <th className="py-2 px-3 text-right">Approved Exp.</th>
              <th className="py-2 px-3 text-right">Pending Exp.</th>
              <th className="py-2 pl-3 text-right">Net Profit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {(report.rows || []).map((r) => (
              <tr key={r.deal_id}>
                <td className="py-2.5 pr-3 font-semibold">{r.title}</td>
                <td className="py-2.5 px-3 text-right font-mono">INR {Number(r.revenue).toLocaleString('en-IN')}</td>
                <td className="py-2.5 px-3 text-right font-mono">INR {Number(r.approved_expenses).toLocaleString('en-IN')}</td>
                <td className="py-2.5 px-3 text-right font-mono text-amber-600">INR {Number(r.pending_expenses).toLocaleString('en-IN')}</td>
                <td className="py-2.5 pl-3 text-right font-mono font-bold">INR {Number(r.net_profit).toLocaleString('en-IN')}</td>
              </tr>
            ))}
            {(report.rows || []).length === 0 && (
              <tr>
                <td colSpan={5} className="py-4 text-[var(--text-muted)] text-center">No deals yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Expenses Table */}
      <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Pending &amp; Recent Expenses</h2>
          <select value={filterDeal} onChange={(e) => setFilterDeal(e.target.value)} className="form-input text-xs min-h-[36px] sm:max-w-[220px]">
            <option value="">All Deals</option>
            {deals.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
          </select>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono uppercase">
            <tr>
              <th className="py-2 pr-3">Description</th>
              <th className="py-2 px-3">Category</th>
              <th className="py-2 px-3">Date</th>
              <th className="py-2 px-3 text-right">Amount</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 pl-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {expenses.map((ex) => (
              <tr key={ex.id}>
                <td className="py-2.5 pr-3 font-semibold">
                  {ex.description}
                  {ex.receipt_url && (
                    <a href={ex.receipt_url} target="_blank" rel="noreferrer" className="ml-2 text-[var(--accent-primary)] underline font-normal">
                      Receipt
                    </a>
                  )}
                </td>
                <td className="py-2.5 px-3 text-[var(--text-muted)]">{ex.category}</td>
                <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">{ex.incurred_date}</td>
                <td className="py-2.5 px-3 text-right font-mono">INR {Number(ex.amount).toLocaleString('en-IN')}</td>
                <td className="py-2.5 px-3 font-mono uppercase">{ex.approval_status}</td>
                <td className="py-2.5 pl-3 text-right space-x-2">
                  {ex.approval_status === 'pending' && (
                    <>
                      <button type="button" onClick={() => handleDecision(ex.id, true)} className="text-emerald-600 font-bold hover:underline">
                        Approve
                      </button>
                      <button type="button" onClick={() => handleDecision(ex.id, false)} className="text-red-500 font-bold hover:underline">
                        Reject
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => handleDelete(ex.id)} className="p-1 text-red-500 hover:bg-red-500/10 rounded-lg inline-flex align-middle" title="Delete expense">
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {expenses.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-[var(--text-muted)] text-center">
                  No expenses logged yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
