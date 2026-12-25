import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ClipboardDocumentIcon,
  Cog6ToothIcon,
  EnvelopeIcon,
  ExclamationTriangleIcon,
  ChatBubbleLeftRightIcon,
  GlobeAltIcon,
  QuestionMarkCircleIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

const CHANNELS = ['all', 'email', 'whatsapp', 'instagram', 'messenger', 'live_chat'];

const EMAIL_PRESETS = {
  gmail: { label: 'Gmail', host: 'smtp.gmail.com', port: '587', helpUrl: 'https://myaccount.google.com/apppasswords', tip: 'Turn on 2-Step Verification in Google Account → App Passwords → create a 16-letter password for "Cenvora".' },
  zoho: { label: 'Zoho Mail', host: 'smtp.zoho.in', port: '587', helpUrl: 'https://accounts.zoho.in/home#security/app_password', tip: 'Open Zoho Account → Security → App Passwords → generate a password for Cenvora.' },
  hostinger: { label: 'Hostinger', host: 'smtp.hostinger.com', port: '465', helpUrl: 'https://hpanel.hostinger.com/', tip: 'Use your regular Hostinger business email address and mailbox password.' },
  outlook: { label: 'Outlook / M365', host: 'smtp.office365.com', port: '587', helpUrl: 'https://mysignins.microsoft.com/security-info', tip: 'Microsoft Account → Security Info → Add App Password (or enable SMTP AUTH).' },
  custom: { label: 'Custom SMTP', host: '', port: '587', helpUrl: '', tip: 'Ask your hosting provider for your SMTP host, port (usually 587 or 465), and email password.' },
};

const CHANNEL_CARDS = [
  { id: 'email', name: 'Business Email', desc: 'Gmail, Zoho, Hostinger, Outlook', icon: EnvelopeIcon },
  { id: 'whatsapp', name: 'WhatsApp Business', desc: 'Official Cloud API messages', icon: ChatBubbleLeftRightIcon },
  { id: 'instagram', name: 'Instagram DM', desc: 'Reply to IG messages here', icon: ChatBubbleLeftRightIcon },
  { id: 'messenger', name: 'Facebook Messenger', desc: 'Reply to Page DMs here', icon: ChatBubbleLeftRightIcon },
  { id: 'live_chat', name: 'Website Live Chat', desc: '1-click chat widget for your site', icon: GlobeAltIcon },
];

