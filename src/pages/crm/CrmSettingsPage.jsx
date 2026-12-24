import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  Cog6ToothIcon,
  EyeIcon,
  EyeSlashIcon,
  PlusIcon,
  ShieldCheckIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import { crmApi } from '../../api/crm';
import api from '../../api/api';
import MetaAdsIntegrationPanel from '../../components/crm/MetaAdsIntegrationPanel';
import { UnderDevBadge } from '../../components/crm/MetaDevBanner';
import { DEFAULT_TERMINOLOGY } from '../../context/CrmTerminologyContext';

const TABS = [
  { id: 'fields', label: 'Custom Fields' },
  { id: 'pipelines', label: 'Pipelines & Stages' },
  { id: 'terminology', label: 'Terminology' },
  { id: 'branding', label: 'Invoice & Quote Branding' },
  { id: 'roles', label: 'Roles & Permissions' },
  { id: 'integrations', label: 'Ad Integrations' },
  { id: 'audit', label: 'Audit Logs' },
  { id: 'policies', label: 'Policies' },
];

const ENTITY_OPTIONS = [
  { value: 'deal', label: 'Deal' },
  { value: 'contact', label: 'Contact' },
  { value: 'account', label: 'Company' },
  { value: 'lead', label: 'Lead' },
  { value: 'invoice', label: 'Invoice' },
];

const MAX_FIELDS_PER_ENTITY = 20;

const TERMINOLOGY_KEYS = [
  { key: 'leads', label: 'Leads Label', hint: 'e.g. Inquiries, Prospects' },
  { key: 'contacts', label: 'Contacts Label', hint: 'e.g. Dealers, Clients, Buyers' },
  { key: 'accounts', label: 'Companies Label', hint: 'e.g. Distributors, Channel Partners' },
  { key: 'deals', label: 'Deals Label', hint: 'e.g. Orders, Bookings, Projects' },
  { key: 'quotes', label: 'Quotes Label', hint: 'e.g. Rate Quotes, Proposals, BOQs' },
  { key: 'invoices', label: 'Invoices Label', hint: 'e.g. GST Invoices, Tax Bills' },
  { key: 'tasks', label: 'Tasks Label', hint: 'e.g. Follow-ups, Site Visits' },
];

const ROLE_TOGGLES = [
  { key: 'can_view_all_leads', label: 'View all leads' },
  { key: 'can_export_data', label: 'Export CSV / Excel' },
  { key: 'can_delete_records', label: 'Delete records' },
  { key: 'can_approve_discounts', label: 'Approve discounts' },
  { key: 'hide_finance', label: 'Hide finance' },
  { key: 'hide_cost', label: 'Hide cost' },
  { key: 'hide_contact_pii', label: 'Mask contact PII' },
];

const FIXED_ROLES = ['admin', 'manager', 'salesman'];

