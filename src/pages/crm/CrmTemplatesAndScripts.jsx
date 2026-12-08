import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ClipboardDocumentIcon,
  PhoneIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { CRM_MOTION, TAP_FEEDBACK } from '../../styles/crmMotionTokens';

export default function CrmTemplatesAndScripts() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('templates');
  const [showNew, setShowNew] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const [selectedContactId, setSelectedContactId] = useState('');
  const [previewOut, setPreviewOut] = useState(null);
  const [form, setForm] = useState({ channel: 'whatsapp', name: '', subject: '', body: '' });

  const contactsQuery = useQuery({
    queryKey: ['crm', 'contacts', 'tmpl-picker'],
    queryFn: () => crmApi.listContacts({}),
  });
  const contactsList = contactsQuery.data?.results || contactsQuery.data || [];

  const templatesQuery = useQuery({
    queryKey: ['crm', 'templates'],
    queryFn: () => crmApi.listTemplates(),
  });

  const scriptsQuery = useQuery({
    queryKey: ['crm', 'scripts'],
    queryFn: () => crmApi.listCallScripts(),
  });

  const createTemplateMutation = useMutation({
    mutationFn: (payload) => crmApi.createTemplate(payload),
    onSuccess: () => {
      setShowNew(false);
      setForm({ channel: 'whatsapp', name: '', subject: '', body: '' });
      queryClient.invalidateQueries({ queryKey: ['crm', 'templates'] });
    },
  });

  const templates = templatesQuery.data?.results || templatesQuery.data || [];
  const scripts = scriptsQuery.data?.results || scriptsQuery.data || [];

  const handleCopy = (id, text, tmpl = null) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    if (tmpl && selectedContactId) {
      crmApi.logOutreach({
        template_id: tmpl.id,
        contact_id: selectedContactId,
        channel: tmpl.channel,
      }).catch(() => {});
    }
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handlePreviewWithRecord = async (tmpl) => {
    const res = await crmApi.renderTemplatePreview(tmpl.id, {
      contact_id: selectedContactId || undefined,
    });
    const bodyText = res?.body || tmpl.body || '';
    const unresolved = bodyText.match(/\{\{[^}]+\}\}/g) || [];
    setPreviewOut({ id: tmpl.id, subject: res?.subject || tmpl.subject, body: bodyText, unresolved });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.875rem)]">
            Templates &amp; Call Scripts
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Reusable Email/WhatsApp templates (Copy / mailto / wa.me) &amp; guided cold-calling scripts
          </p>
        </div>
        {tab === 'templates' && (
          <motion.button
            type="button"
            {...TAP_FEEDBACK}
            onClick={() => setShowNew(true)}
            className="btn-primary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span>New Template</span>
          </motion.button>
        )}
      </div>

      {/* Tabs + Live Record Preview Picker */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        {[
          { id: 'templates', label: 'Message Templates' },
          { id: 'scripts', label: 'Cold Call Scripts' },
        ].map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                active ? 'text-[var(--text-on-accent)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="crm-tmpl-tab"
                  transition={CRM_MOTION.springResponsive}
                  className="absolute inset-0 rounded-lg bg-[var(--accent-primary)]"
                />
              )}
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
        </div>
        {tab === 'templates' && (
          <select
            value={selectedContactId}
            onChange={(e) => {
              setSelectedContactId(e.target.value);
              setPreviewOut(null);
            }}
            aria-label="Select contact for live template preview"
            className="form-input min-h-[40px] text-xs sm:max-w-xs"
          >
            <option value="">Preview with sample / contact...</option>
            {contactsList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.first_name} {c.last_name} ({c.phone || c.email || 'No contact info'})
              </option>
            ))}
          </select>
        )}
      </div>

      {tab === 'templates' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((t) => (
            <div key={t.id} className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                  {t.channel}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handlePreviewWithRecord(t)}
                    className="min-h-[36px] px-3 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold cursor-pointer"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(t.id, previewOut?.id === t.id ? previewOut.body : t.body, t)}
                    className="min-h-[36px] px-3 rounded-lg border border-[var(--border-subtle)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ClipboardDocumentIcon className="w-4 h-4" />
                    <span>{copiedId === t.id ? 'Copied!' : 'Copy'}</span>
                  </button>
                </div>
              </div>
              <div className="font-display text-sm font-bold">{t.name}</div>
              {t.subject && <div className="text-xs font-semibold text-[var(--text-muted)]">Subject: {t.subject}</div>}
              <p className="text-xs text-[var(--text-muted)] whitespace-pre-wrap bg-[var(--bg-primary)] p-3 rounded-xl border border-[var(--border-subtle)]">
                {previewOut?.id === t.id ? previewOut.body : t.body}
              </p>
              {previewOut?.id === t.id && previewOut.unresolved.length > 0 && (
                <div className="p-2.5 rounded-xl bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] text-[11px] font-semibold">
                  Unresolved placeholders: {previewOut.unresolved.join(', ')}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {scripts.map((s) => (
            <div key={s.id} className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
              <div className="flex items-center gap-2">
                <PhoneIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                <span className="font-display text-sm font-bold">{s.name}</span>
              </div>
              <p className="text-xs text-[var(--text-muted)] whitespace-pre-wrap bg-[var(--bg-primary)] p-3 rounded-xl border border-[var(--border-subtle)]">
                {s.body}
              </p>
              {(s.objections || []).length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono font-semibold uppercase text-[var(--text-muted)]">Objection Handling</div>
                  {s.objections.map((obj, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs">
                      <div className="font-bold text-[var(--text-primary)]">&ldquo;{obj.objection}&rdquo;</div>
                      <div className="text-[var(--text-muted)] mt-0.5">{obj.rebuttal}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createTemplateMutation.mutate(form);
            }}
            className="w-full max-w-md p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
          >
            <h2 className="font-display text-lg font-bold">New Message Template</h2>
            <div>
              <label className="form-label">Channel</label>
              <select className="form-input min-h-[44px] text-xs" value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
                <option value="whatsapp">WhatsApp (wa.me)</option>
                <option value="email">Email (Copy / mailto:)</option>
              </select>
            </div>
            <div>
              <label className="form-label">Template Name *</label>
              <input required className="form-input min-h-[44px]" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            {form.channel === 'email' && (
              <div>
                <label className="form-label">Subject</label>
                <input className="form-input min-h-[44px]" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Proposal for {{deal.title}}" />
              </div>
            )}
            <div>
              <label className="form-label">Body * (supports {'{{contact.first_name}}'}, {'{{tenant.business_name}}'})</label>
              <textarea required rows={4} className="form-input text-xs" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNew(false)} className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]">Cancel</button>
              <button type="submit" disabled={createTemplateMutation.isPending} className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
