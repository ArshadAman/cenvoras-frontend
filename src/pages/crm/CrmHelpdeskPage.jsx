import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  LockClosedIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function CrmHelpdeskPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('tickets');

  // Ticket list filters + detail drawer
  const [ticketSearch, setTicketSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [commentBody, setCommentBody] = useState('');
  const [isInternal, setIsInternal] = useState(false);

  // Ticket create form
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState('medium');
  const [description, setDescription] = useState('');

  // KB form + edit + search
  const [kbSearch, setKbSearch] = useState('');
  const [editingKbId, setEditingKbId] = useState(null);
  const [kbTitle, setKbTitle] = useState('');
  const [kbSlug, setKbSlug] = useState('');
  const [kbCategory, setKbCategory] = useState('General');
  const [kbBody, setKbBody] = useState('');
  const [kbPublic, setKbPublic] = useState(true);

  // SLA Policy form
  const [slaName, setSlaName] = useState('');
  const [slaPriority, setSlaPriority] = useState('high');
  const [slaFirstResp, setSlaFirstResp] = useState(30);
  const [slaResolution, setSlaResolution] = useState(480);

  const ticketsQuery = useQuery({
    queryKey: ['crm', 'tickets', ticketSearch, statusFilter, priorityFilter],
    queryFn: () =>
      crmApi.listTickets({
        ...(ticketSearch ? { q: ticketSearch } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(priorityFilter ? { priority: priorityFilter } : {}),
      }),
  });

  const commentsQuery = useQuery({
    queryKey: ['crm', 'ticket-comments', selectedTicket?.id],
    queryFn: () => crmApi.listTicketComments(selectedTicket.id),
    enabled: Boolean(selectedTicket?.id),
  });

  const kbQuery = useQuery({
    queryKey: ['crm', 'kb', kbSearch],
    queryFn: () => crmApi.listKBArticles(kbSearch),
  });

  const slaQuery = useQuery({
    queryKey: ['crm', 'sla-policies'],
    queryFn: () => crmApi.listSlaPolicies(),
  });

  if (ticketsQuery.isLoading) return <Loader />;
  const tickets = ticketsQuery.data?.results || ticketsQuery.data || [];
  const comments = commentsQuery.data || [];
  const articles = kbQuery.data?.results || kbQuery.data || [];
  const slaPolicies = slaQuery.data?.results || slaQuery.data || [];

  const createTicket = async (e) => {
    e.preventDefault();
    if (!subject.trim()) return;
    try {
      await crmApi.createTicket({ subject, priority, description });
      setSubject('');
      setDescription('');
      toast.success('Ticket created');
      queryClient.invalidateQueries({ queryKey: ['crm', 'tickets'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to create ticket');
    }
  };

  const resolveTicket = async (id) => {
    await crmApi.resolveTicket(id);
    toast.success('Ticket marked resolved');
    queryClient.invalidateQueries({ queryKey: ['crm', 'tickets'] });
    if (selectedTicket?.id === id) {
      setSelectedTicket((prev) => ({ ...prev, status: 'resolved' }));
    }
  };

  const updateTicketField = async (id, patch) => {
    const updated = await crmApi.updateTicket(id, patch);
    setSelectedTicket(updated);
    queryClient.invalidateQueries({ queryKey: ['crm', 'tickets'] });
  };

  const submitComment = async (e) => {
    e.preventDefault();
    if (!selectedTicket || !commentBody.trim()) return;
    try {
      await crmApi.addTicketComment(selectedTicket.id, commentBody.trim(), isInternal);
      setCommentBody('');
      toast.success(isInternal ? 'Internal note added' : 'Reply sent');
      queryClient.invalidateQueries({ queryKey: ['crm', 'ticket-comments', selectedTicket.id] });
      queryClient.invalidateQueries({ queryKey: ['crm', 'tickets'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Could not post comment');
    }
  };

  const resetKbForm = () => {
    setEditingKbId(null);
    setKbTitle('');
    setKbSlug('');
    setKbCategory('General');
    setKbBody('');
    setKbPublic(true);
  };

  const saveArticle = async (e) => {
    e.preventDefault();
    if (!kbTitle.trim() || !kbSlug.trim() || !kbBody.trim()) return;
    const payload = {
      title: kbTitle,
      slug: kbSlug,
      category: kbCategory,
      body: kbBody,
      is_public: kbPublic,
    };
    try {
      if (editingKbId) {
        await crmApi.updateKBArticle(editingKbId, payload);
        toast.success('Article updated');
      } else {
        await crmApi.createKBArticle(payload);
        toast.success('Knowledge Base article saved');
      }
      resetKbForm();
      queryClient.invalidateQueries({ queryKey: ['crm', 'kb'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to save article');
    }
  };

  const startEditKb = (a) => {
    setEditingKbId(a.id);
    setKbTitle(a.title);
    setKbSlug(a.slug);
    setKbCategory(a.category);
    setKbBody(a.body);
    setKbPublic(Boolean(a.is_public));
  };

  const deleteKb = async (id) => {
    await crmApi.deleteKBArticle(id);
    toast.success('Article deleted');
    queryClient.invalidateQueries({ queryKey: ['crm', 'kb'] });
  };

  const saveSla = async (e) => {
    e.preventDefault();
    try {
      await crmApi.createSlaPolicy({
        name: slaName || `${slaPriority} SLA`,
        priority: slaPriority,
        first_response_minutes: Number(slaFirstResp) || 60,
        resolution_minutes: Number(slaResolution) || 1440,
      });
      setSlaName('');
      toast.success('SLA policy saved');
      queryClient.invalidateQueries({ queryKey: ['crm', 'sla-policies'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'SLA policy already exists for this priority (or requires manager role)');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Helpdesk &amp; Knowledge Base</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Manage support tickets with replies, internal notes, SLA targets, and client help articles.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'tickets', label: 'Tickets' },
            { id: 'kb', label: 'Knowledge Base' },
            { id: 'sla', label: 'SLA Policies' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold min-h-[38px] border ${
                tab === t.id
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'tickets' && (
        <div className="space-y-4">
          <form
            onSubmit={createTicket}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid sm:grid-cols-3 gap-3"
          >
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ticket subject"
              className="form-input text-xs min-h-[42px] sm:col-span-2"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="form-input text-xs min-h-[42px]"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Issue description (optional)"
              className="form-input text-xs min-h-[42px] sm:col-span-2"
            />
            <button type="submit" className="btn-primary !text-xs min-h-[42px]">
              Create Ticket
            </button>
          </form>

          {/* Search & Filters */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={ticketSearch}
                onChange={(e) => setTicketSearch(e.target.value)}
                placeholder="Search ticket # or subject..."
                className="form-input !pl-9 text-xs min-h-[40px]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="form-input text-xs min-h-[40px] sm:max-w-[160px]"
            >
              <option value="">All Statuses</option>
              <option value="open">Open</option>
              <option value="pending">Pending</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="form-input text-xs min-h-[40px] sm:max-w-[160px]"
            >
              <option value="">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono uppercase">
                <tr>
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 px-3">Subject</th>
                  <th className="py-2 px-3">Priority</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">SLA</th>
                  <th className="py-2 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {tickets.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => setSelectedTicket(t)}
                    className="hover:bg-[var(--bg-primary)]/50 cursor-pointer"
                  >
                    <td className="py-2.5 pr-3 font-mono">{t.ticket_number}</td>
                    <td className="py-2.5 px-3 font-semibold">{t.subject}</td>
                    <td className="py-2.5 px-3 font-mono uppercase">{t.priority}</td>
                    <td className="py-2.5 px-3 font-mono uppercase">{t.status}</td>
                    <td className="py-2.5 px-3 font-mono">
                      {t.sla_breached ? (
                        <span className="text-red-500 font-bold">Breached</span>
                      ) : (
                        <span className="text-emerald-600">On Track</span>
                      )}
                    </td>
                    <td className="py-2.5 pl-3 text-right" onClick={(e) => e.stopPropagation()}>
                      {t.status !== 'resolved' && t.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => resolveTicket(t.id)}
                          className="text-[var(--accent-primary)] font-bold hover:underline"
                        >
                          Resolve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Ticket Detail Drawer */}
          {selectedTicket && (
            <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => setSelectedTicket(null)}>
              <div
                className="w-full max-w-lg bg-[var(--bg-surface)] h-full p-6 overflow-y-auto border-l border-[var(--border-subtle)] space-y-5"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono text-[var(--accent-primary)] font-bold">
                      {selectedTicket.ticket_number}
                    </div>
                    <h2 className="text-lg font-extrabold mt-0.5">{selectedTicket.subject}</h2>
                  </div>
                  <button type="button" onClick={() => setSelectedTicket(null)} className="p-1.5 rounded-lg hover:bg-[var(--bg-primary)]">
                    <XMarkIcon className="w-5 h-5" />
                  </button>
                </div>

                {selectedTicket.description && (
                  <p className="text-xs text-[var(--text-muted)] p-3 rounded-xl bg-[var(--bg-primary)]">
                    {selectedTicket.description}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1 font-semibold">
                    <span>Status</span>
                    <select
                      value={selectedTicket.status}
                      onChange={(e) => updateTicketField(selectedTicket.id, { status: e.target.value })}
                      className="form-input text-xs min-h-[38px]"
                    >
                      <option value="open">Open</option>
                      <option value="pending">Pending</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </label>
                  <label className="space-y-1 font-semibold">
                    <span>Priority</span>
                    <select
                      value={selectedTicket.priority}
                      onChange={(e) => updateTicketField(selectedTicket.id, { priority: e.target.value })}
                      className="form-input text-xs min-h-[38px]"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-2.5">
                  <div className="text-[11px] font-mono font-bold uppercase text-[var(--text-muted)]">
                    Conversation &amp; Internal Notes
                  </div>
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className={`p-3 rounded-xl text-xs space-y-1 border ${
                        c.is_internal
                          ? 'bg-amber-500/10 border-amber-500/30'
                          : 'bg-[var(--bg-primary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
                        <span className="font-bold flex items-center gap-1">
                          {c.is_internal && <LockClosedIcon className="w-3 h-3 text-amber-600" />}
                          {c.author_name} {c.is_internal ? '(Internal Note)' : ''}
                        </span>
                        <span>{new Date(c.created_at).toLocaleString()}</span>
                      </div>
                      <p className="whitespace-pre-line">{c.body}</p>
                    </div>
                  ))}
                  {comments.length === 0 && (
                    <div className="text-xs text-[var(--text-muted)]">No replies yet.</div>
                  )}
                </div>

                <form onSubmit={submitComment} className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                  <textarea
                    rows={3}
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    placeholder={isInternal ? 'Write a private staff-only note...' : 'Write a reply to the customer...'}
                    className="form-input text-xs"
                  />
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isInternal}
                        onChange={(e) => setIsInternal(e.target.checked)}
                      />
                      <span>Internal note (hidden from client)</span>
                    </label>
                    <button type="submit" className="btn-primary !text-xs px-4 min-h-[38px]">
                      {isInternal ? 'Add Note' : 'Send Reply'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'kb' && (
        <div className="space-y-5">
          <form
            onSubmit={saveArticle}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
          >
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                required
                value={kbTitle}
                onChange={(e) => setKbTitle(e.target.value)}
                placeholder="Article title"
                className="form-input text-xs min-h-[42px]"
              />
              <input
                required
                value={kbSlug}
                onChange={(e) => setKbSlug(e.target.value)}
                placeholder="slug (e.g. billing-faq)"
                className="form-input text-xs min-h-[42px]"
              />
              <input
                value={kbCategory}
                onChange={(e) => setKbCategory(e.target.value)}
                placeholder="Category"
                className="form-input text-xs min-h-[42px]"
              />
            </div>
            <textarea
              required
              rows={3}
              value={kbBody}
              onChange={(e) => setKbBody(e.target.value)}
              placeholder="Write article content..."
              className="form-input text-xs"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={kbPublic}
                  onChange={(e) => setKbPublic(e.target.checked)}
                />
                <span>Public (visible in Client Portal)</span>
              </label>
              <div className="flex gap-2">
                {editingKbId && (
                  <button type="button" onClick={resetKbForm} className="btn-secondary !text-xs px-4 min-h-[40px]">
                    Cancel
                  </button>
                )}
                <button type="submit" className="btn-primary !text-xs px-5 min-h-[40px]">
                  {editingKbId ? 'Update Article' : 'Save Article'}
                </button>
              </div>
            </div>
          </form>

          <div className="relative">
            <MagnifyingGlassIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={kbSearch}
              onChange={(e) => setKbSearch(e.target.value)}
              placeholder="Search knowledge base articles..."
              className="form-input !pl-9 text-xs min-h-[40px]"
            />
          </div>

          <div className="space-y-3">
            {articles.map((a) => (
              <div
                key={a.id}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold">{a.title}</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">
                      {a.category} · /{a.slug}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-mono uppercase bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]">
                      {a.is_public ? 'Public' : 'Internal'}
                    </span>
                    <button type="button" onClick={() => startEditKb(a)} className="p-1.5 rounded-lg hover:bg-[var(--bg-primary)]">
                      <PencilSquareIcon className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => deleteKb(a.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-500">
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-muted)] whitespace-pre-line">{a.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'sla' && (
        <div className="space-y-4">
          <form
            onSubmit={saveSla}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid sm:grid-cols-4 gap-3 items-end"
          >
            <label className="space-y-1 text-xs font-semibold">
              <span>Priority</span>
              <select value={slaPriority} onChange={(e) => setSlaPriority(e.target.value)} className="form-input text-xs min-h-[42px]">
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span>First Response (min)</span>
              <input type="number" value={slaFirstResp} onChange={(e) => setSlaFirstResp(e.target.value)} className="form-input text-xs min-h-[42px]" />
            </label>
            <label className="space-y-1 text-xs font-semibold">
              <span>Resolution (min)</span>
              <input type="number" value={slaResolution} onChange={(e) => setSlaResolution(e.target.value)} className="form-input text-xs min-h-[42px]" />
            </label>
            <button type="submit" className="btn-primary !text-xs min-h-[42px]">
              Save SLA Policy
            </button>
          </form>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {slaPolicies.map((p) => (
              <div key={p.id} className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-1">
                <div className="text-xs font-mono font-bold uppercase text-[var(--accent-primary)]">{p.priority}</div>
                <div className="text-xs text-[var(--text-muted)]">First reply: <strong>{p.first_response_minutes} min</strong></div>
                <div className="text-xs text-[var(--text-muted)]">Resolution: <strong>{p.resolution_minutes} min</strong></div>
              </div>
            ))}
            {slaPolicies.length === 0 && (
              <div className="sm:col-span-2 lg:col-span-4 p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)]">
                Using defaults: Urgent 15m/4h · High 30m/8h · Medium 60m/24h · Low 4h/48h.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
