import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';

export default function CrmSettingsPage() {
  const queryClient = useQueryClient();
  const [cfForm, setCfForm] = useState({ entity_type: 'deal', key: '', label: '', field_type: 'text', is_required: false });

  const fieldsQuery = useQuery({
    queryKey: ['crm', 'custom-fields'],
    queryFn: () => crmApi.listCustomFields(),
  });

  const createFieldMutation = useMutation({
    mutationFn: () => crmApi.createCustomField(cfForm),
    onSuccess: () => {
      setCfForm({ entity_type: 'deal', key: '', label: '', field_type: 'text', is_required: false });
      queryClient.invalidateQueries({ queryKey: ['crm', 'custom-fields'] });
    },
  });

  const deleteFieldMutation = useMutation({
    mutationFn: (id) => crmApi.deleteCustomField(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm', 'custom-fields'] }),
  });

  const fields = fieldsQuery.data?.results || fieldsQuery.data || [];

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.875rem)]">
          CRM Settings &amp; Custom Fields
        </h1>
        <p className="text-xs text-[var(--text-muted)]">Define custom fields for any industry across Deals, Contacts, and Accounts</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createFieldMutation.mutate();
        }}
        className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4"
      >
        <h2 className="font-display text-sm font-bold">Add Custom Field</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select className="form-input min-h-[44px] text-xs" value={cfForm.entity_type} onChange={(e) => setCfForm({ ...cfForm, entity_type: e.target.value })}>
            <option value="deal">Deal</option>
            <option value="contact">Contact</option>
            <option value="account">Account</option>
            <option value="lead">Lead</option>
          </select>
          <input required placeholder="Label (e.g. Site Area)" className="form-input min-h-[44px] text-xs" value={cfForm.label} onChange={(e) => setCfForm({ ...cfForm, label: e.target.value, key: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_') })} />
          <select className="form-input min-h-[44px] text-xs" value={cfForm.field_type} onChange={(e) => setCfForm({ ...cfForm, field_type: e.target.value })}>
            <option value="text">Text</option>
            <option value="number">Number</option>
            <option value="currency">Currency</option>
            <option value="date">Date</option>
            <option value="select">Select</option>
            <option value="phone">Phone</option>
            <option value="url">URL</option>
          </select>
          <button type="submit" disabled={createFieldMutation.isPending} className="btn-primary !text-xs min-h-[44px] inline-flex items-center justify-center gap-1">
            <PlusIcon className="w-4 h-4" />
            <span>Add Field</span>
          </button>
        </div>
      </form>

      <div className="space-y-2">
        {fields.map((f) => (
          <div key={f.id} className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between text-xs">
            <div>
              <span className="font-mono uppercase text-[10px] px-2 py-0.5 rounded bg-[var(--bg-primary)] mr-2">{f.entity_type}</span>
              <strong>{f.label}</strong> <span className="text-[var(--text-muted)] font-mono">({f.key} · {f.field_type})</span>
            </div>
            <button type="button" onClick={() => deleteFieldMutation.mutate(f.id)} className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[var(--status-danger)]">
              <TrashIcon className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
