import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function CrmHelpdeskPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('tickets');

  // Ticket form
  const [subject, setSubject] = useState('');
  const [priority, setPriority] = useState('medium');
  const [description, setDescription] = useState('');

  // KB form
  const [kbTitle, setKbTitle] = useState('');
  const [kbSlug, setKbSlug] = useState('');
  const [kbCategory, setKbCategory] = useState('General');
  const [kbBody, setKbBody] = useState('');
  const [kbPublic, setKbPublic] = useState(true);

  const ticketsQuery = useQuery({
    queryKey: ['crm', 'tickets'],
    queryFn: () => crmApi.listTickets(),
  });
  const kbQuery = useQuery({
    queryKey: ['crm', 'kb'],
    queryFn: () => crmApi.listKBArticles(),
  });

  if (ticketsQuery.isLoading) return <Loader />;
  const tickets = ticketsQuery.data?.results || ticketsQuery.data || [];
  const articles = kbQuery.data?.results || kbQuery.data || [];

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
    queryClient.invalidateQueries({ queryKey: ['crm', 'tickets'] });
  };

  const createArticle = async (e) => {
    e.preventDefault();
    if (!kbTitle.trim() || !kbSlug.trim() || !kbBody.trim()) return;
    try {
      await crmApi.createKBArticle({
        title: kbTitle,
        slug: kbSlug,
        category: kbCategory,
        body: kbBody,
        is_public: kbPublic,
      });
      setKbTitle('');
      setKbSlug('');
      setKbBody('');
      toast.success('Knowledge Base article saved');
      queryClient.invalidateQueries({ queryKey: ['crm', 'kb'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Failed to save article');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Helpdesk &amp; Knowledge Base</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Manage support tickets with SLA deadlines and searchable client help articles.
          </p>
        </div>
        <div className="flex gap-2">
          {['tickets', 'kb'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-full text-xs font-bold min-h-[38px] border capitalize ${
                tab === t
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
              }`}
            >
              {t === 'kb' ? 'Knowledge Base' : 'Tickets'}
            </button>
          ))}
        </div>
      </div>

      {tab === 'tickets' && (
        <div className="space-y-5">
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
                  <tr key={t.id}>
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
                    <td className="py-2.5 pl-3 text-right">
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
        </div>
      )}

      {tab === 'kb' && (
        <div className="space-y-5">
          <form
            onSubmit={createArticle}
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
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={kbPublic}
                  onChange={(e) => setKbPublic(e.target.checked)}
                />
                <span>Public (visible in Client Portal)</span>
              </label>
              <button type="submit" className="btn-primary !text-xs px-5 min-h-[42px]">
                Save Article
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {articles.map((a) => (
              <div
                key={a.id}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-start justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold">{a.title}</div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    {a.category} · /{a.slug}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-mono uppercase bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]">
                  {a.is_public ? 'Public' : 'Internal'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
