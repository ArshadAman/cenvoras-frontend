import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftIcon,
  ArrowTopRightOnSquareIcon,
  CheckCircleIcon,
  FolderPlusIcon,
  PhotoIcon,
  PlusIcon,
  RocketLaunchIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import { crmApi } from '../../../api/crm';
import MetaDevBanner, { UnderDevBadge } from '../../../components/crm/MetaDevBanner';
import MetaLeadTosAlert, { showMetaErrorToast } from '../../../components/crm/MetaLeadTosAlert';
import { getMetaCampaignUrl } from '../../../utils/metaDeepLinks';

const OBJECTIVES = [
  { id: 'leads', label: 'Leads (Instant Form)', cta: 'GET_QUOTE' },
  { id: 'sales', label: 'Sales / Conversions (Pixel)', cta: 'SHOP_NOW' },
  { id: 'traffic', label: 'Website Traffic', cta: 'LEARN_MORE' },
  { id: 'whatsapp', label: 'WhatsApp Messages', cta: 'WHATSAPP_MESSAGE' },
  { id: 'awareness', label: 'Brand Awareness', cta: 'LEARN_MORE' },
];

function makeDefaultAd(idx = 1) {
  return {
    id: `ad_${Date.now()}_${idx}`,
    name: `Ad ${idx}`,
    format: 'image', // image | video | carousel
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
  const [proMode, setProMode] = useState(false);
  const [previewSurface, setPreviewSurface] = useState('fb_feed'); // fb_feed | ig_feed | reels
  const [selectedNode, setSelectedNode] = useState({ type: 'campaign' }); // campaign | adset | ad
  const [idemKey] = useState(() => `studio_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const [launched, setLaunched] = useState(null);
  const [leadTosError, setLeadTosError] = useState('');

  const [campaign, setCampaign] = useState({
    connectionId: '',
    name: '',
    goal: 'leads',
    budget_mode: 'ABO',
    daily_budget: '1000',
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
    setSelectedNode({ type: 'adset', adsetIdx: 0 });
  }, [audiencesQuery.data, searchParams]);

  const uploadMediaMutation = useMutation({
    mutationFn: ({ file }) => crmApi.uploadMetaMedia(activeConn.id, file),
    onSuccess: (asset) => {
      toast.success(`Uploaded ${asset.filename} to Media Library!`);
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'media', activeConn?.id] });
      if (selectedNode.type === 'ad') {
        updateSelectedAd(selectedNode.adsetIdx, selectedNode.adIdx, {
          image_hash: asset.meta_image_hash || '',
          video_id: asset.meta_video_id || '',
          format: asset.media_type === 'video' ? 'video' : 'image',
        });
      }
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
      if (res?.form_id && selectedNode.type === 'ad') {
        updateSelectedAd(selectedNode.adsetIdx, selectedNode.adIdx, { lead_form_id: res.form_id });
      }
      setInlineFormName('');
      setInlineCustomQuestion('');
      setInlineFormOpen(false);
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta', 'forms', activeConn?.id] });
    },
    onError: (err) => showMetaErrorToast(err, 'Could not create Lead Form.', setLeadTosError),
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
          daily_budget: a.daily_budget,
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
      setLaunched(data);
      toast.success('Campaign created safely (PAUSED)!');
      queryClient.invalidateQueries({ queryKey: ['crm', 'meta'] });
    },
    onError: (err) => showMetaErrorToast(err, 'Launch failed.', setLeadTosError),
  });

  const activateMutation = useMutation({
    mutationFn: () => crmApi.updateMetaCampaign(launched.meta_campaign_id, { status: 'ACTIVE' }),
    onSuccess: () => {
      toast.success('Campaign is now LIVE!');
      navigate('/crm/ads/meta/campaigns');
    },
    onError: (err) => showMetaErrorToast(err, 'Could not activate campaign.', setLeadTosError),
  });

  const updateAdSet = (idx, patch) => {
    setCampaign((prev) => ({
      ...prev,
      adsets: prev.adsets.map((a, i) => (i === idx ? { ...a, ...patch } : a)),
    }));
  };

  const updateSelectedAd = (asetIdx, adIdx, patch) => {
    setCampaign((prev) => ({
      ...prev,
      adsets: prev.adsets.map((a, i) =>
        i !== asetIdx
          ? a
          : { ...a, ads: a.ads.map((ad, j) => (j === adIdx ? { ...ad, ...patch } : ad)) }
      ),
    }));
  };

  const activeAdSet = campaign.adsets[selectedNode.adsetIdx ?? 0] || campaign.adsets[0];
  const activeAd = activeAdSet?.ads[selectedNode.adIdx ?? 0] || activeAdSet?.ads[0];
  const forms = formsQuery.data?.forms || [];
  const mediaAssets = mediaQuery.data?.assets || [];
  const audiences = audiencesQuery.data?.results || audiencesQuery.data || [];

  if (launched) {
    return (
      <div className="max-w-lg mx-auto py-12 text-center space-y-4">
        <CheckCircleIcon className="w-12 h-12 text-emerald-500 mx-auto" />
        <h1 className="font-display text-xl font-extrabold text-[var(--text-primary)]">
          Campaign Studio Launched (PAUSED)
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          <strong>{launched.name}</strong> ({launched.budget_mode}) is created on Meta at ₹{launched.daily_budget}/day.
        </p>
        <div className="flex flex-wrap justify-center gap-2.5 pt-2">
          <Link to="/crm/ads/meta/campaigns" className="min-h-[40px] px-4 rounded-xl border border-[var(--border-default)] text-xs font-semibold inline-flex items-center">
            Back to Ads Manager
          </Link>
          <a href={getMetaCampaignUrl(activeConn?.ad_account_id, launched.meta_campaign_id)} target="_blank" rel="noreferrer" className="min-h-[40px] px-4 rounded-xl border border-[var(--border-default)] text-xs font-semibold inline-flex items-center gap-1">
            Open in Meta <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
          </a>
          <button type="button" onClick={() => activateMutation.mutate()} className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <RocketLaunchIcon className="w-4 h-4" /> Turn Ad Live
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <MetaDevBanner />
      <MetaLeadTosAlert message={leadTosError} onDismiss={() => setLeadTosError('')} />

      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/crm/ads/meta/campaigns" className="p-2 rounded-xl border border-[var(--border-default)] text-[var(--text-primary)]">
            <ArrowLeftIcon className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.15rem,2vw,1.5rem)] flex items-center gap-2">
              Campaign Studio <UnderDevBadge />
            </h1>
            <p className="text-xs text-[var(--text-muted)]">3-Tier Meta Ads Builder — Simple defaults on top, full Pro controls one toggle away</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            <button type="button" onClick={() => setProMode(false)} className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${!proMode ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : 'text-[var(--text-muted)]'}`}>
              Simple Mode
            </button>
            <button type="button" onClick={() => setProMode(true)} className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${proMode ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : 'text-[var(--text-muted)]'}`}>
              Pro Mode
            </button>
          </div>
          <button
            type="button"
            disabled={!activeConn || !campaign.name.trim() || launchMutation.isPending}
            onClick={() => launchMutation.mutate()}
            className="min-h-[38px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RocketLaunchIcon className="w-4 h-4" />
            {launchMutation.isPending ? 'Launching...' : 'Publish (Paused)'}
          </button>
        </div>
      </div>

      {/* 3-Column Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: 3-Tier Tree */}
        <div className="lg:col-span-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2 text-xs">
          <button
            type="button"
            onClick={() => setSelectedNode({ type: 'campaign' })}
            className={`w-full text-left px-3 py-2 rounded-xl font-bold cursor-pointer ${selectedNode.type === 'campaign' ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : 'text-[var(--text-primary)] hover:bg-[var(--bg-primary)]'}`}
          >
            Campaign: {campaign.name || 'Untitled'}
          </button>

          <div className="pl-2 space-y-2">
            {campaign.adsets.map((aset, aIdx) => (
              <div key={aset.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => setSelectedNode({ type: 'adset', adsetIdx: aIdx })}
                  className={`w-full text-left px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${selectedNode.type === 'adset' && selectedNode.adsetIdx === aIdx ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]'}`}
                >
                  ↳ {aset.name}
                </button>
                <div className="pl-3 space-y-1">
                  {aset.ads.map((ad, adIdx) => (
                    <button
                      key={ad.id}
                      type="button"
                      onClick={() => setSelectedNode({ type: 'ad', adsetIdx: aIdx, adIdx })}
                      className={`w-full text-left px-2.5 py-1 rounded-lg text-[11px] cursor-pointer ${selectedNode.type === 'ad' && selectedNode.adsetIdx === aIdx && selectedNode.adIdx === adIdx ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] font-bold' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}
                    >
                      • {ad.name} ({ad.format})
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const nextAds = [...aset.ads, makeDefaultAd(aset.ads.length + 1)];
                      updateAdSet(aIdx, { ads: nextAds });
                      setSelectedNode({ type: 'ad', adsetIdx: aIdx, adIdx: nextAds.length - 1 });
                    }}
                    className="text-[11px] font-semibold text-[var(--accent-primary)] px-2 py-1 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <PlusIcon className="w-3 h-3" /> Add Ad (A/B)
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                const nextSets = [...campaign.adsets, makeDefaultAdSet(campaign.adsets.length + 1)];
                setCampaign((p) => ({ ...p, adsets: nextSets }));
                setSelectedNode({ type: 'adset', adsetIdx: nextSets.length - 1 });
              }}
              className="w-full min-h-[34px] rounded-xl border border-dashed border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-secondary)] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <FolderPlusIcon className="w-3.5 h-3.5" /> Add Ad Set
            </button>
          </div>
        </div>

        {/* Center: Editor */}
        <div className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4 text-xs">
          {selectedNode.type === 'campaign' && (
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">1. Campaign Settings</h2>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">Campaign Name *</span>
                <input type="text" value={campaign.name} onChange={(e) => setCampaign((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Q4 Festive Lead Generation" className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]" />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">Objective</span>
                <select value={campaign.goal} onChange={(e) => setCampaign((p) => ({ ...p, goal: e.target.value }))} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]">
                  {OBJECTIVES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </label>
              {proMode && (
                <>
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--text-secondary)]">Budget Mode (ABO vs CBO)</span>
                    <select value={campaign.budget_mode} onChange={(e) => setCampaign((p) => ({ ...p, budget_mode: e.target.value }))} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)]">
                      <option value="ABO">Ad Set Budget (ABO — control ₹/day per Ad Set)</option>
                      <option value="CBO">Advantage+ Campaign Budget (CBO)</option>
                    </select>
                  </label>
                  {campaign.budget_mode === 'CBO' && (
                    <label className="block space-y-1">
                      <span className="font-semibold text-[var(--text-secondary)]">Campaign Daily Budget (₹/day)</span>
                      <input type="number" value={campaign.daily_budget} onChange={(e) => setCampaign((p) => ({ ...p, daily_budget: e.target.value }))} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] font-mono" />
                    </label>
                  )}
                </>
              )}
            </div>
          )}

          {selectedNode.type === 'adset' && activeAdSet && (
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">2. Ad Set — Audience &amp; Budget</h2>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">Ad Set Name</span>
                <input type="text" value={activeAdSet.name} onChange={(e) => updateAdSet(selectedNode.adsetIdx, { name: e.target.value })} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]" />
              </label>
              {campaign.budget_mode === 'ABO' && (
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Daily Budget (₹/day)</span>
                  <input type="number" value={activeAdSet.daily_budget} onChange={(e) => updateAdSet(selectedNode.adsetIdx, { daily_budget: e.target.value })} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] font-mono" />
                </label>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Countries</span>
                  <input type="text" value={activeAdSet.countries} onChange={(e) => updateAdSet(selectedNode.adsetIdx, { countries: e.target.value })} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] font-mono" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--text-secondary)]">Gender</span>
                  <select value={activeAdSet.gender} onChange={(e) => updateAdSet(selectedNode.adsetIdx, { gender: e.target.value })} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]">
                    <option value="all">All Genders</option>
                    <option value="men">Men</option>
                    <option value="women">Women</option>
                  </select>
                </label>
              </div>
              {proMode && (
                <>
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--text-secondary)]">Placements</span>
                    <select value={activeAdSet.placements_mode} onChange={(e) => updateAdSet(selectedNode.adsetIdx, { placements_mode: e.target.value })} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]">
                      <option value="automatic">Advantage+ Automatic Placements</option>
                      <option value="manual">Manual (Facebook &amp; Instagram Feeds/Reels)</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--text-secondary)]">Include CRM Custom / Lookalike Audience</span>
                    <select value={activeAdSet.custom_audiences[0] || ''} onChange={(e) => updateAdSet(selectedNode.adsetIdx, { custom_audiences: e.target.value ? [e.target.value] : [] })} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]">
                      <option value="">None (Broad)</option>
                      {audiences.map((a) => <option key={a.id} value={a.meta_audience_id}>{a.audience_name}</option>)}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--text-secondary)]">Cost Cap (optional ₹/result)</span>
                    <input type="number" value={activeAdSet.cost_cap} onChange={(e) => updateAdSet(selectedNode.adsetIdx, { cost_cap: e.target.value })} placeholder="Leave blank for Lowest Cost" className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] font-mono" />
                  </label>
                </>
              )}
            </div>
          )}

          {selectedNode.type === 'ad' && activeAd && (
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">3. Ad Creative ({activeAd.name})</h2>
              <div className="flex gap-1.5">
                {['image', 'video', 'carousel'].map((fmt) => (
                  <button key={fmt} type="button" onClick={() => updateSelectedAd(selectedNode.adsetIdx, selectedNode.adIdx, { format: fmt })} className={`min-h-[34px] px-3 rounded-lg capitalize font-semibold cursor-pointer ${activeAd.format === fmt ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : 'bg-[var(--bg-primary)] text-[var(--text-muted)]'}`}>
                    {fmt}
                  </button>
                ))}
              </div>

              <label className="flex items-center justify-center gap-2 min-h-[48px] px-3 rounded-xl border border-dashed border-[var(--border-default)] bg-[var(--bg-primary)] cursor-pointer">
                <PhotoIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>{uploadMediaMutation.isPending ? 'Uploading to Meta...' : 'Upload Image (<=8MB) or Video (MP4 <=100MB)'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" className="hidden" onChange={(e) => e.target.files?.[0] && uploadMediaMutation.mutate({ file: e.target.files[0] })} />
              </label>

              {mediaAssets.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    const asset = mediaAssets.find((m) => m.id === e.target.value);
                    if (asset) {
                      updateSelectedAd(selectedNode.adsetIdx, selectedNode.adIdx, {
                        image_hash: asset.meta_image_hash || '',
                        video_id: asset.meta_video_id || '',
                        format: asset.media_type === 'video' ? 'video' : 'image',
                      });
                    }
                  }}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]"
                >
                  <option value="">Or pick from Ad Media Library ({mediaAssets.length})...</option>
                  {mediaAssets.map((m) => <option key={m.id} value={m.id}>{m.filename} ({m.media_type})</option>)}
                </select>
              )}

              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">Headline</span>
                <input type="text" value={activeAd.headline} onChange={(e) => updateSelectedAd(selectedNode.adsetIdx, selectedNode.adIdx, { headline: e.target.value })} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]" />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--text-secondary)]">Primary Ad Text *</span>
                <textarea rows={3} value={activeAd.message} onChange={(e) => updateSelectedAd(selectedNode.adsetIdx, selectedNode.adIdx, { message: e.target.value })} className="w-full p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]" />
              </label>

              {campaign.goal === 'leads' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--text-secondary)]">Instant Lead Form</span>
                    <button type="button" onClick={() => setInlineFormOpen((v) => !v)} className="text-[11px] font-bold text-[var(--accent-primary)] cursor-pointer">+ New Custom Form</button>
                  </div>
                  {inlineFormOpen && (
                    <div className="p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] space-y-2">
                      <input type="text" value={inlineFormName} onChange={(e) => setInlineFormName(e.target.value)} placeholder="Form name..." className="w-full min-h-[36px] px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)]" />
                      <input type="text" value={inlineCustomQuestion} onChange={(e) => setInlineCustomQuestion(e.target.value)} placeholder="Optional custom question (e.g. Monthly budget?)" className="w-full min-h-[36px] px-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)]" />
                      <button type="button" disabled={!inlineFormName.trim() || createFormMutation.isPending} onClick={() => createFormMutation.mutate()} className="min-h-[34px] px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--text-on-accent)] font-bold cursor-pointer">
                        {createFormMutation.isPending ? 'Creating...' : 'Create Form'}
                      </button>
                    </div>
                  )}
                  <select value={activeAd.lead_form_id} onChange={(e) => updateSelectedAd(selectedNode.adsetIdx, selectedNode.adIdx, { lead_form_id: e.target.value })} className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)]">
                    <option value="">Select Lead Form...</option>
                    {forms.map((f) => <option key={f.meta_form_id} value={f.meta_form_id}>{f.meta_form_name || f.meta_form_id}</option>)}
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Sticky Live Multi-Placement Preview */}
        <div className="lg:col-span-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Live Preview</span>
            <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-0.5 text-[10px] font-semibold">
              {[
                { id: 'fb_feed', label: 'FB Feed' },
                { id: 'ig_feed', label: 'IG Feed' },
                { id: 'reels', label: 'Reels 9:16' },
              ].map((s) => (
                <button key={s.id} type="button" onClick={() => setPreviewSurface(s.id)} className={`px-2 py-1 rounded-md cursor-pointer ${previewSurface === s.id ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]' : 'text-[var(--text-muted)]'}`}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 space-y-2.5 ${previewSurface === 'reels' ? 'max-w-[260px] mx-auto' : ''}`}>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-bold flex items-center justify-center">
                {(activeConn?.page_name || 'C').charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="text-xs font-bold text-[var(--text-primary)]">{activeConn?.page_name || 'Your Page'}</div>
                <div className="text-[10px] text-[var(--text-muted)]">Sponsored · {previewSurface.replace('_', ' ').toUpperCase()}</div>
              </div>
            </div>
            <p className="text-xs text-[var(--text-primary)]">{activeAd?.message || 'Your ad copy appears here...'}</p>
            <div className={`${previewSurface === 'reels' ? 'aspect-[9/16]' : 'aspect-video'} rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[11px] text-[var(--text-muted)]`}>
              {activeAd?.video_id ? `Video Ready (${activeAd.video_id})` : activeAd?.image_hash ? `Image Ready (${activeAd.image_hash.slice(0, 8)}...)` : `${activeAd?.format || 'image'} preview`}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs font-bold text-[var(--text-primary)] truncate">{activeAd?.headline || campaign.name || 'Your Headline'}</span>
              <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-[10px] font-bold">
                {(activeAd?.cta_type || 'GET_QUOTE').replace(/_/g, ' ')}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
