import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowTopRightOnSquareIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  FolderPlusIcon,
  PhotoIcon,
  PlusIcon,
  RocketLaunchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import { crmApi } from '../../../api/crm';
import MetaDevBanner, { UnderDevBadge } from '../../../components/crm/MetaDevBanner';
import MetaLeadTosAlert, { showMetaErrorToast } from '../../../components/crm/MetaLeadTosAlert';
import { getMetaCampaignUrl, isLeadAdsTosError, META_LEAD_ADS_TOS_URL } from '../../../utils/metaDeepLinks';

const OBJECTIVES = [
  { id: 'leads', label: 'Leads (Instant Form)', hint: 'Collect name, phone & email inside Facebook/Instagram', cta: 'GET_QUOTE' },
  { id: 'sales', label: 'Sales / Conversions', hint: 'Optimize for Pixel events & website purchases', cta: 'SHOP_NOW' },
  { id: 'traffic', label: 'Website Traffic', hint: 'Send high-intent clicks to your landing page', cta: 'LEARN_MORE' },
  { id: 'whatsapp', label: 'WhatsApp Messages', hint: 'Start direct WhatsApp chats with prospects', cta: 'WHATSAPP_MESSAGE' },
  { id: 'awareness', label: 'Brand Awareness', hint: 'Maximize local reach & impressions', cta: 'LEARN_MORE' },
];

const STEPS = [
  { id: 1, title: 'Goal & Budget', short: 'Goal' },
  { id: 2, title: 'Audience & Schedule', short: 'Audience' },
  { id: 3, title: 'Ad Creative & Preview', short: 'Creative' },
];

const BUDGET_PRESETS = ['300', '500', '1000', '2500'];

function makeDefaultAd(idx = 1) {
  return {
    id: `ad_${Date.now()}_${idx}`,
    name: `Ad ${idx}`,
    format: 'image',
    headline: '',
    message: '',
    cta_type: 'GET_QUOTE',
    link_url: 'https://cenvora.co.in',
    lead_form_id: '',
    image_hash: '',
    video_id: '',
    preview_url: '',
    carousel_cards: [
      { headline: 'Card 1', link: 'https://cenvora.co.in', image_hash: '', preview_url: '' },
      { headline: 'Card 2', link: 'https://cenvora.co.in', image_hash: '', preview_url: '' },
    ],
  };
}

function makeDefaultAdSet(idx = 1) {
  return {
    id: `aset_${Date.now()}_${idx}`,
    name: `Ad Set ${idx}`,
    daily_budget: '500',
    countries: 'IN',
    age_min: 18,
    age_max: 65,
    gender: 'all',
    placements_mode: 'automatic',
    platforms: ['facebook', 'instagram'],
    custom_audiences: [],
    excluded_custom_audiences: [],
    cost_cap: '',
    custom_event_type: 'LEAD',
    start_date: '',
    end_date: '',
    ads: [makeDefaultAd(1)],
  };
}

