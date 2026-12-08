import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ClipboardDocumentIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { DRAWER_RIGHT_VARIANTS, TAP_FEEDBACK } from '../../styles/crmMotionTokens';

export default function TemplateOutreachDrawer({ open, onClose, contextIds = {} }) {
  const [selectedId, setSelectedId] = useState('');
  const [preview, setPreview] = useState(null);
  const [logged, setLogged] = useState(false);

  const { data: templates = [] } = useQuery({
    queryKey: ['crm', 'templates'],
    queryFn: () => crmApi.listTemplates(),
    enabled: open,
  });

  if (!open) return null;

  const list = templates?.results || templates || [];
  const selectedTemplate = list.find((t) => t.id === selectedId);

  const handleSelect = async (id) => {
    setSelectedId(id);
    setLogged(false);
    if (!id) {
      setPreview(null);
      return;
    }
    const res = await crmApi.renderTemplatePreview(id, contextIds);
    setPreview(res);
  };

  const handleLog = async () => {
    if (!preview || !selectedTemplate) return;
    await crmApi.logOutreach({
      channel: selectedTemplate.channel,
      template_id: selectedTemplate.id,
      subject: preview.subject || '',
      body: preview.body,
      ...contextIds,
    });
    setLogged(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div onClick={onClose} className="fixed inset-0 bg-black/50" />
      <motion.div
        variants={DRAWER_RIGHT_VARIANTS}
        initial="initial"
        animate="animate"
        exit="exit"
        className="relative z-10 w-full md:w-[440px] h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] p-5 flex flex-col gap-4 overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Template Outreach</h2>
          <button type="button" onClick={onClose} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)]">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="form-label">Choose Template</label>
          <select className="form-input min-h-[44px] text-xs" value={selectedId} onChange={(e) => handleSelect(e.target.value)}>
            <option value="">Select a template...</option>
            {list.map((t) => (
              <option key={t.id} value={t.id}>[{t.channel.toUpperCase()}] {t.name}</option>
            ))}
          </select>
        </div>

        {preview && (
          <div className="space-y-3">
            {preview.subject && (
              <div className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs font-semibold">
                Subject: {preview.subject}
              </div>
            )}
            <div className="p-3.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs whitespace-pre-wrap">
              {preview.body}
            </div>
            <div className="flex flex-wrap gap-2">
              <motion.button
                type="button"
                {...TAP_FEEDBACK}
                onClick={() => navigator.clipboard?.writeText(preview.body)}
                className="btn-secondary !text-xs !py-2.5 px-3 min-h-[44px] inline-flex items-center gap-1.5"
              >
                <ClipboardDocumentIcon className="w-4 h-4" />
                <span>Copy Text</span>
              </motion.button>
              {preview.mailto_url && (
                <a href={preview.mailto_url} className="btn-secondary !text-xs !py-2.5 px-3 min-h-[44px] flex items-center">
                  Open Email App
                </a>
              )}
              {preview.whatsapp_url && (
                <a href={preview.whatsapp_url} target="_blank" rel="noreferrer" className="btn-secondary !text-xs !py-2.5 px-3 min-h-[44px] flex items-center">
                  Open WhatsApp
                </a>
              )}
            </div>
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={handleLog}
              disabled={logged}
              className="btn-primary !text-xs !py-3 w-full min-h-[44px]"
            >
              {logged ? 'Logged to 360° Timeline ✓' : 'Log Outreach to Timeline'}
            </motion.button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
