import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PhotoIcon,
  PlusIcon,
  RocketLaunchIcon,
} from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import CrmModal from './CrmModal';
import { crmApi } from '../../api/crm';
import { CRM_MOTION } from '../../styles/crmMotionTokens';

const GOALS = [
  {
    id: 'leads',
    title: 'Get Phone / Form Leads',
    desc: 'People tap your ad and submit their Name & Phone in 2 taps — best for CRM.',
    cta: 'GET_QUOTE',
  },
  {
    id: 'traffic',
    title: 'Send People to Website',
    desc: 'Drive clicks straight to your landing page or web form.',
    cta: 'LEARN_MORE',
  },
  {
    id: 'whatsapp',
    title: 'Get WhatsApp Messages',
    desc: 'Start direct WhatsApp conversations from Facebook & Instagram.',
    cta: 'WHATSAPP_MESSAGE',
  },
];

const STEPS = ['1. Goal', '2. Who & Budget', '3. Ad & Form', '4. Review'];

export default function CreateAdCampaignModal({ isOpen, onClose, connections = [] }) {
  const queryClient = useQueryClient();
  const adConnections = connections.filter((c) => c.status === 'active' && c.ad_account_id);
  const [step, setStep] = useState(0);
  const [launchedCampaign, setLaunchedCampaign] = useState(null);
  const [idemKey] = useState(() => `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  const [form, setForm] = useState({
    connectionId: adConnections[0]?.id || '',
    name: '',
    goal: 'leads',
    daily_budget: '500',
    countries: 'IN',
    age_min: 18,
    age_max: 65,
    custom_audience_id: '',
    start_date: '',
    end_date: '',
    headline: '',
    message: '',
    cta_type: 'GET_QUOTE',
    link_url: 'https://cenvora.co.in',
    lead_form_id: '',
    imageFile: null,
    imagePreviewUrl: '',
  });

  const [newFormOpen, setNewFormOpen] = useState(false);
  const [newFormName, setNewFormName] = useState('');

  const activeConn = useMemo(
    () => adConnections.find((c) => c.id === form.connectionId) || adConnections[0],
    [adConnections, form.connectionId]
  );

  const formsQuery = useQuery({
    queryKey: ['crm', 'meta', 'forms', activeConn?.id],
    queryFn: () => crmApi.getMetaConnectionForms(activeConn.id),
    enabled: isOpen && !!activeConn?.id,
  });

  const audiencesQuery = useQuery({
    queryKey: ['crm', 'meta', 'audiences'],
    queryFn: crmApi.listMetaAudiences,
    enabled: isOpen,
  });

  const createFormMutation = useMutation({
    mutationFn: () =>
      crmApi.createMetaLeadForm(activeConn.id, {
        name: newFormName.trim(),
      }),
    onSuccess: (data) => {
      toast.success('Instant Lead Form created on Facebook!');
      if (data?.form_id) {
        setForm((p) => ({ ...p, lead_form_id: data.form_id }));
      }
      setNewFormName('');
      setNewFormOpen(false);
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'forms', activeConn?.id] });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not create Lead Form.'),
  });

  const launchMutation = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('idempotency_key', idemKey);
      fd.append('name', form.name.trim());
      fd.append('goal', form.goal);
      fd.append('daily_budget', form.daily_budget);
      fd.append('countries', form.countries);
      fd.append('age_min', String(form.age_min));
      fd.append('age_max', String(form.age_max));
      if (form.custom_audience_id) fd.append('custom_audience_id', form.custom_audience_id);
      if (form.start_date) fd.append('start_date', form.start_date);
      if (form.end_date) fd.append('end_date', form.end_date);
      fd.append('headline', (form.headline || form.name).trim());
      fd.append('message', form.message.trim());
      fd.append('cta_type', form.cta_type);
      fd.append('link_url', form.link_url);
      if (form.lead_form_id) fd.append('lead_form_id', form.lead_form_id);
      if (form.imageFile) fd.append('image', form.imageFile);
      return crmApi.launchMetaCampaign(activeConn.id, fd);
    },
    onSuccess: (data) => {
      setLaunchedCampaign(data);
      toast.success('Campaign created (PAUSED safely)!');
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not create campaign.'),
  });

  const activateMutation = useMutation({
    mutationFn: () => crmApi.updateMetaCampaign(launchedCampaign.meta_campaign_id, { status: 'ACTIVE' }),
    onSuccess: () => {
      toast.success('Your ad is now LIVE on Meta!');
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
      onClose();
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not activate campaign.'),
  });

  const forms = formsQuery.data?.forms || [];
  const audiences = audiencesQuery.data?.results || audiencesQuery.data || [];

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setForm((p) => ({
      ...p,
      imageFile: file,
      imagePreviewUrl: URL.createObjectURL(file),
    }));
  };

  return (
    <MotionConfig reducedMotion="user">
      <CrmModal
        isOpen={isOpen}
        onClose={onClose}
        title="Create Meta Ad Campaign"
        subtitle="Simple 4-step setup — created PAUSED by default so you never spend by accident."
        maxWidth="max-w-5xl"
      >
        {launchedCampaign ? (
          <div className="py-6 text-center space-y-4 max-w-md mx-auto">
            <CheckCircleIcon className="w-12 h-12 text-emerald-500 mx-auto" />
            <h3 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
              Campaign Created Safely (PAUSED)
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              <strong>{launchedCampaign.name}</strong> is saved on Meta at{' '}
              <strong className="font-mono">₹{launchedCampaign.daily_budget}/day</strong>. Turn it live now or keep it paused.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-5 rounded-xl border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer w-full sm:w-auto"
              >
                Keep Paused &amp; Close
              </button>
              <button
                type="button"
                disabled={activateMutation.isPending}
                onClick={() => activateMutation.mutate()}
                className="min-h-[42px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
              >
                <RocketLaunchIcon className="w-4 h-4" />
                {activateMutation.isPending ? 'Activating...' : `Turn Ad Live (₹${launchedCampaign.daily_budget}/day)`}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Stepper Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {STEPS.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setStep(i)}
                  className={`shrink-0 min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    step === i
                      ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]'
                      : 'bg-[var(--bg-primary)] text-[var(--text-muted)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Responsive 7/5 Split: Form + Sticky Live Mobile Ad Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-4">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={step}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={CRM_MOTION.springResponsive}
                    className="space-y-4"
                  >
                    {step === 0 && (
                      <div className="space-y-4">
                        <label className="block space-y-1 text-xs">
                          <span className="font-semibold text-[var(--text-secondary)]">Campaign Name *</span>
                          <input
                            type="text"
                            value={form.name}
                            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                            placeholder="e.g. Diwali Offer — Mumbai Leads"
                            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                          />
                        </label>
                        <div className="space-y-2">
                          <span className="text-xs font-semibold text-[var(--text-secondary)] block">What is your goal?</span>
                          {GOALS.map((g) => (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => setForm((p) => ({ ...p, goal: g.id, cta_type: g.cta }))}
                              className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                                form.goal === g.id
                                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]'
                              }`}
                            >
                              <div className="text-xs font-bold text-[var(--text-primary)]">{g.title}</div>
                              <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{g.desc}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {step === 1 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                        <label className="space-y-1">
                          <span className="font-semibold text-[var(--text-secondary)]">Daily Budget (₹/day) *</span>
                          <input
                            type="number"
                            min="100"
                            value={form.daily_budget}
                            onChange={(e) => setForm((p) => ({ ...p, daily_budget: e.target.value }))}
                            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono tabular-nums"
                          />
                          <span className="text-[10px] text-[var(--text-muted)] block">
                            Safety cap: ₹{Number(activeConn?.max_daily_budget || 10000).toLocaleString('en-IN')}/day
                          </span>
                        </label>

                        <label className="space-y-1">
                          <span className="font-semibold text-[var(--text-secondary)]">Country Code</span>
                          <input
                            type="text"
                            value={form.countries}
                            onChange={(e) => setForm((p) => ({ ...p, countries: e.target.value.toUpperCase() }))}
                            placeholder="IN"
                            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="font-semibold text-[var(--text-secondary)]">Min Age</span>
                          <input
                            type="number"
                            min="18"
                            max="65"
                            value={form.age_min}
                            onChange={(e) => setForm((p) => ({ ...p, age_min: Number(e.target.value) }))}
                            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="font-semibold text-[var(--text-secondary)]">Max Age</span>
                          <input
                            type="number"
                            min="18"
                            max="65"
                            value={form.age_max}
                            onChange={(e) => setForm((p) => ({ ...p, age_max: Number(e.target.value) }))}
                            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)] font-mono"
                          />
                        </label>

                        <label className="space-y-1 sm:col-span-2">
                          <span className="font-semibold text-[var(--text-secondary)]">Use CRM Custom / Lookalike Audience (optional)</span>
                          <select
                            value={form.custom_audience_id}
                            onChange={(e) => setForm((p) => ({ ...p, custom_audience_id: e.target.value }))}
                            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                          >
                            <option value="">Broad audience (let Meta optimize)</option>
                            {audiences.map((a) => (
                              <option key={a.id} value={a.meta_audience_id}>{a.audience_name}</option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-1">
                          <span className="font-semibold text-[var(--text-secondary)]">Start Date (optional)</span>
                          <input
                            type="date"
                            value={form.start_date}
                            onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))}
                            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                          />
                        </label>

                        <label className="space-y-1">
                          <span className="font-semibold text-[var(--text-secondary)]">End Date (optional)</span>
                          <input
                            type="date"
                            value={form.end_date}
                            onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))}
                            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                          />
                        </label>
                      </div>
                    )}

                    {step === 2 && (
                      <div className="space-y-3.5 text-xs">
                        <label className="block space-y-1">
                          <span className="font-semibold text-[var(--text-secondary)]">Ad Image (JPG/PNG/WEBP, max 8MB)</span>
                          <label className="flex items-center justify-center gap-2 min-h-[56px] px-4 rounded-xl border border-dashed border-[var(--border-default)] bg-[var(--bg-primary)] cursor-pointer hover:border-[var(--accent-primary)]">
                            <PhotoIcon className="w-5 h-5 text-[var(--accent-primary)]" />
                            <span className="text-[var(--text-secondary)]">
                              {form.imageFile ? form.imageFile.name : 'Click to upload ad image'}
                            </span>
                            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleImageChange} />
                          </label>
                        </label>

                        <label className="block space-y-1">
                          <span className="font-semibold text-[var(--text-secondary)]">Headline</span>
                          <input
                            type="text"
                            value={form.headline}
                            onChange={(e) => setForm((p) => ({ ...p, headline: e.target.value }))}
                            placeholder="e.g. Free 15-Min GST & CRM Audit"
                            className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="font-semibold text-[var(--text-secondary)]">Primary Ad Text *</span>
                          <textarea
                            rows={3}
                            value={form.message}
                            onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                            placeholder="Write 1–2 crisp sentences explaining your offer..."
                            className="w-full p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                          />
                        </label>

                        {form.goal === 'leads' && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-[var(--text-secondary)]">Instant Lead Form</span>
                              <button
                                type="button"
                                onClick={() => setNewFormOpen((v) => !v)}
                                className="text-[11px] font-bold text-[var(--accent-primary)] inline-flex items-center gap-1 cursor-pointer"
                              >
                                <PlusIcon className="w-3.5 h-3.5" />
                                Create New Form
                              </button>
                            </div>
                            {newFormOpen && (
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={newFormName}
                                  onChange={(e) => setNewFormName(e.target.value)}
                                  placeholder="New Lead Form name..."
                                  className="flex-1 min-h-[38px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                                />
                                <button
                                  type="button"
                                  disabled={!newFormName.trim() || createFormMutation.isPending}
                                  onClick={() => createFormMutation.mutate()}
                                  className="min-h-[38px] px-3.5 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] font-bold cursor-pointer disabled:opacity-50"
                                >
                                  {createFormMutation.isPending ? 'Creating...' : 'Create'}
                                </button>
                              </div>
                            )}
                            <select
                              value={form.lead_form_id}
                              onChange={(e) => setForm((p) => ({ ...p, lead_form_id: e.target.value }))}
                              className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
                            >
                              <option value="">Select Instant Lead Form...</option>
                              {forms.map((f) => (
                                <option key={f.meta_form_id} value={f.meta_form_id}>{f.meta_form_name || f.meta_form_id}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    )}

                    {step === 3 && (
                      <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] space-y-2 text-xs">
                        <div className="font-bold text-[var(--text-primary)]">Ready to create safely as PAUSED</div>
                        <p className="text-[var(--text-muted)]">
                          • Page: <strong className="text-[var(--text-primary)]">{activeConn?.page_name}</strong><br />
                          • Budget: <strong className="text-[var(--text-primary)] font-mono">₹{form.daily_budget}/day</strong> (billed by Meta to your Ad Account)<br />
                          • Status on create: <strong className="text-[var(--text-primary)]">PAUSED</strong> (you choose when to turn it live)
                        </p>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Sticky Live Mobile Ad Preview (5 cols) */}
              <div className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4 space-y-3">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Live Ad Preview
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold flex items-center justify-center">
                    {(activeConn?.page_name || 'C').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-[var(--text-primary)]">{activeConn?.page_name || 'Your Page'}</div>
                    <div className="text-[10px] text-[var(--text-muted)]">Sponsored</div>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-primary)] whitespace-pre-wrap">
                  {form.message || 'Your ad message will appear right here...'}
                </p>
                <div className="aspect-video rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden flex items-center justify-center">
                  {form.imagePreviewUrl ? (
                    <img src={form.imagePreviewUrl} alt="Ad preview" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[11px] text-[var(--text-muted)]">Ad image preview</span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {form.headline || form.name || 'Your Headline'}
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-[10px] font-bold">
                    {form.cta_type.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer Controls */}
            <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                disabled={step === 0}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <ChevronLeftIcon className="w-4 h-4" />
                Back
              </button>

              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(3, s + 1))}
                  className="min-h-[40px] px-5 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  Next
                  <ChevronRightIcon className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!form.name.trim() || !form.message.trim() || launchMutation.isPending}
                  onClick={() => launchMutation.mutate()}
                  className="min-h-[40px] px-5 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RocketLaunchIcon className="w-4 h-4" />
                  {launchMutation.isPending ? 'Creating...' : 'Create Campaign (Paused)'}
                </button>
              )}
            </div>
          </div>
        )}
      </CrmModal>
    </MotionConfig>
  );
}
