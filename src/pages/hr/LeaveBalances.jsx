import React, { useState, useEffect } from "react";
import { hrApi } from "../../api/hr";
import { TableRowSkeleton } from "../../components/common/TableSkeleton";
import { ScaleIcon, PencilIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { toast } from "react-toastify";

function AdjustBalanceModal({ isOpen, onClose, onSuccess, balanceRecord }) {
  const [balance, setBalance] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (balanceRecord) {
      setBalance(String(balanceRecord.balance ?? ""));
    }
  }, [balanceRecord]);

  if (!isOpen || !balanceRecord) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (balance === "" || isNaN(balance) || Number(balance) < 0) {
      toast.error("Please enter a valid balance in days");
      return;
    }
    setSaving(true);
    try {
      await hrApi.updateLeaveBalance(balanceRecord.id, {
        balance: parseFloat(balance),
        employee: balanceRecord.employee,
        leave_type: balanceRecord.leave_type,
        year: balanceRecord.year,
      });
      toast.success("Leave balance updated successfully");
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to update leave balance");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl w-full max-w-sm shadow-2xl animate-fade-up">
        <div className="flex justify-between items-center p-5 border-b border-[var(--border-default)]">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Set Leave Quota</h2>
          <button type="button" onClick={onClose} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <p className="text-xs text-[var(--text-secondary)]">Employee</p>
            <p className="text-sm font-semibold text-[var(--text-primary)]">{balanceRecord.employee_name || 'Employee'}</p>
          </div>
          <div>
            <p className="text-xs text-[var(--text-secondary)]">Leave Type & Year</p>
            <p className="text-sm font-semibold text-[var(--accent-primary)]">
              {balanceRecord.leave_type_name || 'Leave Type'} ({balanceRecord.year})
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
              Available Paid Leave Quota (Days) *
            </label>
            <input
              required
              type="number"
              step="0.5"
              min="0"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              className="w-full px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
              placeholder="e.g. 12"
            />
            <p className="text-xs text-[var(--text-muted)] mt-1">
              The employee can take paid leave up to this balance. Once exhausted, they cannot take additional paid leave.
            </p>
          </div>
          <div className="pt-3 flex justify-end gap-3 border-t border-[var(--border-default)]">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary !text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary !text-sm"
            >
              {saving ? "Saving..." : "Save Quota"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function LeaveBalances() {
  const [balances, setBalances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingBalance, setEditingBalance] = useState(null);

  const fetchBalances = async () => {
    try {
      setLoading(true);
      const res = await hrApi.getLeaveBalances();
      setBalances(res.data?.results || res.data || []);
    } catch (error) {
      toast.error("Failed to load leave balances");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBalances();
  }, []);

  return (
    <>
      <div className="relative p-6 md:p-10 space-y-8 animate-fade-up">
        <section className="bento-card p-6 md:p-8">
          <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-5">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--accent-primary)] font-semibold mb-2">Leave Management</p>
              <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-[var(--text-primary)] flex items-center gap-3">
                <ScaleIcon className="w-9 h-9 text-[var(--accent-primary)]" />
                Leave Balances & Quotas
              </h1>
              <p className="text-[var(--text-secondary)] text-sm mt-2">
                Configure how many paid leave days each employee can take. Once quota is exhausted, no more paid leave can be applied.
              </p>
            </div>
          </div>
        </section>

        <section className="bento-card p-0 overflow-hidden">
          <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-primary)]/50">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] uppercase tracking-wider">Employee Quotas</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[var(--border-subtle)] text-sm text-left text-[var(--text-secondary)]">
              <thead className="text-xs uppercase bg-[var(--bg-primary)] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="px-6 py-4">Employee</th>
                  <th className="px-6 py-4">Leave Type</th>
                  <th className="px-6 py-4">Year</th>
                  <th className="px-6 py-4">Remaining Quota</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <TableRowSkeleton rows={5} columns={5} />
                ) : balances.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-8 text-center text-gray-400">
                      No leave balances yet. Add employees and paid leave types — balances initialize at 0 / entitlement automatically.
                    </td>
                  </tr>
                ) : (
                  balances.map(bal => (
                    <tr key={bal.id} className="hover:bg-[var(--bg-primary)] transition-colors">
                      <td className="px-6 py-4 font-medium text-[var(--text-primary)]">{bal.employee_name || bal.employee}</td>
                      <td className="px-6 py-4 text-[var(--accent-primary)] font-medium">{bal.leave_type_name || bal.leave_type}</td>
                      <td className="px-6 py-4 text-[var(--text-secondary)]">{bal.year}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          parseFloat(bal.balance) > 0 ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]' : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]'
                        }`}>
                          {bal.balance} Days Left
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => setEditingBalance(bal)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--border-subtle)]/20 text-[var(--accent-primary)] hover:bg-[var(--border-subtle)]/30 text-xs font-medium transition"
                        >
                          <PencilIcon className="w-3.5 h-3.5" />
                          Set Quota
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <AdjustBalanceModal
        isOpen={Boolean(editingBalance)}
        onClose={() => setEditingBalance(null)}
        onSuccess={fetchBalances}
        balanceRecord={editingBalance}
      />
    </>
  );
}
