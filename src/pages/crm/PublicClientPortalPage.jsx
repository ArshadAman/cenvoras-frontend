import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircleIcon, DocumentTextIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

const STORAGE_PREFIX = 'cenvora_portal_token_';

export default function PublicClientPortalPage() {
  const { slug } = useParams();
  const queryClient = useQueryClient();
  const [token, setToken] = useState(() => localStorage.getItem(STORAGE_PREFIX + slug) || '');
  const [channel, setChannel] = useState('email');
  const [destination, setDestination] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [authError, setAuthError] = useState('');
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState('proposals');
  const [promoInputs, setPromoInputs] = useState({});
  const [checkoutInfo, setCheckoutInfo] = useState({});
  const [commentMap, setCommentMap] = useState({});
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketDesc, setTicketDesc] = useState('');
  const [ticketPriority, setTicketPriority] = useState('medium');
  const [ticketReplies, setTicketReplies] = useState({});
  const [kbQuery, setKbQuery] = useState('');

  const summaryQuery = useQuery({
    queryKey: ['crm', 'portal-summary', slug, token],
    queryFn: () => crmApi.getPortalSummary(slug, token),
    enabled: Boolean(token),
    retry: false,
  });

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setBusy(true);
    setAuthError('');
    try {
      await crmApi.requestPortalOtp(slug, channel, destination);
      setOtpSent(true);
    } catch (err) {
      setAuthError(err?.response?.data?.detail || 'Could not send code.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setBusy(true);
    setAuthError('');
    try {
      const res = await crmApi.verifyPortalOtp(slug, destination, otpCode);
      localStorage.setItem(STORAGE_PREFIX + slug, res.portal_token);
      setToken(res.portal_token);
    } catch (err) {
      setAuthError(err?.response?.data?.detail || 'Invalid or expired code.');
    } finally {
      setBusy(false);
    }
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_PREFIX + slug);
    setToken('');
    setOtpSent(false);
    setOtpCode('');
  };

  if (!token || summaryQuery.isError) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex items-center justify-center p-4">
        <div className="w-full max-w-md p-6 sm:p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl space-y-5">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--accent-primary)] font-bold">
            <LockClosedIcon className="w-4 h-4" />
            <span>Client Portal</span>
          </div>
          <h1 className="font-display text-2xl font-extrabold">Sign in with a one-time code</h1>
          <p className="text-xs text-[var(--text-muted)]">
            No password needed. Enter your email or WhatsApp number to view proposals, approvals, and
            invoices.
          </p>

          {authError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500">
              {authError}
            </div>
          )}

          {!otpSent ? (
            <form onSubmit={handleRequestOtp} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                {['email', 'whatsapp'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setChannel(c)}
                    className={`py-2.5 rounded-xl text-xs font-bold border min-h-[44px] capitalize ${
                      channel === c
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <input
                required
                type={channel === 'email' ? 'email' : 'tel'}
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder={channel === 'email' ? 'you@company.com' : '+91 98765 43210'}
                className="form-input text-xs min-h-[44px]"
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-primary w-full !text-xs !py-3 min-h-[44px]"
              >
                {busy ? 'Sending...' : 'Send 6-digit Code'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <input
                required
                inputMode="numeric"
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="Enter 6-digit OTP"
                className="form-input text-center text-lg font-mono tracking-widest min-h-[44px]"
              />
              <button
                type="submit"
                disabled={busy}
                className="btn-primary w-full !text-xs !py-3 min-h-[44px]"
              >
                {busy ? 'Verifying...' : 'Enter Portal'}
              </button>
              <button
                type="button"
                onClick={() => setOtpSent(false)}
                className="w-full text-xs text-[var(--text-muted)] underline"
              >
                Use a different email/number
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (summaryQuery.isLoading) return <Loader />;
  const data = summaryQuery.data;
  const branding = data.branding || {};
  const sections = data.visible_sections || {};

  const tabs = [
    (sections.proposals || sections.contracts) && { id: 'proposals', label: 'Proposals' },
    sections.approvals && { id: 'approvals', label: 'Approvals' },
    sections.invoices && { id: 'invoices', label: 'Invoices' },
    (sections.tasks || sections.meetings) && { id: 'tasks', label: 'Schedule' },
    { id: 'support', label: 'Help & Tickets' },
  ].filter(Boolean);

  const handleSubmitTicket = async (e) => {
    e.preventDefault();
    if (!ticketSubject.trim()) return;
    await crmApi.createPortalTicket(slug, token, {
      subject: ticketSubject.trim(),
      description: ticketDesc.trim(),
      priority: ticketPriority,
    });
    setTicketSubject('');
    setTicketDesc('');
    queryClient.invalidateQueries({ queryKey: ['crm', 'portal-summary', slug, token] });
  };

  const handleTicketReply = async (ticketId) => {
    const body = (ticketReplies[ticketId] || '').trim();
    if (!body) return;
    await crmApi.replyPortalTicket(slug, token, ticketId, body);
    setTicketReplies((prev) => ({ ...prev, [ticketId]: '' }));
    queryClient.invalidateQueries({ queryKey: ['crm', 'portal-summary', slug, token] });
  };

  const handleDecide = async (approvalId, status) => {
    await crmApi.decidePortalApproval(
      slug,
      token,
      approvalId,
      status,
      commentMap[approvalId] || ''
    );
    queryClient.invalidateQueries({ queryKey: ['crm', 'portal-summary', slug, token] });
  };

  const handleApplyPromo = async (invoiceId) => {
    const code = promoInputs[invoiceId] || '';
    if (!code) return;
    await crmApi.applyInvoicePromo(invoiceId, code);
    queryClient.invalidateQueries({ queryKey: ['crm', 'portal-summary', slug, token] });
  };

  const handleCheckout = async (invoiceId) => {
    const res = await crmApi.checkoutPublicInvoice(invoiceId, 0);
    setCheckoutInfo((prev) => ({ ...prev, [invoiceId]: res }));
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="p-6 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono font-bold uppercase text-[var(--accent-primary)]">
              {branding.brand_name || slug}
            </div>
            <h1 className="font-display text-2xl font-extrabold mt-0.5">
              Welcome, {data.contact?.name || 'Client'}
            </h1>
            {branding.welcome_message && (
              <p className="text-xs text-[var(--text-muted)] mt-1">{branding.welcome_message}</p>
            )}
          </div>
          <button type="button" onClick={logout} className="btn-secondary !text-xs min-h-[40px] px-4">
            Sign out
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold min-h-[40px] border transition ${
                activeTab === t.id
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'proposals' && (
          <div className="space-y-3">
            {(data.proposals || []).map((p) => (
              <div
                key={p.id}
                className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-mono text-[var(--text-muted)]">{p.quote_number}</div>
                  <div className="text-sm font-bold flex items-center gap-2">
                    <DocumentTextIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>{p.title}</span>
                  </div>
                  <div className="text-xs font-mono mt-1">
                    INR {Number(p.total_amount).toLocaleString('en-IN')} ·{' '}
                    <span className="uppercase">{p.status}</span>
                  </div>
                </div>
                <Link
                  to={`/q/${p.public_token}`}
                  className="btn-primary !text-xs !py-2.5 px-5 min-h-[40px] inline-flex items-center justify-center"
                >
                  {p.status === 'accepted' ? 'View Signed' : 'Review & Sign'}
                </Link>
              </div>
            ))}
            {(data.proposals || []).length === 0 && (
              <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)]">
                No proposals shared yet.
              </div>
            )}
          </div>
        )}

        {activeTab === 'approvals' && (
          <div className="space-y-3">
            {(data.approvals || []).map((a) => (
              <div
                key={a.id}
                className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold">{a.title}</div>
                    {a.description && (
                      <p className="text-xs text-[var(--text-muted)] mt-1">{a.description}</p>
                    )}
                    {(a.file_url || a.external_url) && (
                      <a
                        href={a.file_url || a.external_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-xs font-semibold text-[var(--accent-primary)] underline mt-2"
                      >
                        Open deliverable
                      </a>
                    )}
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-mono uppercase bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]">
                    {a.status}
                  </span>
                </div>
                {a.status === 'pending' && (
                  <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                    <input
                      value={commentMap[a.id] || ''}
                      onChange={(e) => setCommentMap((prev) => ({ ...prev, [a.id]: e.target.value }))}
                      placeholder="Add feedback or approval note..."
                      className="form-input text-xs min-h-[40px]"
                    />
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => handleDecide(a.id, 'changes_requested')}
                        className="btn-secondary !text-xs min-h-[40px] px-4"
                      >
                        Request Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDecide(a.id, 'approved')}
                        className="btn-primary !text-xs min-h-[40px] px-4 inline-flex items-center gap-1"
                      >
                        <CheckCircleIcon className="w-4 h-4" />
                        <span>Approve</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'invoices' && (
          <div className="space-y-3">
            {(data.invoices || []).map((inv) => {
              const info = checkoutInfo[inv.id];
              return (
                <div
                  key={inv.id}
                  className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-mono text-[var(--text-muted)]">
                        {inv.invoice_number} {inv.milestone_label ? `· ${inv.milestone_label}` : ''}
                      </div>
                      <div className="text-sm font-bold font-mono mt-0.5">
                        Balance: INR {Number(inv.balance_due).toLocaleString('en-IN')} /{' '}
                        {Number(inv.total_amount).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-mono uppercase bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] self-start">
                      {inv.status}
                    </span>
                  </div>
                  {inv.status !== 'paid' && inv.status !== 'void' && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      <input
                        value={promoInputs[inv.id] || ''}
                        onChange={(e) =>
                          setPromoInputs((prev) => ({ ...prev, [inv.id]: e.target.value }))
                        }
                        placeholder="Promo code"
                        className="form-input text-xs min-h-[40px] sm:max-w-[180px]"
                      />
                      <button
                        type="button"
                        onClick={() => handleApplyPromo(inv.id)}
                        className="btn-secondary !text-xs min-h-[40px] px-4"
                      >
                        Apply
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCheckout(inv.id)}
                        className="btn-primary !text-xs min-h-[40px] px-5 sm:ml-auto"
                      >
                        Pay Now
                      </button>
                    </div>
                  )}
                  {info?.upi_qr_payload && (
                    <div className="p-3 rounded-xl bg-[var(--bg-primary)] text-xs space-y-1">
                      <div className="font-bold">Pay via UPI app</div>
                      <a
                        href={info.upi_qr_payload}
                        className="text-[var(--accent-primary)] font-mono underline break-all"
                      >
                        {info.upi_qr_payload}
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'tasks' && (
          <div className="space-y-2.5">
            {(data.tasks || []).map((t) => (
              <div
                key={t.id}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between text-xs"
              >
                <span className="font-semibold">{t.title}</span>
                <span className="font-mono text-[var(--text-muted)] uppercase">{t.status}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'support' && (
          <div className="space-y-5">
            <form
              onSubmit={handleSubmitTicket}
              className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
            >
              <div className="text-sm font-bold">Submit a Support Ticket</div>
              <div className="grid sm:grid-cols-3 gap-2">
                <input
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="How can we help?"
                  className="form-input text-xs min-h-[40px] sm:col-span-2"
                />
                <select
                  value={ticketPriority}
                  onChange={(e) => setTicketPriority(e.target.value)}
                  className="form-input text-xs min-h-[40px]"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <textarea
                rows={2}
                value={ticketDesc}
                onChange={(e) => setTicketDesc(e.target.value)}
                placeholder="Describe your issue..."
                className="form-input text-xs"
              />
              <div className="flex justify-end">
                <button type="submit" className="btn-primary !text-xs px-5 min-h-[40px]">
                  Submit Ticket
                </button>
              </div>
            </form>

            <div className="space-y-3">
              <div className="text-xs font-mono font-bold uppercase text-[var(--text-muted)]">My Tickets</div>
              {(data.tickets || []).map((t) => (
                <div key={t.id} className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">{t.ticket_number}</div>
                      <div className="text-sm font-bold">{t.subject}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-mono uppercase bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]">
                      {t.status}
                    </span>
                  </div>
                  {(t.comments || []).length > 0 && (
                    <div className="space-y-1.5">
                      {t.comments.map((c) => (
                        <div key={c.id} className="p-2.5 rounded-xl bg-[var(--bg-primary)] text-xs">
                          <div className="text-[10px] font-mono text-[var(--text-muted)] font-bold">{c.author}</div>
                          <p className="mt-0.5 whitespace-pre-line">{c.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      value={ticketReplies[t.id] || ''}
                      onChange={(e) => setTicketReplies((prev) => ({ ...prev, [t.id]: e.target.value }))}
                      placeholder="Reply to this ticket..."
                      className="form-input text-xs min-h-[38px]"
                    />
                    <button type="button" onClick={() => handleTicketReply(t.id)} className="btn-secondary !text-xs px-4 min-h-[38px]">
                      Send
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {(data.kb_articles || []).length > 0 && (
              <div className="space-y-3">
                <div className="text-xs font-mono font-bold uppercase text-[var(--text-muted)]">Help Articles</div>
                <input
                  value={kbQuery}
                  onChange={(e) => setKbQuery(e.target.value)}
                  placeholder="Search help articles..."
                  className="form-input text-xs min-h-[40px]"
                />
                {(data.kb_articles || [])
                  .filter((a) => {
                    const q = kbQuery.trim().toLowerCase();
                    if (!q) return true;
                    return a.title.toLowerCase().includes(q) || a.body.toLowerCase().includes(q) || a.category.toLowerCase().includes(q);
                  })
                  .map((a) => (
                    <div key={a.id} className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-1">
                      <div className="text-sm font-bold">{a.title}</div>
                      <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">{a.category}</div>
                      <p className="text-xs text-[var(--text-muted)] whitespace-pre-line pt-1">{a.body}</p>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
