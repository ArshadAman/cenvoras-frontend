import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { BuildingOffice2Icon, MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { TAP_FEEDBACK } from '../../styles/crmMotionTokens';
import DynamicCustomFields from '../../components/crm/DynamicCustomFields';
import CrmPageHeader from '../../components/crm/CrmPageHeader';
import CrmEmptyState from '../../components/crm/CrmEmptyState';

export default function CrmAccounts() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ name: '', industry: '', phone: '', email: '', gstin: '', custom_data: {} });

  const accountsQuery = useQuery({
    queryKey: ['crm', 'accounts', search],
    queryFn: () => crmApi.listAccounts(search ? { search } : {}),
  });

  const accounts = accountsQuery.data?.results || accountsQuery.data || [];

  const createMutation = useMutation({
    mutationFn: (payload) => crmApi.createAccount(payload),
    onSuccess: () => {
      setShowNew(false);
      setForm({ name: '', industry: '', phone: '', email: '', gstin: '', custom_data: {} });
      queryClient.invalidateQueries({ queryKey: ['crm', 'accounts'] });
    },
  });

  return (
    <div className="space-y-6">
      <CrmPageHeader
        title="Accounts & Companies"
        subtitle="Manage client organizations, GSTINs & linked deals"
        actions={
          <motion.button
            type="button"
            {...TAP_FEEDBACK}
            onClick={() => setShowNew(true)}
            className="btn-primary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span>New Account</span>
          </motion.button>
        }
      />

      {accounts.length === 0 && !accountsQuery.isLoading && !search ? (
        <CrmEmptyState
          icon={BuildingOffice2Icon}
          title="No client accounts added yet"
          description="Group contacts, deals, and GST-compliant quotes under each client organization for a unified 360° view."
          primaryLabel="Create First Account"
          onPrimaryAction={() => setShowNew(true)}
          secondaryLabel="Configure Custom Fields"
          secondaryTo="/crm/settings"
        />
      ) : null}

      <div className="relative max-w-md">
        <MagnifyingGlassIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search company, industry, or GSTIN..."
          className="form-input !pl-10 min-h-[44px] text-xs"
        />
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {accounts.map((a) => (
          <div key={a.id} className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-1.5">
            <div className="font-bold text-sm text-[var(--text-primary)]">{a.name}</div>
            <div className="text-xs text-[var(--text-muted)]">{a.industry || 'General'} · {a.contacts_count || 0} contacts</div>
            <div className="text-xs font-mono font-bold text-[var(--accent-primary)]">{a.open_deals_count || 0} open deals</div>
          </div>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono uppercase text-[11px]">
            <tr>
              <th className="p-4">Company</th>
              <th className="p-4">Industry</th>
              <th className="p-4">GSTIN</th>
              <th className="p-4 text-right">Contacts</th>
              <th className="p-4 text-right">Open Deals</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {accounts.map((a) => (
              <tr key={a.id} className="hover:bg-[var(--bg-primary)]/60">
                <td className="p-4 font-semibold">{a.name}</td>
                <td className="p-4 text-[var(--text-muted)]">{a.industry || '—'}</td>
                <td className="p-4 font-mono">{a.gstin || '—'}</td>
                <td className="p-4 text-right font-mono">{a.contacts_count || 0}</td>
                <td className="p-4 text-right font-mono font-bold">{a.open_deals_count || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate(form);
            }}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
          >
            <h2 className="font-display text-lg font-bold">New Account</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="form-label">Company Name *</label>
                <input required className="form-input min-h-[44px]" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label className="form-label">Industry</label>
                <input className="form-input min-h-[44px]" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
              </div>
              <div>
                <label className="form-label">GSTIN</label>
                <input className="form-input min-h-[44px]" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
              </div>
            </div>
            <DynamicCustomFields
              entityType="account"
              values={form.custom_data}
              onChange={(cd) => setForm({ ...form, custom_data: cd })}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNew(false)} className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]">Cancel</button>
              <button type="submit" disabled={createMutation.isPending} className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]">
                {createMutation.isPending ? 'Saving...' : 'Save Account'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
