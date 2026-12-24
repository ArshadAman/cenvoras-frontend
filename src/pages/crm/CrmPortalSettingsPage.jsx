import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

const SECTION_KEYS = [
  'proposals',
  'contracts',
  'approvals',
  'invoices',
  'files',
  'tasks',
  'meetings',
];

export default function CrmPortalSettingsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const settingsQuery = useQuery({
    queryKey: ['crm', 'portal-settings'],
    queryFn: () => crmApi.getPortalSettings(),
  });

  useEffect(() => {
    if (settingsQuery.data && !form) {
      setForm({ ...settingsQuery.data, gateway_key_id: '', gateway_secret: '', webhook_secret: '' });
    }
  }, [settingsQuery.data, form]);

  if (settingsQuery.isLoading || !form) return <Loader />;

  const toggleSection = (key) => {
    setForm((prev) => ({
      ...prev,
      visible_sections: { ...(prev.visible_sections || {}), [key]: !prev.visible_sections?.[key] },
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.gateway_key_id) delete payload.gateway_key_id;
      if (!payload.gateway_secret) delete payload.gateway_secret;
      if (!payload.webhook_secret) delete payload.webhook_secret;
      await crmApi.updatePortalSettings(payload);
      toast.success('Client portal settings saved');
      queryClient.invalidateQueries({ queryKey: ['crm', 'portal-settings'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to save portal settings');
    } finally {
      setSaving(false);
    }
  };

  const portalUrl = `${window.location.origin}/p/${form.slug}`;

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Client Portal &amp; Payments</h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Share link:{' '}
          <a href={portalUrl} target="_blank" rel="noreferrer" className="font-mono text-[var(--accent-primary)] underline">
            {portalUrl}
          </a>
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-5"
      >
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-semibold">
            <span>Portal Slug</span>
            <input
              value={form.slug || ''}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              className="form-input text-xs min-h-[42px]"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Brand Name</span>
            <input
              value={form.brand_name || ''}
              onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
              className="form-input text-xs min-h-[42px]"
            />
          </label>
        </div>

        <label className="space-y-1 text-xs font-semibold block">
          <span>Welcome Message</span>
          <textarea
            rows={2}
            value={form.welcome_message || ''}
            onChange={(e) => setForm({ ...form, welcome_message: e.target.value })}
            className="form-input text-xs"
          />
        </label>

        <div className="space-y-2">
          <div className="text-xs font-bold uppercase font-mono text-[var(--text-muted)]">
            Visible Portal Sections
          </div>
          <div className="flex flex-wrap gap-2">
            {SECTION_KEYS.map((key) => {
              const active = Boolean(form.visible_sections?.[key]);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleSection(key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize border min-h-[36px] ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {key}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <label className="space-y-1 text-xs font-semibold">
            <span>Payment Provider</span>
            <select
              value={form.payment_provider || 'upi_qr'}
              onChange={(e) => setForm({ ...form, payment_provider: e.target.value })}
              className="form-input text-xs min-h-[42px]"
            >
              <option value="none">Disabled</option>
              <option value="upi_qr">Manual UPI QR</option>
              <option value="cashfree">Cashfree</option>
              <option value="razorpay">Razorpay</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>UPI VPA</span>
            <input
              value={form.upi_vpa || ''}
              onChange={(e) => setForm({ ...form, upi_vpa: e.target.value })}
              placeholder="business@upi"
              className="form-input text-xs min-h-[42px]"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Gateway Key ID (optional)</span>
            <input
              type="password"
              value={form.gateway_key_id || ''}
              onChange={(e) => setForm({ ...form, gateway_key_id: e.target.value })}
              placeholder={form.has_gateway_credentials ? 'Stored encrypted' : 'Enter key'}
              className="form-input text-xs min-h-[42px]"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold">
            <span>Gateway Secret (optional)</span>
            <input
              type="password"
              value={form.gateway_secret || ''}
              onChange={(e) => setForm({ ...form, gateway_secret: e.target.value })}
              placeholder={form.has_gateway_credentials ? 'Stored encrypted' : 'Enter secret'}
              className="form-input text-xs min-h-[42px]"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-6 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.enable_whatsapp_otp)}
              onChange={(e) => setForm({ ...form, enable_whatsapp_otp: e.target.checked })}
            />
            <span>Enable WhatsApp OTP</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.enable_tips)}
              onChange={(e) => setForm({ ...form, enable_tips: e.target.checked })}
            />
            <span>Enable Invoice Tips</span>
          </label>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary !text-xs px-6 min-h-[44px]">
            {saving ? 'Saving...' : 'Save Portal Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
