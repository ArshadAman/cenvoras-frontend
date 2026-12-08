import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ClipboardDocumentIcon, GlobeAltIcon, PlusIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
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
  const [form, setForm] = useState({
    name: '',
    thank_you_message: 'Thank you! Our team will reach out shortly.',
    fields_config: DEFAULT_FIELDS,
  });

  const formsQuery = useQuery({
    queryKey: ['crm', 'webforms'],
    queryFn: crmApi.listWebForms,
  });

  const createMutation = useMutation({
    mutationFn: (payload) => crmApi.createWebForm(payload),
    onSuccess: () => {
      setShowNew(false);
      setForm({ ...form, name: '' });
      queryClient.invalidateQueries({ queryKey: ['crm', 'webforms'] });
    },
  });

  const forms = formsQuery.data?.results || formsQuery.data || [];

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
            Embeddable lead forms &amp; webhook URLs for Meta Ads, Google Ads, WordPress &amp; Zapier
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {forms.map((wf) => (
          <div key={wf.id} className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GlobeAltIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                <span className="font-display text-sm font-bold">{wf.name}</span>
              </div>
              <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">
                {wf.submissions_count || 0} leads
              </span>
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)] break-all bg-[var(--bg-primary)] p-2.5 rounded-xl border border-[var(--border-subtle)]">
              Public: /f/{wf.slug}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => copyText(`link-${wf.id}`, `${window.location.origin}/f/${wf.slug}`)}
                className="btn-secondary !text-xs !py-2 px-3 min-h-[40px] inline-flex items-center gap-1.5"
              >
                <ClipboardDocumentIcon className="w-4 h-4" />
                <span>{copiedId === `link-${wf.id}` ? 'Copied Link!' : 'Copy Form Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => copyText(`wh-${wf.id}`, `${window.location.origin}${wf.webhook_url}`)}
                className="btn-secondary !text-xs !py-2 px-3 min-h-[40px]"
              >
                {copiedId === `wh-${wf.id}` ? 'Copied Webhook!' : 'Copy Webhook URL'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate(form);
            }}
            className="w-full max-w-md p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
          >
            <h2 className="font-display text-lg font-bold">New Web-to-Lead Form</h2>
            <div>
              <label className="form-label">Form Name *</label>
              <input required className="form-input min-h-[44px]" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Website Site Visit Inquiry" />
            </div>
            <div>
              <label className="form-label">Thank You Message</label>
              <input className="form-input min-h-[44px]" value={form.thank_you_message} onChange={(e) => setForm({ ...form, thank_you_message: e.target.value })} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNew(false)} className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]">Cancel</button>
              <button type="submit" disabled={createMutation.isPending} className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]">Create Form</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