export default function CrmSettingsPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [tab, setTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'fields'
  );
  const [cfForm, setCfForm] = useState({
    entity_type: 'deal',
    key: '',
    label: '',
    field_type: 'text',
    optionsText: '',
    is_required: false,
    show_in_list: false,
  });
  const [policySaved, setPolicySaved] = useState(false);
  const [terminologyDraft, setTerminologyDraft] = useState(DEFAULT_TERMINOLOGY);
  const [brandingDraft, setBrandingDraft] = useState({
    logo_url: '',
    quote_prefix: 'QT-2026-',
    invoice_prefix: 'INV-2026-',
    default_terms: '',
    show_hsn_sac: true,
    show_discount_percent: true,
    show_item_description: true,
  });
  const [stageEdits, setStageEdits] = useState({});

  const fieldsQuery = useQuery({ queryKey: ['crm', 'custom-fields'], queryFn: () => crmApi.listCustomFields() });
  const pipelinesQuery = useQuery({ queryKey: ['crm', 'pipelines'], queryFn: crmApi.listPipelines, enabled: tab === 'pipelines' });
  const settingsQuery = useQuery({
    queryKey: ['crm', 'settings'],
    queryFn: crmApi.getSettings,
    enabled: ['policies', 'terminology', 'branding'].includes(tab),
  });
  const rolePrivacyQuery = useQuery({
    queryKey: ['crm', 'role-privacy'],
    queryFn: crmApi.listRolePrivacy,
    enabled: tab === 'roles',
  });
  const auditQuery = useQuery({
    queryKey: ['crm', 'audit-logs'],
    queryFn: () => api.get('/audit-logs/', { params: { limit: 30 } }).then((r) => r.data),
    enabled: tab === 'audit',
  });

  useEffect(() => {
    if (settingsQuery.data?.terminology_labels) {
      setTerminologyDraft({ ...DEFAULT_TERMINOLOGY, ...settingsQuery.data.terminology_labels });
    }
    if (settingsQuery.data?.document_branding) {
      setBrandingDraft((prev) => ({ ...prev, ...settingsQuery.data.document_branding }));
    }
  }, [settingsQuery.data]);

  const fields = fieldsQuery.data?.results || fieldsQuery.data || [];
  const pipelines = pipelinesQuery.data?.results || pipelinesQuery.data || [];
  const auditLogs = auditQuery.data?.results || auditQuery.data || [];
  const rolePolicies = rolePrivacyQuery.data?.results || rolePrivacyQuery.data || [];
  const settingsData = settingsQuery.data || {};

  const entityFieldCount = fields.filter((f) => f.entity_type === cfForm.entity_type).length;

  const createFieldMutation = useMutation({
    mutationFn: () => {
      const options =
        cfForm.field_type === 'select' || cfForm.field_type === 'multiselect'
          ? cfForm.optionsText
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean)
          : [];
      return crmApi.createCustomField({
        entity_type: cfForm.entity_type,
        key: cfForm.key,
        label: cfForm.label,
        field_type: cfForm.field_type,
        options,
        is_required: cfForm.is_required,
        show_in_list: cfForm.show_in_list,
        order: entityFieldCount,
      });
    },
    onSuccess: () => {
      toast.success('Custom field added.');
      setCfForm({
        entity_type: cfForm.entity_type,
        key: '',
        label: '',
        field_type: 'text',
        optionsText: '',
        is_required: false,
        show_in_list: false,
      });
      queryClient.invalidateQueries({ queryKey: ['crm', 'custom-fields'] });
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.key?.[0] ||
        err?.response?.data?.entity_type?.[0] ||
        err?.response?.data?.detail ||
        'Could not create custom field.';
      toast.error(msg);
    },
  });

  const updateFieldMutation = useMutation({
    mutationFn: ({ id, data }) => crmApi.updateCustomField(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm', 'custom-fields'] }),
  });

  const deleteFieldMutation = useMutation({
    mutationFn: (id) => crmApi.deleteCustomField(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['crm', 'custom-fields'] }),
  });

  const updateSettingsMutation = useMutation({
    mutationFn: (payload) => crmApi.updateSettings(payload),
    onSuccess: () => {
      setPolicySaved(true);
      toast.success('Settings saved.');
      setTimeout(() => setPolicySaved(false), 2000);
      queryClient.invalidateQueries({ queryKey: ['crm', 'settings'] });
    },
    onError: () => toast.error('Could not save settings.'),
  });

  const uploadLogoMutation = useMutation({
    mutationFn: (file) => crmApi.uploadBrandingLogo(file),
    onSuccess: (data) => {
      if (data?.document_branding) {
        setBrandingDraft((prev) => ({ ...prev, ...data.document_branding }));
      }
      toast.success('Logo uploaded.');
      queryClient.invalidateQueries({ queryKey: ['crm', 'settings'] });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Logo upload failed.'),
  });

  const saveStagesMutation = useMutation({
    mutationFn: ({ pipelineId, stages }) => crmApi.savePipelineStages(pipelineId, stages),
    onSuccess: () => {
      toast.success('Pipeline stages updated.');
      queryClient.invalidateQueries({ queryKey: ['crm', 'pipelines'] });
    },
    onError: () => toast.error('Failed to save stages.'),
  });

  const upsertRolePolicyMutation = useMutation({
    mutationFn: ({ roleName, existing, patch }) =>
      existing
        ? crmApi.updateRolePrivacy(existing.id, patch)
        : crmApi.createRolePrivacy({ role_name: roleName, ...patch }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['crm', 'role-privacy'] });
    },
  });

  const reorderField = (field, direction) => {
    const siblings = fields
      .filter((f) => f.entity_type === field.entity_type)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const idx = siblings.findIndex((f) => f.id === field.id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;
    const neighbor = siblings[swapIdx];
    updateFieldMutation.mutate({ id: field.id, data: { order: swapIdx } });
    updateFieldMutation.mutate({ id: neighbor.id, data: { order: idx } });
  };

  const getPipelineDraftStages = (pipeline) =>
    stageEdits[pipeline.id] ?? (pipeline.stages || []).map((s, idx) => ({ ...s, order: idx + 1 }));

  const patchStageDraft = (pipeline, index, patch) => {
    const next = [...getPipelineDraftStages(pipeline)];
    next[index] = { ...next[index], ...patch };
    setStageEdits((prev) => ({ ...prev, [pipeline.id]: next }));
  };

  const moveStageDraft = (pipeline, index, direction) => {
    const next = [...getPipelineDraftStages(pipeline)];
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= next.length) return;
    [next[index], next[swapIdx]] = [next[swapIdx], next[index]];
    const normalized = next.map((s, idx) => ({ ...s, order: idx + 1 }));
    setStageEdits((prev) => ({ ...prev, [pipeline.id]: normalized }));
  };

  const addStageDraft = (pipeline) => {
    const current = getPipelineDraftStages(pipeline);
    setStageEdits((prev) => ({
      ...prev,
      [pipeline.id]: [
        ...current,
        {
          name: 'New Stage',
          order: current.length + 1,
          win_probability: 50,
          color: '#3B82F6',
          rotten_days: 14,
          is_won: false,
          is_lost: false,
        },
      ],
    }));
  };

  const removeStageDraft = (pipeline, index) => {
    const next = getPipelineDraftStages(pipeline)
      .filter((_, idx) => idx !== index)
      .map((s, idx) => ({ ...s, order: idx + 1 }));
    setStageEdits((prev) => ({ ...prev, [pipeline.id]: next }));
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.875rem)]">
          CRM Governance &amp; Settings
        </h1>
        <p className="text-xs text-[var(--text-muted)]">
          Self-service customization engine: custom fields, pipeline stages, terminology labels, invoice branding, and role permissions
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold">Add Custom Field</h2>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                {entityFieldCount} / {MAX_FIELDS_PER_ENTITY} fields in {cfForm.entity_type}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                className="form-input min-h-[44px] text-xs"
                value={cfForm.entity_type}
                onChange={(e) => setCfForm({ ...cfForm, entity_type: e.target.value })}
              >
                {ENTITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <input
                required
                placeholder="Label (e.g. Site Area)"
                className="form-input min-h-[44px] text-xs"
                value={cfForm.label}
                onChange={(e) =>
                  setCfForm({
                    ...cfForm,
                    label: e.target.value,
                    key: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''),
                  })
                }
              />
              <select
                className="form-input min-h-[44px] text-xs"
                value={cfForm.field_type}
                onChange={(e) => setCfForm({ ...cfForm, field_type: e.target.value })}
              >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="currency">Currency (INR)</option>
                <option value="date">Date</option>
                <option value="select">Dropdown</option>
                <option value="multiselect">Multi-Select</option>
                <option value="checkbox">Checkbox</option>
                <option value="phone">Phone</option>
                <option value="url">URL</option>
              </select>
              <button
                type="submit"
                disabled={createFieldMutation.isPending || entityFieldCount >= MAX_FIELDS_PER_ENTITY}
                className="btn-primary !text-xs min-h-[44px] inline-flex items-center justify-center gap-1 disabled:opacity-50"
              >
                <PlusIcon className="w-4 h-4" />
                <span>Add Field</span>
              </button>
            </div>
            {(cfForm.field_type === 'select' || cfForm.field_type === 'multiselect') && (
              <input
                required
                placeholder="Dropdown options (comma-separated, e.g. Platinum, Gold, Silver)"
                className="form-input min-h-[40px] text-xs w-full"
                value={cfForm.optionsText}
                onChange={(e) => setCfForm({ ...cfForm, optionsText: e.target.value })}
              />
            )}
            <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-muted)]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfForm.is_required}
                  onChange={(e) => setCfForm({ ...cfForm, is_required: e.target.checked })}
                />
                Required on creation
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfForm.show_in_list}
                  onChange={(e) => setCfForm({ ...cfForm, show_in_list: e.target.checked })}
                />
                Show as table column
              </label>
              <span className="text-[11px]">
                Core system fields (<code>name</code>, <code>phone</code>, <code>deal_value</code>, <code>invoice_total</code>) are locked.
              </span>
            </div>
          </form>

          <div className="space-y-2">
            {fields.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6 text-center">No custom fields configured yet.</p>
            ) : (
              fields.map((f) => (
                <div
                  key={f.id}
                  className={`p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between text-xs gap-3 ${
                    f.is_active === false ? 'opacity-60' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <span className="font-mono uppercase text-[10px] px-2 py-0.5 rounded bg-[var(--bg-primary)] mr-2">
                      {f.entity_type}
                    </span>
                    <strong>{f.label}</strong>{' '}
                    <span className="text-[var(--text-muted)] font-mono">
                      ({f.key} · {f.field_type}{f.is_required ? ' · required' : ''}{f.show_in_list ? ' · column' : ''})
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Move up"
                      onClick={() => reorderField(f, -1)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-[var(--bg-primary)] cursor-pointer"
                    >
                      <ArrowUpIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Move down"
                      onClick={() => reorderField(f, 1)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-[var(--bg-primary)] cursor-pointer"
                    >
                      <ArrowDownIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title={f.is_active === false ? 'Show field' : 'Hide field'}
                      onClick={() => updateFieldMutation.mutate({ id: f.id, data: { is_active: f.is_active === false } })}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-[var(--bg-primary)] cursor-pointer"
                    >
                      {f.is_active === false ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${f.label}`}
                      onClick={() => deleteFieldMutation.mutate(f.id)}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center text-[var(--status-danger)] cursor-pointer"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'pipelines' && (
        <div className="space-y-4">
          {pipelines.map((p) => {
            const draftStages = getPipelineDraftStages(p);
            return (
              <div key={p.id} className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-sm font-bold">{p.name}</h2>
                    {p.is_default && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                        Default
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addStageDraft(p)}
                      className="btn-secondary !text-xs px-3 py-1.5 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <PlusIcon className="w-3.5 h-3.5" />
                      Add Stage
                    </button>
                    <button
                      type="button"
                      disabled={saveStagesMutation.isPending}
                      onClick={() => saveStagesMutation.mutate({ pipelineId: p.id, stages: draftStages })}
                      className="btn-primary !text-xs px-3.5 py-1.5 cursor-pointer"
                    >
                      Save Stages
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {draftStages.map((s, idx) => (
                    <div
                      key={s.id || `new-${idx}`}
                      className="p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex flex-wrap sm:flex-nowrap items-center gap-2 text-xs"
                    >
                      <input
                        type="color"
                        value={s.color || '#3B82F6'}
                        onChange={(e) => patchStageDraft(p, idx, { color: e.target.value })}
                        className="h-8 w-8 rounded border border-[var(--border-subtle)] cursor-pointer shrink-0"
                        title="Stage color"
                      />
                      <input
                        type="text"
                        value={s.name}
                        onChange={(e) => patchStageDraft(p, idx, { name: e.target.value })}
                        className="form-input min-h-[34px] text-xs flex-1 min-w-[140px]"
                      />
                      <label className="inline-flex items-center gap-1 shrink-0 text-[11px] text-[var(--text-muted)]">
                        Win %
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={s.win_probability ?? 0}
                          onChange={(e) => patchStageDraft(p, idx, { win_probability: Number(e.target.value) })}
                          className="form-input min-h-[34px] w-16 text-xs font-mono"
                        />
                      </label>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveStageDraft(p, idx, -1)}
                          className="p-1.5 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUpIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveStageDraft(p, idx, 1)}
                          className="p-1.5 rounded hover:bg-[var(--bg-surface)] cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDownIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeStageDraft(p, idx)}
                          className="p-1.5 rounded text-[var(--status-danger)] hover:bg-[var(--bg-surface)] cursor-pointer"
                          title="Remove stage"
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'terminology' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateSettingsMutation.mutate({ terminology_labels: terminologyDraft });
          }}
          className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4"
        >
          <div>
            <h2 className="font-display text-sm font-bold">Terminology / Label Renamer</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Rename core navigation labels across the CRM sidebar instantly without touching code.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {TERMINOLOGY_KEYS.map(({ key, label, hint }) => (
              <div key={key}>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  {label}
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={terminologyDraft[key] || ''}
                  placeholder={hint}
                  onChange={(e) =>
                    setTerminologyDraft((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  className="form-input min-h-[40px] w-full text-xs"
                />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setTerminologyDraft(DEFAULT_TERMINOLOGY)}
              className="btn-secondary !text-xs px-3.5 py-2 cursor-pointer"
            >
              Reset Defaults
            </button>
            <button
              type="submit"
              disabled={updateSettingsMutation.isPending}
              className="btn-primary !text-xs px-4 py-2 cursor-pointer"
            >
              Save Labels
            </button>
          </div>
        </form>
      )}

      {tab === 'branding' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateSettingsMutation.mutate({ document_branding: brandingDraft });
          }}
          className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-5"
        >
          <div>
            <h2 className="font-display text-sm font-bold">Invoice &amp; Quote Template Customizer</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Configure white-label logo, document numbering prefixes, default Terms &amp; Conditions, and optional GST columns.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 p-4 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
            {brandingDraft.logo_url ? (
              <img
                src={brandingDraft.logo_url}
                alt="Company logo"
                className="h-12 w-auto max-w-[160px] object-contain rounded border border-[var(--border-subtle)] bg-white p-1"
              />
            ) : (
              <div className="h-12 w-28 rounded border border-dashed border-[var(--border-subtle)] flex items-center justify-center text-[10px] text-[var(--text-muted)]">
                No Logo
              </div>
            )}
            <div className="space-y-1">
              <label className="btn-secondary !text-xs px-3 py-1.5 cursor-pointer inline-block">
                <span>{uploadLogoMutation.isPending ? 'Uploading...' : 'Upload Logo'}</span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.svg"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadLogoMutation.mutate(file);
                  }}
                />
              </label>
              <p className="text-[11px] text-[var(--text-muted)]">PNG, JPG, WebP, or SVG · Max 2 MB</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Quote Prefix
              </label>
              <input
                type="text"
                value={brandingDraft.quote_prefix}
                placeholder="QT-2026-"
                onChange={(e) => setBrandingDraft((prev) => ({ ...prev, quote_prefix: e.target.value }))}
                className="form-input min-h-[40px] w-full text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Invoice Prefix
              </label>
              <input
                type="text"
                value={brandingDraft.invoice_prefix}
                placeholder="INV-2026-"
                onChange={(e) => setBrandingDraft((prev) => ({ ...prev, invoice_prefix: e.target.value }))}
                className="form-input min-h-[40px] w-full text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
              Default Terms &amp; Conditions
            </label>
            <textarea
              rows={3}
              value={brandingDraft.default_terms}
              onChange={(e) => setBrandingDraft((prev) => ({ ...prev, default_terms: e.target.value }))}
              className="form-input w-full text-xs py-2"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            {[
              { key: 'show_hsn_sac', label: 'Show HSN / SAC Code' },
              { key: 'show_discount_percent', label: 'Show Discount %' },
              { key: 'show_item_description', label: 'Show Item Description' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] cursor-pointer"
              >
                <span>{item.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(brandingDraft[item.key])}
                  onChange={(e) =>
                    setBrandingDraft((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                />
              </label>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={updateSettingsMutation.isPending}
              className="btn-primary !text-xs px-4 py-2 cursor-pointer"
            >
              Save Branding
            </button>
          </div>
        </form>
      )}

      {tab === 'roles' && (
        <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheckIcon className="w-5 h-5 text-[var(--accent-primary)]" />
              <h2 className="font-display text-sm font-bold">CRM Role &amp; Permission Matrix</h2>
            </div>
            <Link to="/settings/team" className="btn-secondary !text-xs px-3 py-2">Manage Team Roles</Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)]">
                  <th className="py-2 pr-4 font-semibold text-[var(--text-muted)]">Permission</th>
                  {FIXED_ROLES.map((role) => (
                    <th key={role} className="py-2 px-3 font-semibold uppercase text-[11px] text-center text-[var(--text-muted)]">
                      {role === 'salesman' ? 'Sales Rep' : role}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {ROLE_TOGGLES.map((perm) => (
                  <tr key={perm.key}>
                    <td className="py-2.5 pr-4 font-medium text-[var(--text-primary)]">{perm.label}</td>
                    {FIXED_ROLES.map((role) => {
                      const existing = rolePolicies.find(
                        (p) => (p.role_name || '').toLowerCase() === role
                      );
                      const checked = existing ? Boolean(existing[perm.key]) : role === 'admin';
                      return (
                        <td key={role} className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={role === 'admin' || upsertRolePolicyMutation.isPending}
                            onChange={(e) =>
                              upsertRolePolicyMutation.mutate({
                                roleName: role,
                                existing,
                                patch: { [perm.key]: e.target.checked },
                              })
                            }
                            className="h-4 w-4 accent-[var(--accent-primary)] cursor-pointer disabled:opacity-50"
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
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
