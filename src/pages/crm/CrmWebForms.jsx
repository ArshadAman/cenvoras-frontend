import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  BeakerIcon,
  ClipboardDocumentIcon,
  CodeBracketIcon,
  EyeIcon,
  GlobeAltIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { leadOpsApi } from '../../api/leadOps';
import { TAP_FEEDBACK } from '../../styles/crmMotionTokens';

const DEFAULT_FIELDS = [
  { key: 'name', label: 'Full Name', type: 'text', required: true },
  { key: 'phone', label: 'Phone Number', type: 'tel', required: true },
  { key: 'email', label: 'Email Address', type: 'email', required: false },
  { key: 'company', label: 'Company / Project', type: 'text', required: false },
];

export default function CrmWebForms() {
  const queryClient = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [logsForm, setLogsForm] = useState(null);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [testResult, setTestResult] = useState('');
  const [form, setForm] = useState({
    name: '',
    thank_you_message: 'Thank you! Our team will reach out shortly.',
    target_type: 'deal_pipeline',
    target_pipeline: '',
    target_campaign: '',
    fields_config: DEFAULT_FIELDS,
    theme_config: {
      background: 'light',
      primary_color: '#2563EB',
      logo_url: '',
      subtitle: '',
      button_text: 'Submit Inquiry',
    },
  });
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState('text');
  const [newFieldOptions, setNewFieldOptions] = useState('');

  const formsQuery = useQuery({ queryKey: ['crm', 'webforms'], queryFn: crmApi.listWebForms });
  const pipelinesQuery = useQuery({ queryKey: ['crm', 'pipelines'], queryFn: crmApi.listPipelines, enabled: showNew });
  const campaignsQuery = useQuery({
    queryKey: ['lead-ops', 'campaigns'],
    queryFn: () => leadOpsApi.getCampaigns().then((r) => r.data),
    enabled: showNew,
  });
  const submissionsQuery = useQuery({
    queryKey: ['crm', 'webforms', logsForm?.id, 'submissions'],
    queryFn: () => crmApi.listWebFormSubmissions(logsForm.id),
    enabled: Boolean(logsForm?.id),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => crmApi.createWebForm(payload),
    onSuccess: () => {
      setShowNew(false);
      setForm({ ...form, name: '', fields_config: DEFAULT_FIELDS });
      queryClient.invalidateQueries({ queryKey: ['crm', 'webforms'] });
    },
  });

  const testMutation = useMutation({
    mutationFn: (id) => crmApi.testWebForm(id),
    onSuccess: (res) => {
      setTestResult(`Test submission processed: ${res?.result?.status || 'ok'}`);
      queryClient.invalidateQueries({ queryKey: ['crm', 'webforms'] });
    },
  });

  const forms = formsQuery.data?.results || formsQuery.data || [];
  const pipelines = pipelinesQuery.data?.results || pipelinesQuery.data || [];
  const campaigns = campaignsQuery.data?.results || campaignsQuery.data || [];

  const copyText = (id, text) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.875rem)]">
            Web Forms &amp; Ad Capture
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Visual field builder, pipeline/campaign routing, honeypot spam shield &amp; webhook delivery logs
          </p>
        </div>
        <motion.button
          type="button"
          {...TAP_FEEDBACK}
          onClick={() => setShowNew(true)}
          className="btn-primary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <PlusIcon className="w-4 h-4" />
          <span>New Web Form</span>
        </motion.button>
      </div>

      {testResult && (
        <div className="p-3 rounded-xl bg-[var(--status-success-bg)] text-[var(--status-success-text)] text-xs font-semibold flex items-center justify-between">
          <span>{testResult}</span>
          <button type="button" onClick={() => setTestResult('')} className="underline cursor-pointer">Dismiss</button>
        </div>
      )}

      {forms.length === 0 && !formsQuery.isLoading ? (
        <div className="p-8 rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center space-y-3">
          <GlobeAltIcon className="w-8 h-8 text-[var(--accent-primary)] mx-auto" />
          <h2 className="font-display text-base font-bold">Capture Leads Automatically from Any Website or Ad</h2>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
            Build a custom form with honeypot spam protection, route leads into your Deal Pipeline or Cold-Call Campaign, and verify with a 1-click test submission.
          </p>
          <button type="button" onClick={() => setShowNew(true)} className="btn-primary !text-xs !py-2.5 px-4 min-h-[44px]">
            Create Your First Web Form
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {forms.map((wf) => {
            const publicUrl = `${window.location.origin}/f/${wf.slug}`;
            const embedCode = `<iframe src="${publicUrl}" width="100%" height="520" style="border:0;border-radius:16px;"></iframe>`;
            return (
              <div key={wf.id} className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <GlobeAltIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                    <span className="font-display text-sm font-bold truncate">{wf.name}</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[var(--accent-primary)] shrink-0">
                    {wf.submissions_count || 0} leads
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)] flex flex-wrap gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                    Route: {wf.target_type === 'lead_campaign' ? 'Lead Campaign' : 'CRM Deal Pipeline'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                    {(wf.fields_config || []).length} fields · Honeypot Active
                  </span>
                </div>
                <div className="text-[11px] font-mono text-[var(--text-muted)] break-all bg-[var(--bg-primary)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
                  Public: /f/{wf.slug}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(`link-${wf.id}`, publicUrl)}
                    className="btn-secondary !text-xs !py-2 px-3 min-h-[40px] inline-flex items-center gap-1.5"
                  >
                    <ClipboardDocumentIcon className="w-4 h-4" />
                    <span>{copiedId === `link-${wf.id}` ? 'Copied!' : 'Copy Link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText(`embed-${wf.id}`, embedCode)}
                    className="btn-secondary !text-xs !py-2 px-3 min-h-[40px] inline-flex items-center gap-1.5"
                  >
                    <CodeBracketIcon className="w-4 h-4" />
                    <span>{copiedId === `embed-${wf.id}` ? 'Embed Copied!' : 'Embed HTML'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => testMutation.mutate(wf.id)}
                    disabled={testMutation.isPending}
                    className="btn-secondary !text-xs !py-2 px-3 min-h-[40px] inline-flex items-center gap-1.5"
                  >
                    <BeakerIcon className="w-4 h-4" />
                    <span>Test Submit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogsForm(wf)}
                    className="btn-secondary !text-xs !py-2 px-3 min-h-[40px] inline-flex items-center gap-1.5"
                  >
                    <EyeIcon className="w-4 h-4" />
                    <span>Logs</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate({
                ...form,
                target_pipeline: form.target_pipeline || null,
                target_campaign: form.target_campaign || null,
              });
            }}
            className="w-full max-w-xl max-h-[90dvh] overflow-y-auto p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
          >
            <h2 className="font-display text-lg font-bold">New Web-to-Lead Form</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="form-label">Form Name *</label>
                <input required className="form-input min-h-[44px]" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Google Ads Inquiry Form" />
              </div>
              <div>
                <label className="form-label">Destination Route</label>
                <select className="form-input min-h-[44px] text-xs" value={form.target_type} onChange={(e) => setForm({ ...form, target_type: e.target.value })}>
                  <option value="deal_pipeline">CRM Deal Pipeline</option>
                  <option value="lead_campaign">Lead Ops Calling Campaign</option>
                </select>
              </div>
              {form.target_type === 'deal_pipeline' ? (
                <div>
                  <label className="form-label">Target Pipeline</label>
                  <select className="form-input min-h-[44px] text-xs" value={form.target_pipeline} onChange={(e) => setForm({ ...form, target_pipeline: e.target.value })}>
                    <option value="">-- Default Pipeline --</option>
                    {pipelines.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="form-label">Target Campaign</label>
                  <select className="form-input min-h-[44px] text-xs" value={form.target_campaign} onChange={(e) => setForm({ ...form, target_campaign: e.target.value })}>
                    <option value="">-- Select Campaign --</option>
                    {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="form-label">Thank-You Message</label>
                <input className="form-input min-h-[44px]" value={form.thank_you_message} onChange={(e) => setForm({ ...form, thank_you_message: e.target.value })} />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              <div className="text-xs font-bold">Form Fields ({form.fields_config.length})</div>
              <div className="space-y-1.5">
                {form.fields_config.map((f, idx) => (
                  <div key={`${f.key}-${idx}`} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs">
                    <span className="font-semibold">{f.label} <span className="text-[var(--text-muted)] font-mono">({f.type})</span></span>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={f.required}
                          onChange={(e) => {
                            const updated = form.fields_config.map((item, i) => i === idx ? { ...item, required: e.target.checked } : item);
                            setForm({ ...form, fields_config: updated });
                          }}
                        />
                        Required
                      </label>
                      {form.fields_config.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove ${f.label}`}
                          onClick={() => setForm({ ...form, fields_config: form.fields_config.filter((_, i) => i !== idx) })}
                          className="p-1 text-[var(--status-danger)] cursor-pointer"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  className="form-input min-h-[40px] text-xs flex-1"
                  placeholder="Add custom field label..."
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                />
                <select className="form-input min-h-[40px] text-xs w-28" value={newFieldType} onChange={(e) => setNewFieldType(e.target.value)}>
                  <option value="text">Text</option>
                  <option value="tel">Phone</option>
                  <option value="email">Email</option>
                  <option value="number">Number</option>
                  <option value="textarea">Long Text</option>
                  <option value="select">Dropdown</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    if (!newFieldLabel.trim()) return;
                    const key = newFieldLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
                    const options =
                      newFieldType === 'select'
                        ? newFieldOptions.split(',').map((s) => s.trim()).filter(Boolean)
                        : undefined;
                    setForm({
                      ...form,
                      fields_config: [
                        ...form.fields_config,
                        { key, label: newFieldLabel.trim(), type: newFieldType, required: false, ...(options ? { options } : {}) },
                      ],
                    });
                    setNewFieldLabel('');
                    setNewFieldOptions('');
                  }}
                  className="btn-secondary !text-xs px-3 min-h-[40px]"
                >
                  Add
                </button>
              </div>
              {newFieldType === 'select' && (
                <input
                  className="form-input min-h-[38px] text-xs"
                  placeholder="Dropdown options (comma-separated, e.g. Basic, Pro, Enterprise)"
                  value={newFieldOptions}
                  onChange={(e) => setNewFieldOptions(e.target.value)}
                />
              )}
            </div>

            {/* Look & Branding Customizer */}
            <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
              <div className="text-xs font-bold">Look &amp; Branding</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="form-label">Background Style</label>
                  <select
                    className="form-input min-h-[40px] text-xs"
                    value={form.theme_config.background}
                    onChange={(e) => setForm({ ...form, theme_config: { ...form.theme_config, background: e.target.value } })}
                  >
                    <option value="light">Clean Light</option>
                    <option value="dark">Modern Dark</option>
                    <option value="gradient">Indigo Gradient</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Primary Button Color</label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      value={form.theme_config.primary_color}
                      onChange={(e) => setForm({ ...form, theme_config: { ...form.theme_config, primary_color: e.target.value } })}
                      className="h-10 w-12 rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                    />
                    <input
                      className="form-input min-h-[40px] text-xs font-mono flex-1"
                      value={form.theme_config.primary_color}
                      onChange={(e) => setForm({ ...form, theme_config: { ...form.theme_config, primary_color: e.target.value } })}
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="form-label">Subtitle / Short Pitch</label>
                  <input
                    className="form-input min-h-[40px] text-xs"
                    placeholder="e.g. Tell us about your project and we'll reply within 1 hour."
                    value={form.theme_config.subtitle}
                    onChange={(e) => setForm({ ...form, theme_config: { ...form.theme_config, subtitle: e.target.value } })}
                  />
                </div>
                <div>
                  <label className="form-label">Logo URL (optional)</label>
                  <input
                    type="url"
                    className="form-input min-h-[40px] text-xs"
                    placeholder="https://..."
                    value={form.theme_config.logo_url}
                    onChange={(e) => setForm({ ...form, theme_config: { ...form.theme_config, logo_url: e.target.value } })}
                  />
                </div>
                <div>
                  <label className="form-label">Submit Button Text</label>
                  <input
                    className="form-input min-h-[40px] text-xs"
                    placeholder="Submit Inquiry"
                    value={form.theme_config.button_text}
                    onChange={(e) => setForm({ ...form, theme_config: { ...form.theme_config, button_text: e.target.value } })}
                  />
                </div>
              </div>
              <div
                className={`p-3 rounded-xl border text-center text-xs space-y-1.5 ${
                  form.theme_config.background === 'light'
                    ? 'bg-white text-slate-900 border-slate-200'
                    : form.theme_config.background === 'gradient'
                    ? 'bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white border-white/10'
                    : 'bg-slate-900 text-white border-slate-700'
                }`}
              >
                <div className="font-bold">{form.name || 'Live Form Preview'}</div>
                {form.theme_config.subtitle && <div className="opacity-75 text-[11px]">{form.theme_config.subtitle}</div>}
                <div
                  className="inline-block px-4 py-1.5 rounded-lg text-white text-[11px] font-bold"
                  style={{ backgroundColor: form.theme_config.primary_color }}
                >
                  {form.theme_config.button_text || 'Submit Inquiry'}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNew(false)} className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]">Cancel</button>
              <button type="submit" disabled={createMutation.isPending} className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]">Create Form</button>
            </div>
          </form>
        </div>
      )}

      {logsForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-lg max-h-[80dvh] overflow-y-auto p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">
                {selectedSubmission ? `Submission Details — ${logsForm.name}` : `Delivery Logs — ${logsForm.name}`}
              </h2>
              <div className="flex gap-2">
                {selectedSubmission && (
                  <button type="button" onClick={() => setSelectedSubmission(null)} className="btn-secondary !text-xs px-3 py-1.5">
                    Back
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSubmission(null);
                    setLogsForm(null);
                  }}
                  className="btn-secondary !text-xs px-3 py-1.5"
                >
                  Close
                </button>
              </div>
            </div>
            {selectedSubmission ? (
              <div className="space-y-4 text-xs">
                <div className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex items-center justify-between">
                  <span className="font-semibold">{selectedSubmission.subject}</span>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {new Date(selectedSubmission.created_at).toLocaleString()}
                  </span>
                </div>
                <div className="space-y-2">
                  <div className="text-[11px] font-mono uppercase font-bold text-[var(--text-muted)]">
                    Submitted Fields
                  </div>
                  <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60">
                    {Object.entries(selectedSubmission.submitted_data || selectedSubmission.metadata?.data || {}).map(([k, v]) => (
                      <div key={k} className="p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-1">
                        <span className="font-mono uppercase text-[11px] text-[var(--text-muted)] shrink-0">
                          {k.replace(/_/g, ' ')}
                        </span>
                        <span className="font-semibold break-words text-left sm:text-right">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {selectedSubmission.metadata?.utm && Object.values(selectedSubmission.metadata.utm).some(Boolean) && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-mono uppercase font-bold text-[var(--text-muted)]">UTM / Source</div>
                    <div className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] font-mono text-[11px] space-y-0.5">
                      {Object.entries(selectedSubmission.metadata.utm).filter(([, v]) => Boolean(v)).map(([k, v]) => (
                        <div key={k}>{k}: {String(v)}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (submissionsQuery.data || []).length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6 text-center">No submissions logged yet.</p>
            ) : (
              <div className="space-y-2.5">
                {(submissionsQuery.data || []).map((log) => {
                  const entries = Object.entries(log.submitted_data || log.metadata?.data || {});
                  return (
                    <div
                      key={log.id}
                      onClick={() => setSelectedSubmission(log)}
                      className="p-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] transition text-xs space-y-2 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold">{log.subject}</div>
                        <div className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                          {new Date(log.created_at).toLocaleString()}
                        </div>
                      </div>
                      {entries.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
                          {entries.map(([k, v]) => (
                            <div key={k} className="text-[11px] min-w-0">
                              <span className="font-mono uppercase text-[var(--text-muted)] mr-1">{k.replace(/_/g, ' ')}:</span>
                              <span className="font-semibold break-words">{String(v)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-[11px]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSubmission(log);
                          }}
                          className="text-[var(--accent-primary)] font-bold underline"
                        >
                          View Full Submission →
                        </button>
                        <div className="flex gap-3" onClick={(e) => e.stopPropagation()}>
                          {log.contact && (
                            <a href="/crm/contacts" className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] underline">
                              Contact
                            </a>
                          )}
                          {log.deal && (
                            <a href="/crm/deals" className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] underline">
                              Deal
                            </a>
                          )}
                          {log.lead && (
                            <a href="/lead-ops/dashboard" className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] underline">
                              Lead
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
