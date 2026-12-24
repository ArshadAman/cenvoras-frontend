import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

const CHANNELS = ['all', 'email', 'whatsapp', 'instagram', 'messenger', 'live_chat'];

export default function CrmInboxPage() {
  const queryClient = useQueryClient();
  const [channel, setChannel] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  const listQuery = useQuery({
    queryKey: ['crm', 'inbox-conversations', channel],
    queryFn: () => crmApi.listConversations(channel === 'all' ? {} : { channel }),
  });

  const detailQuery = useQuery({
    queryKey: ['crm', 'inbox-conversation', selectedId],
    queryFn: () => crmApi.getConversation(selectedId),
    enabled: Boolean(selectedId),
  });

  if (listQuery.isLoading) return <Loader />;
  const conversations = listQuery.data?.results || listQuery.data || [];
  const activeConv = detailQuery.data;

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

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Unified Inbox</h1>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          Email, WhatsApp Cloud API, Instagram/Messenger DMs, and Live Chat in one thread list.
        </p>
      </div>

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
            <div className="p-6 text-xs text-[var(--text-muted)]">No conversations yet.</div>
          )}
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col max-h-[600px]">
          {!selectedId ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[var(--text-muted)] p-6">
              Select a conversation to view messages and reply.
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
    </div>
  );
}
