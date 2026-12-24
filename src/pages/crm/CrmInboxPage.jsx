import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { ClipboardDocumentIcon, Cog6ToothIcon, PlusIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

const CHANNELS = ['all', 'email', 'whatsapp', 'instagram', 'messenger', 'live_chat'];

const CHANNEL_HINTS = {
  email: {
    label: 'Email (BYO SMTP / ESP)',
    identifierLabel: 'Support Email Address (e.g. support@yourcompany.com)',
    credLabel: 'SMTP / ESP Credentials JSON (host, port, user, password)',
    credPlaceholder: '{"host":"smtp.gmail.com","port":587,"user":"...","password":"..."}',
  },
  whatsapp: {
    label: 'WhatsApp Business Cloud',
    identifierLabel: 'Phone Number ID / WABA Number',
    credLabel: 'Cloud API Access Token JSON',
    credPlaceholder: '{"access_token":"EAAG...","verify_token":"my-secret"}',
  },
  instagram: {
    label: 'Instagram DM',
    identifierLabel: 'Instagram Business Account ID / @handle',
    credLabel: 'Meta Page Access Token JSON',
    credPlaceholder: '{"page_access_token":"EAAG..."}',
  },
  messenger: {
    label: 'Facebook Messenger',
    identifierLabel: 'Facebook Page ID',
    credLabel: 'Meta Page Access Token JSON',
    credPlaceholder: '{"page_access_token":"EAAG..."}',
  },
  live_chat: {
    label: 'Web Live Chat Widget',
    identifierLabel: 'Website Domain (e.g. yourcompany.com)',
    credLabel: 'No credentials needed — a unique Widget Key is generated automatically',
    credPlaceholder: '',
  },
};

export default function CrmInboxPage() {
  const queryClient = useQueryClient();
  const [view, setView] = useState('inbox'); // 'inbox' | 'channels'
  const [channel, setChannel] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  // Connect Channel form state
  const [newChannel, setNewChannel] = useState('whatsapp');
  const [newName, setNewName] = useState('');
  const [newIdentifier, setNewIdentifier] = useState('');
  const [newCredentials, setNewCredentials] = useState('');
  const [creatingChannel, setCreatingChannel] = useState(false);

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

  if (listQuery.isLoading) return <Loader />;
  const conversations = listQuery.data?.results || listQuery.data || [];
  const connectedChannels = channelsQuery.data?.results || channelsQuery.data || [];
  const activeConv = detailQuery.data;
  const portalSlug = portalQuery.data?.slug || '<your-portal-slug>';
  const apiBase = import.meta.env?.VITE_API_URL || 'https://api.cenvora.co.in/api';

  const copyText = (text, label = 'Copied') => {
    navigator.clipboard?.writeText(text);
    toast.success(`${label} copied to clipboard`);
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

  const handleAddChannel = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreatingChannel(true);
    try {
      await crmApi.createInboxChannel({
        channel: newChannel,
        name: newName.trim(),
        identifier: newIdentifier.trim(),
        credentials: newChannel === 'live_chat' ? '' : newCredentials.trim(),
      });
      setNewName('');
      setNewIdentifier('');
      setNewCredentials('');
      toast.success('Channel connected');
      queryClient.invalidateQueries({ queryKey: ['crm', 'inbox-channels'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Could not connect channel');
    } finally {
      setCreatingChannel(false);
    }
  };

  const hint = CHANNEL_HINTS[newChannel];

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Unified Inbox</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Email, WhatsApp Cloud API, Instagram/Messenger DMs, and Live Chat in one thread list.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setView(view === 'inbox' ? 'channels' : 'inbox')}
          className="btn-secondary !text-xs px-4 min-h-[40px] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Cog6ToothIcon className="w-4 h-4" />
          <span>{view === 'inbox' ? `Connect Channels (${connectedChannels.length})` : 'Back to Inbox'}</span>
        </button>
      </div>

      {view === 'channels' ? (
        <div className="space-y-6">
          <form
            onSubmit={handleAddChannel}
            className="p-5 sm:p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4"
          >
            <div>
              <h2 className="text-sm font-bold flex items-center gap-1.5">
                <PlusIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>Connect a New Channel</span>
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Credentials are encrypted at rest. After connecting, copy the webhook URL or widget key below into your provider dashboard.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs font-semibold">
                <span>Channel Type</span>
                <select
                  value={newChannel}
                  onChange={(e) => setNewChannel(e.target.value)}
                  className="form-input text-xs min-h-[42px]"
                >
                  {Object.entries(CHANNEL_HINTS).map(([key, cfg]) => (
                    <option key={key} value={key}>
                      {cfg.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold">
                <span>Display Name</span>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Sales WhatsApp, Support Email"
                  className="form-input text-xs min-h-[42px]"
                />
              </label>
              <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                <span>{hint.identifierLabel}</span>
                <input
                  value={newIdentifier}
                  onChange={(e) => setNewIdentifier(e.target.value)}
                  placeholder="Optional identifier"
                  className="form-input text-xs min-h-[42px]"
                />
              </label>
              {newChannel !== 'live_chat' ? (
                <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                  <span>{hint.credLabel}</span>
                  <textarea
                    rows={2}
                    value={newCredentials}
                    onChange={(e) => setNewCredentials(e.target.value)}
                    placeholder={hint.credPlaceholder}
                    className="form-input text-xs font-mono"
                  />
                </label>
              ) : (
                <div className="sm:col-span-2 text-xs text-[var(--text-muted)] p-3 rounded-xl bg-[var(--bg-primary)]">
                  {hint.credLabel}
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingChannel}
                className="btn-primary !text-xs px-5 min-h-[42px]"
              >
                {creatingChannel ? 'Connecting...' : 'Connect Channel'}
              </button>
            </div>
          </form>

          <div className="space-y-3">
            <h2 className="text-xs font-mono font-bold uppercase text-[var(--text-muted)]">
              Connected Channels ({connectedChannels.length})
            </h2>
            {connectedChannels.map((ch) => {
              const webhookUrl = `${apiBase.replace(/\/$/, '')}/crm/webhooks/inbox/${ch.channel}/${portalSlug}/`;
              const liveChatUrl = `${apiBase.replace(/\/$/, '')}/crm/public/chat/${ch.widget_key}/message/`;
              return (
                <div
                  key={ch.id}
                  className="p-4 sm:p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold">{ch.name}</div>
                      <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                        {ch.channel.replace('_', ' ')}
                        {ch.identifier ? ` · ${ch.identifier}` : ''}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-600 self-start">
                      {ch.is_active ? 'Active' : 'Paused'}
                    </span>
                  </div>

                  {ch.channel === 'live_chat' ? (
                    <div className="p-3 rounded-xl bg-[var(--bg-primary)] space-y-1.5 text-xs">
                      <div className="font-semibold text-[var(--text-muted)]">
                        Live Chat Endpoint (POST JSON: <code>{`{ name, email, body }`}</code>)
                      </div>
                      <div className="flex items-center gap-2">
                        <code className="text-[11px] font-mono break-all flex-1">{liveChatUrl}</code>
                        <button
                          type="button"
                          onClick={() => copyText(liveChatUrl, 'Live Chat URL')}
                          className="btn-secondary !p-2 min-h-[34px]"
                        >
                          <ClipboardDocumentIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-[var(--bg-primary)] space-y-1.5 text-xs">
                      <div className="font-semibold text-[var(--text-muted)]">
                        Inbound Webhook URL (paste into Meta / WhatsApp / Email provider)
                      </div>
                      <div className="flex items-center gap-2">
                        <code className="text-[11px] font-mono break-all flex-1">{webhookUrl}</code>
                        <button
                          type="button"
                          onClick={() => copyText(webhookUrl, 'Webhook URL')}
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
            {connectedChannels.length === 0 && (
              <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)]">
                No channels connected yet. Use the form above to add Email, WhatsApp, Instagram, Messenger, or Live Chat.
              </div>
            )}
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
                  <div>No conversations yet.</div>
                  <button
                    type="button"
                    onClick={() => setView('channels')}
                    className="btn-primary !text-xs px-4 min-h-[38px]"
                  >
                    Connect your first channel
                  </button>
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
                  <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
                    <div>
                      <div className="text-sm font-bold">
                        {activeConv?.contact_name || activeConv?.subject}
                      </div>
                      <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                        {activeConv?.channel?.replace('_', ' ')} · {activeConv?.status}
                      </div>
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
                  <form
                    onSubmit={handleReply}
                    className="p-3 border-t border-[var(--border-subtle)] flex gap-2"
                  >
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