export default function MetaCampaignStudioPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const [step, setStep] = useState(1);
  const [showAdvancedStep1, setShowAdvancedStep1] = useState(false);
  const [showAdvancedStep2, setShowAdvancedStep2] = useState(false);
  const [activeAdSetIdx, setActiveAdSetIdx] = useState(0);
  const [activeAdIdx, setActiveAdIdx] = useState(0);
  const [previewSurface, setPreviewSurface] = useState('fb_feed');
  const [idemKey] = useState(() => `studio_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const [launched, setLaunched] = useState(null);
  const [liveError, setLiveError] = useState(null);

  const [campaign, setCampaign] = useState({
    connectionId: '',
    name: '',
    goal: 'leads',
    budget_mode: 'ABO',
    daily_budget: '500',
    special_ad_categories: [],
    adsets: [makeDefaultAdSet(1)],
  });

  const [inlineFormOpen, setInlineFormOpen] = useState(false);
  const [inlineFormName, setInlineFormName] = useState('');
  const [inlineCustomQuestion, setInlineCustomQuestion] = useState('');

  const connectionsQuery = useQuery({
    queryKey: ['crm', 'meta', 'connections'],
    queryFn: crmApi.listMetaConnections,
  });
  const adConnections = (connectionsQuery.data?.results || connectionsQuery.data || []).filter(
    (c) => c.status === 'active' && c.ad_account_id
  );
  const activeConn = adConnections.find((c) => c.id === campaign.connectionId) || adConnections[0];

  const formsQuery = useQuery({
    queryKey: ['crm', 'meta', 'forms', activeConn?.id],
    queryFn: () => crmApi.getMetaConnectionForms(activeConn.id),
    enabled: !!activeConn?.id,
  });
  const mediaQuery = useQuery({
    queryKey: ['crm', 'meta', 'media', activeConn?.id],
    queryFn: () => crmApi.listMetaMedia(activeConn.id),
    enabled: !!activeConn?.id,
  });
  const audiencesQuery = useQuery({
    queryKey: ['crm', 'meta', 'audiences'],
    queryFn: crmApi.listMetaAudiences,
  });

  useEffect(() => {
    const audienceIdParam = searchParams.get('audience_id');
    const audienceStageParam = (searchParams.get('audience_stage') || '').trim().toLowerCase();
    if (!audienceIdParam && !audienceStageParam) return;
    const list = audiencesQuery.data?.results || audiencesQuery.data || [];
    if (!list.length) return;
    const matched = list.find(
      (a) =>
        (audienceIdParam && a.meta_audience_id === audienceIdParam) ||
        (audienceStageParam &&
          ((a.crm_stage || '').toLowerCase() === audienceStageParam ||
            (a.name || '').toLowerCase().includes(audienceStageParam)))
    );
    if (!matched?.meta_audience_id) return;
    setCampaign((prev) => {
      const existing = prev.adsets[0]?.custom_audiences || [];
      if (existing.includes(matched.meta_audience_id)) return prev;
      return {
        ...prev,
        adsets: prev.adsets.map((a, idx) =>
          idx === 0 ? { ...a, custom_audiences: [...existing, matched.meta_audience_id] } : a
        ),
      };
    });
  }, [audiencesQuery.data, searchParams]);

  const currentAdSet = campaign.adsets[activeAdSetIdx] || campaign.adsets[0];
  const currentAd = currentAdSet?.ads[activeAdIdx] || currentAdSet?.ads[0];

  const updateAdSet = (idx, patch) => {
    setCampaign((prev) => ({
      ...prev,
      adsets: prev.adsets.map((a, i) => (i === idx ? { ...a, ...patch } : a)),
    }));
  };

  const updateAd = (adsetIdx, adIdx, patch) => {
    setCampaign((prev) => ({
      ...prev,
      adsets: prev.adsets.map((a, i) =>
        i === adsetIdx ? { ...a, ads: a.ads.map((ad, j) => (j === adIdx ? { ...ad, ...patch } : ad)) } : a
      ),
    }));
  };

  const uploadMediaMutation = useMutation({
    mutationFn: ({ file }) => crmApi.uploadMetaMedia(activeConn.id, file),
    onSuccess: (asset) => {
      toast.success(`Uploaded ${asset.filename} to Media Library!`);
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'media', activeConn?.id] });
      updateAd(activeAdSetIdx, activeAdIdx, {
        image_hash: asset.meta_image_hash || '',
        video_id: asset.meta_video_id || '',
        format: asset.media_type === 'video' ? 'video' : 'image',
      });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Media upload failed.'),
  });

  const createFormMutation = useMutation({
    mutationFn: () => {
      const questions = [
        { type: 'FULL_NAME', key: 'full_name' },
        { type: 'PHONE', key: 'phone_number' },
        { type: 'EMAIL', key: 'email' },
      ];
      if (inlineCustomQuestion.trim()) {
        questions.push({ type: 'CUSTOM', key: 'custom_q1', label: inlineCustomQuestion.trim() });
      }
      return crmApi.createMetaLeadForm(activeConn.id, { name: inlineFormName.trim(), questions });
    },
    onSuccess: (res) => {
      toast.success('Instant Lead Form created!');
      if (res?.form_id) {
        updateAd(activeAdSetIdx, activeAdIdx, { lead_form_id: res.form_id });
      }
      setInlineFormName('');
      setInlineCustomQuestion('');
      setInlineFormOpen(false);
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'forms', activeConn?.id] });
    },
    onError: (err) => {
      showMetaErrorToast(err, 'Could not create Lead Form.', setLiveError);
    },
  });

  const launchMutation = useMutation({
    mutationFn: () => {
      const payload = {
        idempotency_key: idemKey,
        name: campaign.name.trim(),
        goal: campaign.goal,
        budget_mode: campaign.budget_mode,
        daily_budget: campaign.daily_budget,
        special_ad_categories: campaign.special_ad_categories,
        adsets: campaign.adsets.map((a) => ({
          name: a.name,
          daily_budget: campaign.budget_mode === 'ABO' ? a.daily_budget : campaign.daily_budget,
          geo_locations: {
            countries: a.countries.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
          },
          age_min: a.age_min,
          age_max: a.age_max,
          genders: a.gender === 'men' ? [1] : a.gender === 'women' ? [2] : undefined,
          placements_mode: a.placements_mode,
          publisher_platforms: a.placements_mode === 'manual' ? a.platforms : undefined,
          custom_audiences: a.custom_audiences,
          excluded_custom_audiences: a.excluded_custom_audiences,
          cost_cap: a.cost_cap || undefined,
          custom_event_type: a.custom_event_type,
          start_date: a.start_date || undefined,
          end_date: a.end_date || undefined,
          ads: a.ads.map((ad) => ({
            name: ad.name,
            headline: ad.headline || campaign.name,
            message: ad.message,
            cta_type: ad.cta_type,
            link_url: ad.link_url,
            lead_form_id: ad.lead_form_id,
            image_hash: ad.format === 'image' ? ad.image_hash : '',
            video_id: ad.format === 'video' ? ad.video_id : '',
            carousel_cards: ad.format === 'carousel' ? ad.carousel_cards : undefined,
          })),
        })),
      };
      return crmApi.launchMetaStudio(activeConn.id, payload);
    },
    onSuccess: (data) => {
      setLiveError(null);
      setLaunched(data);
      toast.success('Campaign created safely on Meta (PAUSED)!');
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
    onError: (err) => {
      showMetaErrorToast(err, 'Launch failed. Review the error details.', setLiveError);
    },
  });

  const activateMutation = useMutation({
    mutationFn: () => crmApi.updateMetaCampaign(launched.meta_campaign_id, { status: 'ACTIVE' }),
    onSuccess: () => {
      setLiveError(null);
      toast.success('Campaign is now LIVE on Meta!');
      navigate('/crm/ads/meta/campaigns');
    },
    onError: (err) => {
      showMetaErrorToast(err, 'Could not activate campaign on Meta.', setLiveError);
    },
  });

  const combinedBudget = useMemo(() => {
    if (campaign.budget_mode === 'CBO') return Number(campaign.daily_budget || 0);
    return campaign.adsets.reduce((s, a) => s + Number(a.daily_budget || 0), 0);
  }, [campaign]);

  const forms = formsQuery.data?.forms || [];
  const mediaAssets = mediaQuery.data?.assets || [];
  const audiences = audiencesQuery.data?.audiences || audiencesQuery.data?.results || [];
  const maxCap = Number(activeConn?.max_daily_budget || 10000);
  const budgetOverCap = combinedBudget > maxCap || combinedBudget <= 0;

  const step3Issues = useMemo(() => {
    const issues = [];
    for (const aset of campaign.adsets) {
      for (const ad of aset.ads) {
        if (campaign.goal === 'leads' && !String(ad.lead_form_id || '').trim()) {
          issues.push(`${ad.name}: Select or create an Instant Lead Form`);
        }
        const hasMedia =
          Boolean(ad.image_hash) ||
          Boolean(ad.video_id) ||
          (ad.format === 'carousel' && ad.carousel_cards.every((c) => Boolean(c.image_hash)));
        if (!hasMedia) {
          issues.push(`${ad.name}: Upload or choose an image/video`);
        }
      }
    }
    return issues;
  }, [campaign.adsets, campaign.goal]);

  if (!connectionsQuery.isLoading && adConnections.length === 0) {
    return (
      <div className="space-y-5 max-w-2xl mx-auto py-8">
        <MetaDevBanner />
        <div className="p-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center space-y-4">
          <RocketLaunchIcon className="w-10 h-10 mx-auto text-[#1877F2]" />
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Connect a Meta Ad Account First</h1>
          <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
            Your Facebook Page is connected, or no Ad Account is linked yet. Link an Ad Account in CRM Settings to launch campaigns directly into Meta Ads Manager.
          </p>
          <Link
            to="/crm/settings?tab=integrations"
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#1877F2] text-white text-xs font-semibold"
          >
            Go to Ad Integrations
          </Link>
        </div>
      </div>
    );
  }

  if (launched) {
    return (
      <div className="max-w-xl mx-auto py-10 space-y-5">
        {liveError && (
          <MetaLeadTosAlert
            message={liveError.detail}
            billingUrl={liveError.billing_url}
            onDismiss={() => setLiveError(null)}
          />
        )}
        <div className="p-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center space-y-4">
          <CheckCircleIcon className="w-12 h-12 text-[var(--status-success)] mx-auto" />
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-[var(--text-primary)]">Campaign Saved Safely (PAUSED)</h1>
            <p className="text-xs text-[var(--text-muted)]">
              <strong className="text-[var(--text-primary)]">{launched.name}</strong> is live inside Meta Ads Manager as{' '}
              <span className="font-mono font-semibold">PAUSED</span> at{' '}
              <span className="font-mono font-bold tabular-nums">₹{Number(launched.daily_budget || 0).toLocaleString('en-IN')}/day</span>.
              Zero rupees are spent until you turn it live.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => activateMutation.mutate()}
              disabled={activateMutation.isPending}
              className="min-h-[44px] px-5 rounded-xl bg-[var(--status-success)] text-white text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <RocketLaunchIcon className="w-4 h-4" />
              <span>{activateMutation.isPending ? 'Turning Live...' : `Turn Ad Live (₹${Number(launched.daily_budget || 0).toLocaleString('en-IN')}/day)`}</span>
            </button>
            {launched.meta_campaign_id && (
              <a
                href={getMetaCampaignUrl(activeConn?.ad_account_id, launched.meta_campaign_id)}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] px-4 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 text-[var(--text-primary)]"
              >
                <span>Open in Meta Ads Manager</span>
                <ArrowTopRightOnSquareIcon className="w-4 h-4" />
              </a>
            )}
            <Link
              to="/crm/ads/meta/campaigns"
              className="min-h-[44px] px-4 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold inline-flex items-center justify-center text-[var(--text-secondary)]"
            >
              Keep Paused & Close
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-10">
      <MetaDevBanner />
      {liveError && (
        <MetaLeadTosAlert
          message={liveError.detail}
          billingUrl={liveError.billing_url}
          onDismiss={() => setLiveError(null)}
        />
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/crm/ads/meta/campaigns"
            aria-label="Back to Meta Campaigns"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center hover:border-[var(--border-default)]"
          >
            <ArrowLeftIcon className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">Create Meta Ad Campaign</h1>
              <UnderDevBadge />
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              3 simple steps · Created safely as PAUSED so you never spend by accident
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <ShieldCheckIcon className="w-4 h-4 text-[var(--status-success)] shrink-0" />
          <span className="font-mono tabular-nums">
            Daily total: <strong className={budgetOverCap ? 'text-[var(--status-danger)]' : 'text-[var(--text-primary)]'}>₹{combinedBudget.toLocaleString('en-IN')}</strong> / ₹{maxCap.toLocaleString('en-IN')} cap
          </span>
        </div>
      </div>

      {/* 3-Step Progress Stepper */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5">
        {STEPS.map((s) => {
          const active = step === s.id;
          const completed = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1877F2] text-white'
                  : completed
                  ? 'bg-[var(--bg-primary)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full text-[11px] font-mono font-bold flex items-center justify-center shrink-0 ${
                  active
                    ? 'bg-white/20 text-white'
                    : completed
                    ? 'bg-[var(--status-success)]/15 text-[var(--status-success)]'
                    : 'bg-[var(--bg-primary)] text-[var(--text-muted)]'
                }`}
              >
                {completed ? '✓' : s.id}
              </span>
              <span className="hidden sm:inline">{s.title}</span>
              <span className="sm:hidden">{s.short}</span>
            </button>
          );
        })}
      </div>

      {/* STEP 1: GOAL & BUDGET */}
      {step === 1 && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="form-label">Campaign Name *</label>
              <input
                className="form-input min-h-[44px] text-sm"
                placeholder="e.g. Q4 Festive Lead Drive"
                value={campaign.name}
                onChange={(e) => setCampaign((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="form-label">Daily Budget (INR) *</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={maxCap}
                  className="form-input min-h-[44px] w-36 text-sm font-mono tabular-nums"
                  value={campaign.budget_mode === 'CBO' ? campaign.daily_budget : currentAdSet.daily_budget}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (campaign.budget_mode === 'CBO') {
                      setCampaign((p) => ({ ...p, daily_budget: val }));
                    } else {
                      updateAdSet(activeAdSetIdx, { daily_budget: val });
                    }
                  }}
                />
                {BUDGET_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      if (campaign.budget_mode === 'CBO') {
                        setCampaign((p) => ({ ...p, daily_budget: preset }));
                      } else {
                        updateAdSet(activeAdSetIdx, { daily_budget: preset });
                      }
                    }}
                    className="min-h-[44px] px-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs font-mono font-semibold hover:border-[#1877F2]/60 cursor-pointer"
                  >
                    ₹{Number(preset).toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="form-label">What outcome do you want from Meta?</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {OBJECTIVES.map((obj) => {
                const selected = campaign.goal === obj.id;
                return (
                  <button
                    key={obj.id}
                    type="button"
                    onClick={() => {
                      setCampaign((p) => ({ ...p, goal: obj.id }));
                      updateAd(activeAdSetIdx, activeAdIdx, { cta_type: obj.cta });
                    }}
                    className={`p-4 rounded-xl border text-left transition-colors cursor-pointer min-h-[76px] ${
                      selected
                        ? 'border-[#1877F2] bg-[#1877F2]/5'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--border-default)]'
                    }`}
                  >
                    <div className="text-xs font-bold text-[var(--text-primary)]">{obj.label}</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">{obj.hint}</div>
                  </button>
                );
              })}
            </div>
            {campaign.goal === 'leads' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
                <span>
                  Running Lead Ads for the first time on <strong className="text-[var(--text-primary)]">{activeConn?.page_name || 'your Page'}</strong>? Meta requires a one-time Terms acceptance.
                </span>
                <a
                  href={META_LEAD_ADS_TOS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#1877F2] font-semibold inline-flex items-center gap-1 hover:underline"
                >
                  <span>Verify Lead Ads Terms</span>
                  <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
          </div>

          {/* Collapsible Advanced Controls */}
          <div className="border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={() => setShowAdvancedStep1((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronDownIcon className={`w-4 h-4 transition-transform ${showAdvancedStep1 ? 'rotate-180' : ''}`} />
              <span>Advanced Controls (Ad Account, CBO/ABO, Special Ad Categories)</span>
            </button>
            {showAdvancedStep1 && (
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="form-label">Ad Account</label>
                  <select
                    className="form-input min-h-[44px] text-xs"
                    value={activeConn?.id || ''}
                    onChange={(e) => setCampaign((p) => ({ ...p, connectionId: e.target.value }))}
                  >
                    {adConnections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.ad_account_name || c.ad_account_id} ({c.page_name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">Budget Optimization</label>
                  <select
                    className="form-input min-h-[44px] text-xs"
                    value={campaign.budget_mode}
                    onChange={(e) => setCampaign((p) => ({ ...p, budget_mode: e.target.value }))}
                  >
                    <option value="ABO">ABO — Per Ad Set Budget</option>
                    <option value="CBO">CBO — Campaign Budget Optimization</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Special Ad Category</label>
                  <select
                    className="form-input min-h-[44px] text-xs"
                    value={campaign.special_ad_categories[0] || ''}
                    onChange={(e) =>
                      setCampaign((p) => ({
                        ...p,
                        special_ad_categories: e.target.value ? [e.target.value] : [],
                      }))
                    }
                  >
                    <option value="">None (Standard Business)</option>
                    <option value="HOUSING">Housing / Real Estate</option>
                    <option value="EMPLOYMENT">Employment / Jobs</option>
                    <option value="CREDIT">Credit / Finance</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 2: AUDIENCE & SCHEDULE */}
      {step === 2 && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-6">
          {campaign.adsets.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {campaign.adsets.map((as, idx) => (
                <button
                  key={as.id}
                  type="button"
                  onClick={() => {
                    setActiveAdSetIdx(idx);
                    setActiveAdIdx(0);
                  }}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                    activeAdSetIdx === idx
                      ? 'border-[#1877F2] bg-[#1877F2]/10 text-[#1877F2]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-muted)]'
                  }`}
                >
                  {as.name}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="form-label">Countries (ISO)</label>
              <input
                className="form-input min-h-[44px] text-xs font-mono uppercase"
                value={currentAdSet.countries}
                onChange={(e) => updateAdSet(activeAdSetIdx, { countries: e.target.value })}
                placeholder="IN, AE, US"
              />
            </div>
            <div>
              <label className="form-label">Gender</label>
              <select
                className="form-input min-h-[44px] text-xs"
                value={currentAdSet.gender}
                onChange={(e) => updateAdSet(activeAdSetIdx, { gender: e.target.value })}
              >
                <option value="all">All Genders</option>
                <option value="men">Men Only</option>
                <option value="women">Women Only</option>
              </select>
            </div>
            <div>
              <label className="form-label">Min Age</label>
              <input
                type="number"
                min={18}
                max={65}
                className="form-input min-h-[44px] text-xs font-mono"
                value={currentAdSet.age_min}
                onChange={(e) => updateAdSet(activeAdSetIdx, { age_min: Number(e.target.value || 18) })}
              />
            </div>
            <div>
              <label className="form-label">Max Age</label>
              <input
                type="number"
                min={18}
                max={65}
                className="form-input min-h-[44px] text-xs font-mono"
                value={currentAdSet.age_max}
                onChange={(e) => updateAdSet(activeAdSetIdx, { age_max: Number(e.target.value || 65) })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="form-label">Retargeting / Lookalike Audiences (Optional)</label>
            {audiences.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                No custom audiences synced yet — Meta will target broad users in your selected countries & age range.{' '}
                <Link to="/crm/ads/meta/audiences" className="text-[#1877F2] font-semibold hover:underline">
                  Create CRM Audience →
                </Link>
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {audiences.map((aud) => {
                  const selected = currentAdSet.custom_audiences.includes(aud.meta_audience_id);
                  return (
                    <button
                      key={aud.id}
                      type="button"
                      onClick={() => {
                        const next = selected
                          ? currentAdSet.custom_audiences.filter((id) => id !== aud.meta_audience_id)
                          : [...currentAdSet.custom_audiences, aud.meta_audience_id];
                        updateAdSet(activeAdSetIdx, { custom_audiences: next });
                      }}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#1877F2] text-white border-[#1877F2]'
                          : 'bg-[var(--bg-primary)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-default)]'
                      }`}
                    >
                      {aud.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Collapsible Advanced Controls */}
          <div className="border-t border-[var(--border-subtle)] pt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowAdvancedStep2((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <ChevronDownIcon className={`w-4 h-4 transition-transform ${showAdvancedStep2 ? 'rotate-180' : ''}`} />
                <span>Advanced Controls (Placements, Schedule, Cost Cap, Multi-Ad-Set)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextIdx = campaign.adsets.length;
                  setCampaign((p) => ({ ...p, adsets: [...p.adsets, makeDefaultAdSet(nextIdx + 1)] }));
                  setActiveAdSetIdx(nextIdx);
                  setShowAdvancedStep2(true);
                }}
                className="min-h-[36px] px-3 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:border-[var(--border-default)]"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Add A/B Audience Set</span>
              </button>
            </div>

            {showAdvancedStep2 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="form-label">Placements</label>
                  <select
                    className="form-input min-h-[44px] text-xs"
                    value={currentAdSet.placements_mode}
                    onChange={(e) => updateAdSet(activeAdSetIdx, { placements_mode: e.target.value })}
                  >
                    <option value="automatic">Advantage+ (Automatic)</option>
                    <option value="manual">Manual (Facebook + Instagram)</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Cost Cap (₹ Optional)</label>
                  <input
                    type="number"
                    className="form-input min-h-[44px] text-xs font-mono"
                    placeholder="Auto lowest cost"
                    value={currentAdSet.cost_cap}
                    onChange={(e) => updateAdSet(activeAdSetIdx, { cost_cap: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label">Start Date</label>
                  <input
                    type="date"
                    className="form-input min-h-[44px] text-xs"
                    value={currentAdSet.start_date}
                    onChange={(e) => updateAdSet(activeAdSetIdx, { start_date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="form-label">End Date</label>
                  <input
                    type="date"
                    className="form-input min-h-[44px] text-xs"
                    value={currentAdSet.end_date}
                    onChange={(e) => updateAdSet(activeAdSetIdx, { end_date: e.target.value })}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 3: AD CREATIVE + LIVE PREVIEW */}
      {step === 3 && currentAd && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Creative Form */}
          <div className="lg:col-span-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-0.5">
                {['image', 'video', 'carousel'].map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => updateAd(activeAdSetIdx, activeAdIdx, { format: fmt })}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
                      currentAd.format === fmt
                        ? 'bg-[#1877F2] text-white'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {currentAdSet.ads.map((ad, idx) => (
                  <button
                    key={ad.id}
                    type="button"
                    onClick={() => setActiveAdIdx(idx)}
                    className={`min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      activeAdIdx === idx
                        ? 'border-[#1877F2] text-[#1877F2] bg-[#1877F2]/5'
                        : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {ad.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = currentAdSet.ads.length;
                    updateAdSet(activeAdSetIdx, { ads: [...currentAdSet.ads, makeDefaultAd(nextIdx + 1)] });
                    setActiveAdIdx(nextIdx);
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  <span>A/B Ad</span>
                </button>
              </div>
            </div>

            <div>
              <label className="form-label">Primary Ad Copy</label>
              <textarea
                rows={3}
                className="form-input text-xs"
                placeholder="Write a clear hook that stops the scroll..."
                value={currentAd.message}
                onChange={(e) => updateAd(activeAdSetIdx, activeAdIdx, { message: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="form-label">Headline</label>
                <input
                  className="form-input min-h-[44px] text-xs"
                  placeholder={campaign.name || 'Book Your Free Consultation'}
                  value={currentAd.headline}
                  onChange={(e) => updateAd(activeAdSetIdx, activeAdIdx, { headline: e.target.value })}
                />
              </div>
              <div>
                <label className="form-label">Call To Action</label>
                <select
                  className="form-input min-h-[44px] text-xs"
                  value={currentAd.cta_type}
                  onChange={(e) => updateAd(activeAdSetIdx, activeAdIdx, { cta_type: e.target.value })}
                >
                  <option value="GET_QUOTE">Get Quote</option>
                  <option value="SIGN_UP">Sign Up</option>
                  <option value="LEARN_MORE">Learn More</option>
                  <option value="SHOP_NOW">Shop Now</option>
                  <option value="WHATSAPP_MESSAGE">Send WhatsApp Message</option>
                </select>
              </div>
            </div>

            {campaign.goal === 'leads' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="form-label">Instant Lead Form</label>
                  <button
                    type="button"
                    onClick={() => setInlineFormOpen((v) => !v)}
                    className="text-xs font-semibold text-[#1877F2] inline-flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <FolderPlusIcon className="w-3.5 h-3.5" />
                    <span>{inlineFormOpen ? 'Cancel' : '+ Create Instant Form'}</span>
                  </button>
                </div>
                <select
                  className="form-input min-h-[44px] text-xs"
                  value={currentAd.lead_form_id}
                  onChange={(e) => updateAd(activeAdSetIdx, activeAdIdx, { lead_form_id: e.target.value })}
                >
                  <option value="">Select Instant Lead Form...</option>
                  {forms.map((f) => {
                    const formId = f.meta_form_id || f.id;
                    const formName = f.meta_form_name || f.name || formId;
                    const formStatus = f.meta_form_status || f.status || 'ACTIVE';
                    return (
                      <option key={f.id || formId} value={formId}>
                        {formName} ({formStatus})
                      </option>
                    );
                  })}
                </select>
                {inlineFormOpen && (
                  <div className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] space-y-2.5">
                    <input
                      className="form-input min-h-[40px] text-xs"
                      placeholder="Form name (e.g. Demo Request Form)"
                      value={inlineFormName}
                      onChange={(e) => setInlineFormName(e.target.value)}
                    />
                    <input
                      className="form-input min-h-[40px] text-xs"
                      placeholder="Optional custom question (e.g. Monthly Budget?)"
                      value={inlineCustomQuestion}
                      onChange={(e) => setInlineCustomQuestion(e.target.value)}
                    />
                    <button
                      type="button"
                      disabled={!inlineFormName.trim() || createFormMutation.isPending}
                      onClick={() => createFormMutation.mutate()}
                      className="min-h-[40px] px-4 rounded-xl bg-[#1877F2] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {createFormMutation.isPending ? 'Creating...' : 'Save Instant Form on Meta'}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <label className="form-label">Destination URL</label>
                <input
                  type="url"
                  className="form-input min-h-[44px] text-xs"
                  value={currentAd.link_url}
                  onChange={(e) => updateAd(activeAdSetIdx, activeAdIdx, { link_url: e.target.value })}
                />
              </div>
            )}

            {/* Media Picker / Upload */}
            {currentAd.format !== 'carousel' ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="form-label">Creative Media</label>
                  <label className="text-xs font-semibold text-[#1877F2] cursor-pointer hover:underline inline-flex items-center gap-1">
                    <PhotoIcon className="w-3.5 h-3.5" />
                    <span>{uploadMediaMutation.isPending ? 'Uploading...' : 'Upload Image/Video'}</span>
                    <input
                      type="file"
                      accept="image/*,video/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) uploadMediaMutation.mutate({ file });
                      }}
                    />
                  </label>
                </div>
                <select
                  className="form-input min-h-[44px] text-xs"
                  value={currentAd.format === 'video' ? currentAd.video_id : currentAd.image_hash}
                  onChange={(e) => {
                    const val = e.target.value;
                    const found = mediaAssets.find((m) => m.meta_image_hash === val || m.meta_video_id === val);
                    updateAd(activeAdSetIdx, activeAdIdx, {
                      image_hash: currentAd.format === 'image' ? val : '',
                      video_id: currentAd.format === 'video' ? val : '',
                      preview_url: found?.thumbnail_url || '',
                    });
                  }}
                >
                  <option value="">Choose from Media Library (or upload above)...</option>
                  {mediaAssets
                    .filter((m) => (currentAd.format === 'video' ? m.media_type === 'video' : m.media_type === 'image'))
                    .map((m) => (
                      <option key={m.id} value={m.meta_image_hash || m.meta_video_id}>
                        {m.filename}
                      </option>
                    ))}
                </select>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="form-label">Carousel Cards ({currentAd.carousel_cards.length})</label>
                  <button
                    type="button"
                    onClick={() =>
                      updateAd(activeAdSetIdx, activeAdIdx, {
                        carousel_cards: [
                          ...currentAd.carousel_cards,
                          { headline: `Card ${currentAd.carousel_cards.length + 1}`, link: 'https://cenvora.co.in', image_hash: '' },
                        ],
                      })
                    }
                    className="text-xs font-semibold text-[#1877F2] cursor-pointer"
                  >
                    + Add Card
                  </button>
                </div>
                {currentAd.carousel_cards.map((card, cIdx) => (
                  <div key={cIdx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      className="form-input min-h-[40px] text-xs sm:col-span-6"
                      placeholder="Card headline"
                      value={card.headline}
                      onChange={(e) => {
                        const next = currentAd.carousel_cards.map((c, j) => (j === cIdx ? { ...c, headline: e.target.value } : c));
                        updateAd(activeAdSetIdx, activeAdIdx, { carousel_cards: next });
                      }}
                    />
                    <select
                      className="form-input min-h-[40px] text-xs sm:col-span-5"
                      value={card.image_hash}
                      onChange={(e) => {
                        const next = currentAd.carousel_cards.map((c, j) => (j === cIdx ? { ...c, image_hash: e.target.value } : c));
                        updateAd(activeAdSetIdx, activeAdIdx, { carousel_cards: next });
                      }}
                    >
                      <option value="">Image...</option>
                      {mediaAssets.filter((m) => m.media_type === 'image').map((m) => (
                        <option key={m.id} value={m.meta_image_hash}>{m.filename}</option>
                      ))}
                    </select>
                    {currentAd.carousel_cards.length > 2 && (
                      <button
                        type="button"
                        aria-label="Remove card"
                        onClick={() =>
                          updateAd(activeAdSetIdx, activeAdIdx, {
                            carousel_cards: currentAd.carousel_cards.filter((_, j) => j !== cIdx),
                          })
                        }
                        className="min-h-[40px] flex items-center justify-center text-[var(--status-danger)] sm:col-span-1 cursor-pointer"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Sticky Live Preview */}
          <div className="lg:col-span-5 lg:sticky lg:top-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                <SparklesIcon className="w-4 h-4 text-[#1877F2]" />
                <span>Live Ad Preview</span>
              </div>
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-0.5 text-[11px]">
                {[
                  { id: 'fb_feed', label: 'FB Feed' },
                  { id: 'ig_feed', label: 'IG Feed' },
                  { id: 'reels', label: 'Reels' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setPreviewSurface(s.id)}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      previewSurface === s.id
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={`mx-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] overflow-hidden ${previewSurface === 'reels' ? 'max-w-[260px]' : 'w-full'}`}>
              <div className="px-3.5 py-2.5 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#1877F2] text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {(activeConn?.page_name || 'C').slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {activeConn?.page_name || 'Your Facebook Page'}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">Sponsored · {previewSurface.replace('_', ' ').toUpperCase()}</div>
                </div>
              </div>
              <div className="px-3.5 pb-2.5 text-xs text-[var(--text-primary)] whitespace-pre-line">
                {currentAd.message || 'Your primary ad copy appears here...'}
              </div>
              <div className={`${previewSurface === 'reels' ? 'aspect-[9/14]' : 'aspect-video'} bg-[var(--bg-surface)] border-y border-[var(--border-subtle)] flex items-center justify-center text-xs text-[var(--text-muted)]`}>
                {currentAd.preview_url ? (
                  <img src={currentAd.preview_url} alt="Ad preview" className="w-full h-full object-cover" />
                ) : (
                  <span className="capitalize">{currentAd.format} creative preview</span>
                )}
              </div>
              <div className="p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] text-[var(--text-muted)] uppercase truncate">
                    {campaign.goal === 'leads' ? 'Instant Lead Form' : 'cenvora.co.in'}
                  </div>
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                    {currentAd.headline || campaign.name || 'Your Headline'}
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-lg bg-[#1877F2] text-white text-[11px] font-bold shrink-0">
                  {currentAd.cta_type.replace('_', ' ')}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Wizard Navigation Bar */}
      {step === 3 && step3Issues.length > 0 && (
        <div className="rounded-xl border border-[var(--status-warning)]/40 bg-[var(--status-warning-bg)] px-4 py-2.5 text-xs text-[var(--text-primary)]">
          <strong className="font-semibold">Required before saving to Meta:</strong> {step3Issues.join(' · ')}
        </div>
      )}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => (step > 1 ? setStep(step - 1) : navigate('/crm/ads/meta/campaigns'))}
          className="min-h-[44px] px-4 rounded-xl border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] inline-flex items-center gap-1.5 cursor-pointer hover:text-[var(--text-primary)]"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>{step > 1 ? 'Back' : 'Cancel'}</span>
        </button>

        {step < 3 ? (
          <button
            type="button"
            disabled={step === 1 && (!campaign.name.trim() || budgetOverCap)}
            onClick={() => setStep(step + 1)}
            className="min-h-[44px] px-5 rounded-xl bg-[#1877F2] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span>Continue to {STEPS[step].short}</span>
            <ArrowRightIcon className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={!campaign.name.trim() || budgetOverCap || step3Issues.length > 0 || launchMutation.isPending}
            onClick={() => launchMutation.mutate()}
            className="min-h-[44px] px-5 rounded-xl bg-[#1877F2] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RocketLaunchIcon className="w-4 h-4" />
            <span>{launchMutation.isPending ? 'Saving to Meta...' : 'Create Campaign Safely (PAUSED)'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
