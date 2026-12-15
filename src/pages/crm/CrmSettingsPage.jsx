import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Cog6ToothIcon,
  PlusIcon,
  ShieldCheckIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import api from '../../api/api';
import MetaAdsIntegrationPanel from '../../components/crm/MetaAdsIntegrationPanel';
import { UnderDevBadge } from '../../components/crm/MetaDevBanner';

const TABS = [
  { id: 'fields', label: 'Custom Fields' },
  { id: 'pipelines', label: 'Pipelines & Stages' },
  { id: 'integrations', label: 'Ad Integrations' },
  { id: 'roles', label: 'Roles & Permissions' },
  { id: 'audit', label: 'Audit Logs' },
  { id: 'policies', label: 'Policies' },
];

export default function CrmSettingsPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [tab, setTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'fields'
  );
  const [cfForm, setCfForm] = useState({ entity_type: 'deal', key: '', label: '', field_type: 'text', is_required: false });
  const [policySaved, setPolicySaved] = useState(false);

  const fieldsQuery = useQuery({ queryKey: ['crm', 'custom-fields'], queryFn: () => crmApi.listCustomFields() });
  const pipelinesQuery = useQuery({ queryKey: ['crm', 'pipelines'], queryFn: crmApi.listPipelines, enabled: tab === 'pipelines' });
  const settingsQuery = useQuery({ queryKey: ['crm', 'settings'], queryFn: crmApi.getSettings, enabled: tab === 'policies' });
  const auditQuery = useQuery({
    queryKey: ['crm', 'audit-logs'],
    queryFn: () => api.get('/audit-logs/', { params: { limit: 30 } }).then((r) => r.data),
    enabled: tab === 'audit',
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

  const updateSettingsMutation = useMutation({
    mutationFn: (payload) => crmApi.updateSettings(payload),
    onSuccess: () => {
      setPolicySaved(true);
      setTimeout(() => setPolicySaved(false), 2000);
      queryClient.invalidateQueries({ queryKey: ['crm', 'settings'] });
    },
  });

  const fields = fieldsQuery.data?.results || fieldsQuery.data || [];
  const pipelines = pipelinesQuery.data?.results || pipelinesQuery.data || [];
  const auditLogs = auditQuery.data?.results || auditQuery.data || [];
  const settingsData = settingsQuery.data || {};

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.875rem)]">
          CRM Governance &amp; Settings
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Custom fields, pipeline stages &amp; rotting thresholds, role matrix, audit logs, and duplicate/notification policies
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {t.label}
              {t.id === 'integrations' && <UnderDevBadge />}
            </span>
          </button>
        ))}
      </div>

      {tab === 'fields' && (
        <div className="space-y-4">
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
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
              <input type="checkbox" checked={cfForm.is_required} onChange={(e) => setCfForm({ ...cfForm, is_required: e.target.checked })} />
              Required on creation
            </label>
          </form>

          <div className="space-y-2">
            {fields.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6 text-center">No custom fields configured yet.</p>
            ) : (
              fields.map((f) => (
                <div key={f.id} className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono uppercase text-[10px] px-2 py-0.5 rounded bg-[var(--bg-primary)] mr-2">{f.entity_type}</span>
                    <strong>{f.label}</strong>{' '}
                    <span className="text-[var(--text-muted)] font-mono">
                      ({f.key} · {f.field_type}{f.is_required ? ' · required' : ''})
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete ${f.label}`}
                    onClick={() => deleteFieldMutation.mutate(f.id)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center text-[var(--status-danger)] cursor-pointer"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'pipelines' && (
        <div className="space-y-4">
          {pipelines.map((p) => (
            <div key={p.id} className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold">{p.name}</h2>
                {p.is_default && <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">Default</span>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(p.stages || []).map((s) => (
                  <div key={s.id} className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color || '#3B82F6' }} />
                      <span className="font-semibold">{s.name}</span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {s.win_probability}% win · {s.rotten_days}d rot
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'roles' && (
        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheckIcon className="w-5 h-5 text-[var(--accent-primary)]" />
              <h2 className="font-display text-sm font-bold">CRM Role &amp; Permission Matrix</h2>
            </div>
            <Link to="/settings/team" className="btn-secondary !text-xs px-3 py-2">Manage Team Roles</Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] space-y-1">
              <div className="font-bold">Admin / Owner</div>
              <p className="text-[var(--text-muted)]">Full access to Deals, Billing, WebForms, Settings, Import Rollback &amp; Audit Logs.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] space-y-1">
              <div className="font-bold">Manager / Coordinator</div>
              <p className="text-[var(--text-muted)]">Manage team leads, approve cold-call conversions, lock campaigns, view analytics.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] space-y-1">
              <div className="font-bold">Sales Rep / Caller</div>
              <p className="text-[var(--text-muted)]">Work assigned leads, log calls &amp; callbacks, manage owned deals &amp; tasks.</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
          <h2 className="font-display text-sm font-bold">Recent Administrative &amp; Data Audit Trail</h2>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">No audit events found or insufficient permissions.</p>
          ) : (
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {auditLogs.slice(0, 25).map((log) => (
                <div key={log.id} className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex items-center justify-between text-xs">
                  <div>
                    <span className="font-mono font-bold mr-2">{log.action}</span>
                    <span className="text-[var(--text-muted)]">{log.model_name} · {log.object_repr}</span>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">{log.user_email || 'System'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'integrations' && <MetaAdsIntegrationPanel />}

      {tab === 'policies' && (
        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
          <div className="flex items-center gap-2">
            <Cog6ToothIcon className="w-5 h-5 text-[var(--accent-primary)]" />
            <h2 className="font-display text-sm font-bold">Workspace Automation &amp; Deduplication Policies</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] cursor-pointer">
              <span>Auto-create Callback Tasks on Lead Call Log</span>
              <input
                type="checkbox"
                checked={settingsData.auto_create_callback_tasks ?? true}
                onChange={(e) => updateSettingsMutation.mutate({ auto_create_callback_tasks: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] cursor-pointer">
              <span>Flag Rotting Deals Automatically</span>
              <input
                type="checkbox"
                checked={settingsData.enable_rotten_deal_alerts ?? true}
                onChange={(e) => updateSettingsMutation.mutate({ enable_rotten_deal_alerts: e.target.checked })}
              />
            </label>
          </div>
          {policySaved && <p className="text-xs font-semibold text-emerald-500">Policy updated.</p>}
        </div>
      )}
    </div>
  );
}