export default function CrmInboxPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [view, setView] = useState('inbox'); // 'inbox' | 'channels'
  const [channel, setChannel] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  // Guided Wizard state (no raw JSON!)
  const [wizardChannel, setWizardChannel] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [emailPreset, setEmailPreset] = useState('gmail');
  const [smtpHost, setSmtpHost] = useState(EMAIL_PRESETS.gmail.host);
  const [smtpPort, setSmtpPort] = useState(EMAIL_PRESETS.gmail.port);
  const [smtpPassword, setSmtpPassword] = useState('');
  const [metaToken, setMetaToken] = useState('');
  const [verifyToken, setVerifyToken] = useState('');
  const [showManualMeta, setShowManualMeta] = useState(false);
  const [creatingChannel, setCreatingChannel] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const listQuery = useQuery({
    queryKey: ['crm', 'inbox-conversations', channel],
    queryFn: () => crmApi.listConversations(channel === 'all' ? {} : { channel }),
  });

  const detailQuery = useQuery({
    queryKey: ['crm', 'inbox-conversation', selectedId],
    queryFn: () => crmApi.getConversation(selectedId),
    enabled: Boolean(selectedId),
  });

  const channelsQuery = useQuery({
    queryKey: ['crm', 'inbox-channels'],
    queryFn: () => crmApi.listInboxChannels(),
  });

  const portalQuery = useQuery({
    queryKey: ['crm', 'portal-settings'],
    queryFn: () => crmApi.getPortalSettings(),
    retry: false,
  });

  useEffect(() => {
    const connected = searchParams.get('connected');
    const metaErr = searchParams.get('meta_error');
    if (connected) {
      toast.success(`Connected ${connected} channel(s) to Unified Inbox!`);
      setView('channels');
      queryClient.invalidateQueries({ queryKey: ['crm', 'inbox-channels'] });
      searchParams.delete('connected');
      searchParams.delete('count');
      setSearchParams(searchParams, { replace: true });
    } else if (metaErr) {
      toast.error(
        metaErr === 'no_pages_found'
          ? 'No Facebook Pages were returned. Make sure your account manages a Page.'
          : `Facebook connection failed (${metaErr}).`
      );
      setView('channels');
      searchParams.delete('meta_error');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, queryClient]);

  if (listQuery.isLoading) return <Loader />;
  const conversations = listQuery.data?.results || listQuery.data || [];
  const connectedChannels = channelsQuery.data?.results || channelsQuery.data || [];
  const activeConv = detailQuery.data;
  const portalSlug = portalQuery.data?.slug || '<your-portal-slug>';
  const apiBase = import.meta.env?.VITE_API_URL || 'https://api.cenvora.co.in/api';

  const copyText = (text, label = 'Copied') => {
    navigator.clipboard?.writeText(text);
    toast.success(`${label} copied`);
  };

  const handleSyncAll = async () => {
    const syncable = connectedChannels.filter((c) => ['messenger', 'instagram', 'whatsapp'].includes(c.channel));
    if (syncable.length === 0) {
      toast.info('Connect Messenger, Instagram, or WhatsApp first.');
      return;
    }
    setSyncing(true);
    let total = 0;
    try {
      let showedDetail = false;
      for (const ch of syncable) {
        try {
          const res = await crmApi.syncInboxChannel(ch.id);
          total += res?.synced || 0;
          if (res?.status === 'webhook_only' || (res?.synced === 0 && res?.detail)) {
            toast.info(res.detail, { autoClose: 10000 });
            showedDetail = true;
          }
        } catch (err) {
          toast.error(`${ch.name}: ${err?.response?.data?.detail || 'Sync failed'}`);
        }
      }
      if (total > 0) toast.success(`Synced ${total} message(s)!`);
      else if (!showedDetail) toast.info('Sync complete — no new messages found.');
      queryClient.invalidateQueries({ queryKey: ['crm', 'inbox-conversations'] });
    } finally {
      setSyncing(false);
    }
  };

  const handleDeleteChannel = async (id) => {
    try {
      await crmApi.deleteInboxChannel(id);
      toast.success('Channel removed');
      queryClient.invalidateQueries({ queryKey: ['crm', 'inbox-channels'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Delete requires manager/admin role');
    }
  };

  const resetWizard = () => {
    setWizardChannel(null);
    setDisplayName('');
    setIdentifier('');
    setSmtpPassword('');
    setMetaToken('');
    setVerifyToken('');
    setShowManualMeta(false);
  };

  const pickEmailPreset = (key) => {
    setEmailPreset(key);
    setSmtpHost(EMAIL_PRESETS[key].host);
    setSmtpPort(EMAIL_PRESETS[key].port);
  };

  const startMetaOAuth = async (targetChannel) => {
    const ch = typeof targetChannel === 'string' && targetChannel ? targetChannel : (wizardChannel || 'messenger');
    setOauthLoading(true);
    try {
      const res = await crmApi.getMetaAuthUrl({ purpose: 'inbox', channel: ch });
      if (res?.auth_url) {
        window.location.href = res.auth_url;
        return;
      }
      toast.error('Meta OAuth URL not configured yet — use manual setup below.');
      setShowManualMeta(true);
    } catch {
      toast.error('Meta OAuth is not configured on the server yet — use manual setup below.');
      setShowManualMeta(true);
    } finally {
      setOauthLoading(false);
    }
  };

  const handleSaveChannel = async (e) => {
    e.preventDefault();
    if (!wizardChannel || !displayName.trim()) return;
    setCreatingChannel(true);
    try {
      let credentials = '';
      if (wizardChannel === 'email') {
        credentials = JSON.stringify({
          provider: emailPreset,
          host: smtpHost.trim(),
          port: Number(smtpPort) || 587,
          user: identifier.trim(),
          password: smtpPassword,
        });
      } else if (wizardChannel === 'whatsapp') {
        credentials = JSON.stringify({
          access_token: metaToken.trim(),
          verify_token: verifyToken.trim(),
        });
      } else if (wizardChannel === 'instagram' || wizardChannel === 'messenger') {
        credentials = JSON.stringify({
          page_access_token: metaToken.trim(),
        });
      }

      await crmApi.createInboxChannel({
        channel: wizardChannel,
        name: displayName.trim(),
        identifier: identifier.trim(),
        credentials,
      });
      toast.success('Channel connected successfully!');
      resetWizard();
      queryClient.invalidateQueries({ queryKey: ['crm', 'inbox-channels'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Could not connect channel');
    } finally {
      setCreatingChannel(false);
    }
  };

  const selectConv = async (id) => {
    setSelectedId(id);
    try {
      await crmApi.markConversationRead(id);
      queryClient.invalidateQueries({ queryKey: ['crm', 'inbox-conversations'] });
    } catch {}
  };

  const handleReply = async (e) => {
    e.preventDefault();
    if (!selectedId || !replyText.trim()) return;
    setSending(true);
    try {
      await crmApi.replyConversation(selectedId, replyText.trim());
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['crm', 'inbox-conversation', selectedId] });
      queryClient.invalidateQueries({ queryKey: ['crm', 'inbox-conversations'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to send reply');
    } finally {
      setSending(false);
    }
  };

  const preset = EMAIL_PRESETS[emailPreset];

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Unified Inbox</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Email, WhatsApp Cloud API, Instagram/Messenger DMs, and Live Chat in one thread list.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          {view === 'inbox' && connectedChannels.length > 0 && (
            <button
              type="button"
              disabled={syncing}
              onClick={handleSyncAll}
              className="btn-primary !text-xs px-4 min-h-[40px]"
            >
              {syncing ? 'Syncing...' : 'Sync Messages'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setView(view === 'inbox' ? 'channels' : 'inbox');
              resetWizard();
            }}
            className="btn-secondary !text-xs px-4 min-h-[40px] inline-flex items-center gap-1.5"
          >
            <Cog6ToothIcon className="w-4 h-4" />
            <span>{view === 'inbox' ? `Connect Channels (${connectedChannels.length})` : 'Back to Inbox'}</span>
          </button>
        </div>
      </div>

      {view === 'channels' ? (
        <div className="space-y-6">
          {!wizardChannel ? (
            <div className="space-y-3">
              <div className="text-sm font-bold">Choose what you want to connect</div>
              <p className="text-xs text-[var(--text-muted)]">
                No coding needed. Pick a channel below and follow the simple step-by-step guide.
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {CHANNEL_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        setWizardChannel(card.id);
                        setDisplayName(card.name);
                      }}
                      className="text-left p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] transition space-y-2"
                    >
                      <div className="w-10 h-10 rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="text-sm font-bold">{card.name}</div>
                      <div className="text-xs text-[var(--text-muted)]">{card.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSaveChannel}
              className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-5"
            >
              <button
                type="button"
                onClick={resetWizard}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
              >
                <ArrowLeftIcon className="w-3.5 h-3.5" />
                <span>Choose a different channel</span>
              </button>

              <div>
                <h2 className="text-lg font-extrabold">
                  Connect {CHANNEL_CARDS.find((c) => c.id === wizardChannel)?.name}
                </h2>
              </div>

              {/* Meta 1-Click OAuth option for WhatsApp / Instagram / Messenger */}
              {(wizardChannel === 'whatsapp' || wizardChannel === 'instagram' || wizardChannel === 'messenger') && (
                <div className="p-4 rounded-2xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/5 space-y-3">
                  <div className="text-xs font-bold">Easiest way (Recommended)</div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Sign in with Facebook once and let Cenvora connect your account automatically — no tokens to copy.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={oauthLoading}
                      onClick={startMetaOAuth}
                      className="btn-primary !text-xs px-5 min-h-[42px]"
                    >
                      {oauthLoading ? 'Opening Facebook...' : 'Continue with Facebook'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowManualMeta(!showManualMeta)}
                      className="btn-secondary !text-xs px-4 min-h-[42px]"
                    >
                      {showManualMeta ? 'Hide manual setup' : 'Enter token manually instead'}
                    </button>
                  </div>
                </div>
              )}

              {/* Email guided setup with 1-click provider presets */}
              {wizardChannel === 'email' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="text-xs font-bold">Step 1 — Select your email provider</div>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(EMAIL_PRESETS).map(([key, cfg]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => pickEmailPreset(key)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border min-h-[38px] ${
                            emailPreset === key
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]'
                              : 'border-[var(--border-subtle)]'
                          }`}
                        >
                          {cfg.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/25 text-xs space-y-1">
                    <div className="font-bold text-amber-600 flex items-center gap-1.5">
                      <QuestionMarkCircleIcon className="w-4 h-4" />
                      <span>Where do I get my App Password?</span>
                    </div>
                    <p className="text-[var(--text-muted)]">{preset.tip}</p>
                    {preset.helpUrl && (
                      <a href={preset.helpUrl} target="_blank" rel="noreferrer" className="text-[var(--accent-primary)] underline font-semibold inline-block">
                        Open {preset.label} security page →
                      </a>
                    )}
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs font-semibold">
                      <span>Display Name</span>
                      <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="form-input text-xs min-h-[42px]" />
                    </label>
                    <label className="space-y-1 text-xs font-semibold">
                      <span>Your Email Address</span>
                      <input required type="email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="support@yourcompany.com" className="form-input text-xs min-h-[42px]" />
                    </label>
                    <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                      <span>App Password / Mailbox Password</span>
                      <input required type="password" value={smtpPassword} onChange={(e) => setSmtpPassword(e.target.value)} placeholder="Paste your password (stored encrypted)" className="form-input text-xs min-h-[42px]" />
                    </label>
                    <label className="space-y-1 text-xs font-semibold">
                      <span>SMTP Host (auto-filled)</span>
                      <input required value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} className="form-input text-xs min-h-[42px]" />
                    </label>
                    <label className="space-y-1 text-xs font-semibold">
                      <span>SMTP Port (auto-filled)</span>
                      <input required value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)} className="form-input text-xs min-h-[42px]" />
                    </label>
                  </div>
                </div>
              )}

              {/* Manual Meta fields (only shown when user clicks "Enter token manually instead") */}
              {showManualMeta && (wizardChannel === 'whatsapp' || wizardChannel === 'instagram' || wizardChannel === 'messenger') && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/25 text-xs space-y-1">
                    <div className="font-bold text-amber-600 flex items-center gap-1.5">
                      <QuestionMarkCircleIcon className="w-4 h-4" />
                      <span>Where to find this token</span>
                    </div>
                    <ol className="list-decimal list-inside text-[var(--text-muted)] space-y-0.5">
                      <li>Open developers.facebook.com → My Apps → your Business app.</li>
                      <li>Go to {wizardChannel === 'whatsapp' ? 'WhatsApp → API Setup' : 'Messenger / Instagram → API Setup'}.</li>
                      <li>Copy the access token (starts with EAAG...) and paste it below.</li>
                    </ol>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="space-y-1 text-xs font-semibold">
                      <span>Display Name</span>
                      <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="form-input text-xs min-h-[42px]" />
                    </label>
                    <label className="space-y-1 text-xs font-semibold">
                      <span>{wizardChannel === 'whatsapp' ? 'Phone Number / WABA ID' : 'Page / Account ID'}</span>
                      <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Optional" className="form-input text-xs min-h-[42px]" />
                    </label>
                    <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                      <span>Access Token (starts with EAAG...)</span>
                      <input required type="password" value={metaToken} onChange={(e) => setMetaToken(e.target.value)} placeholder="Paste token directly — no JSON needed" className="form-input text-xs min-h-[42px]" />
                    </label>
                    {wizardChannel === 'whatsapp' && (
                      <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                        <span>Webhook Verify Token (choose any secret word)</span>
                        <input value={verifyToken} onChange={(e) => setVerifyToken(e.target.value)} placeholder="e.g. my-whatsapp-verify-2026" className="form-input text-xs min-h-[42px]" />
                      </label>
                    )}
                  </div>
                </div>
              )}

              {/* Live Chat (zero tech needed) */}
              {wizardChannel === 'live_chat' && (
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs font-semibold">
                    <span>Widget Name</span>
                    <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Main Website Chat" className="form-input text-xs min-h-[42px]" />
                  </label>
                  <label className="space-y-1 text-xs font-semibold">
                    <span>Your Website Domain</span>
                    <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="yourcompany.com" className="form-input text-xs min-h-[42px]" />
                  </label>
                </div>
              )}

              {(wizardChannel === 'email' || wizardChannel === 'live_chat' || showManualMeta) && (
                <div className="flex justify-end">
                  <button type="submit" disabled={creatingChannel} className="btn-primary !text-xs px-6 min-h-[42px] inline-flex items-center gap-1.5">
                    <CheckCircleIcon className="w-4 h-4" />
                    <span>{creatingChannel ? 'Connecting...' : 'Save & Connect'}</span>
                  </button>
                </div>
              )}
            </form>
          )}

          <div className="space-y-3">
            <h2 className="text-xs font-mono font-bold uppercase text-[var(--text-muted)]">
              Connected Channels ({connectedChannels.length})
            </h2>
            {connectedChannels.map((ch) => {
              const webhookUrl = `${apiBase.replace(/\/$/, '')}/crm/webhooks/inbox/${ch.channel}/${portalSlug}/`;
              const liveChatUrl = `${apiBase.replace(/\/$/, '')}/crm/public/chat/${ch.widget_key}/message/`;
              return (
                <div key={ch.id} className="p-4 sm:p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold">{ch.name}</div>
                      <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                        {ch.channel.replace('_', ' ')}{ch.identifier ? ` · ${ch.identifier}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-start">
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-600">
                        {ch.is_active ? 'Active' : 'Paused'}
                      </span>
                      {(ch.channel === 'messenger' || ch.channel === 'instagram' || ch.channel === 'whatsapp') && (
                        <button
                          type="button"
                          disabled={oauthLoading}
                          onClick={() => startMetaOAuth(ch.channel)}
                          className="btn-secondary !text-[11px] !px-2.5 !py-1 min-h-[30px] inline-flex items-center gap-1"
                          title={`Reconnect ${ch.channel}`}
                        >
                          <ArrowPathIcon className="w-3.5 h-3.5" />
                          <span>Reconnect</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteChannel(ch.id)}
                        className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg"
                        title="Delete channel"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {ch.channel === 'live_chat' ? (
                    <div className="p-3 rounded-xl bg-[var(--bg-primary)] space-y-1.5 text-xs">
                      <div className="font-semibold text-[var(--text-muted)]">
                        Live Chat Endpoint (POST JSON: {'{ name, email, body }'})
                      </div>
                      <div className="flex items-center gap-2">
                        <code className="text-[11px] font-mono break-all flex-1">{liveChatUrl}</code>
                        <button
                          type="button"
                          onClick={() => copyText(liveChatUrl, 'URL')}
                          className="btn-secondary !p-2 min-h-[34px]"
                        >
                          <ClipboardDocumentIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : ch.channel === 'instagram' && ch.has_credentials && !ch.config_json?.ig_account_id ? (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 space-y-1">
                      <div className="font-semibold flex items-center gap-2">
                        <ExclamationTriangleIcon className="w-4 h-4 shrink-0" />
                        <span>Instagram Business ID not linked yet</span>
                      </div>
                      <p className="text-[11px] opacity-90">
                        Meta did not return an Instagram Business Account for Page ID {ch.identifier}. Confirm your Instagram is a Professional/Business account linked to this Facebook Page, then click <strong>Reconnect</strong>.
                      </p>
                    </div>
                  ) : (ch.channel === 'messenger' || ch.channel === 'instagram' || ch.channel === 'whatsapp') && ch.has_credentials ? (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 font-semibold flex flex-wrap items-center gap-2">
                      <CheckCircleIcon className="w-4 h-4 shrink-0" />
                      <span>
                        Connected automatically — no webhook setup needed for your account.
                        {ch.channel === 'instagram' && ch.config_json?.ig_account_id && (
                          <span className="font-mono font-normal ml-1">
                            ({ch.config_json.ig_username ? `@${ch.config_json.ig_username} · ` : ''}IG ID: {ch.config_json.ig_account_id})
                          </span>
                        )}
                      </span>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-[var(--bg-primary)] space-y-1.5 text-xs">
                      <div className="font-semibold text-[var(--text-muted)]">
                        Inbound Webhook URL (paste into provider settings)
                      </div>
                      <div className="flex items-center gap-2">
                        <code className="text-[11px] font-mono break-all flex-1">{webhookUrl}</code>
                        <button
                          type="button"
                          onClick={() => copyText(webhookUrl, 'URL')}
                          className="btn-secondary !p-2 min-h-[34px]"
                        >
                          <ClipboardDocumentIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {CHANNELS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setChannel(c)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize border min-h-[36px] ${
                  channel === c
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                }`}
              >
                {c.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-3 gap-4 min-h-[520px]">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] divide-y divide-[var(--border-subtle)] overflow-y-auto max-h-[600px]">
              {conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConv(conv.id)}
                  className={`w-full text-left p-4 hover:bg-[var(--bg-primary)]/50 transition ${
                    selectedId === conv.id ? 'bg-[var(--accent-primary)]/10' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate">
                      {conv.contact_name || conv.subject || 'Visitor'}
                    </span>
                    {conv.unread_count > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--accent-primary)] text-white">
                        {conv.unread_count}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono uppercase text-[var(--text-muted)] mt-0.5">
                    {conv.channel.replace('_', ' ')}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] truncate mt-1">
                    {conv.last_message_preview}
                  </div>
                </button>
              ))}
              {conversations.length === 0 && (
                <div className="p-6 text-xs text-[var(--text-muted)] space-y-3">
                  <div>
                    {connectedChannels.length === 0
                      ? 'No conversations yet.'
                      : 'No messages yet. Click Sync Messages to pull existing chats, or wait for new incoming messages.'}
                  </div>
                  {connectedChannels.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => setView('channels')}
                      className="btn-primary !text-xs px-4 min-h-[38px]"
                    >
                      Connect your first channel
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={handleSyncAll}
                      className="btn-primary !text-xs px-4 min-h-[38px]"
                    >
                      {syncing ? 'Syncing...' : 'Sync Messages'}
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col max-h-[600px]">
              {!selectedId ? (
                <div className="flex-1 flex flex-col items-center justify-center text-xs text-[var(--text-muted)] p-6 gap-2">
                  <span>Select a conversation to view messages and reply.</span>
                  {connectedChannels.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setView('channels')}
                      className="text-[var(--accent-primary)] font-semibold underline"
                    >
                      Set up Email, WhatsApp, Instagram, Messenger or Live Chat →
                    </button>
                  )}
                </div>
              ) : detailQuery.isLoading ? (
                <Loader />
              ) : (
                <>
                  <div className="p-4 border-b border-[var(--border-subtle)]">
                    <div className="text-sm font-bold">{activeConv?.contact_name || activeConv?.subject}</div>
                    <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                      {activeConv?.channel?.replace('_', ' ')} · {activeConv?.status}
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {(activeConv?.messages || []).map((m) => (
                      <div
                        key={m.id}
                        className={`max-w-[80%] p-3 rounded-2xl text-xs ${
                          m.direction === 'outbound'
                            ? 'ml-auto bg-[var(--accent-primary)] text-white'
                            : 'bg-[var(--bg-primary)] border border-[var(--border-subtle)]'
                        }`}
                      >
                        <p className="whitespace-pre-line">{m.body}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleReply} className="p-3 border-t border-[var(--border-subtle)] flex gap-2">
                    <input
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Write a reply..."
                      className="form-input text-xs min-h-[42px]"
                    />
                    <button type="submit" disabled={sending} className="btn-primary !text-xs px-5 min-h-[42px]">
                      Send
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
