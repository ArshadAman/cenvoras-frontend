import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function PublicQuotePage() {
  const { token } = useParams();
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const quoteQuery = useQuery({
    queryKey: ['crm', 'public-quote', token],
    queryFn: () => crmApi.getPublicQuote(token),
  });

  if (quoteQuery.isLoading) return <Loader />;
  if (quoteQuery.isError || !quoteQuery.data) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm">
          Proposal link not found or expired.
        </div>
      </div>
    );
  }

  const q = quoteQuery.data;

  const respond = async (action) => {
    setSubmitting(true);
    try {
      await crmApi.respondPublicQuote(token, action, note);
      queryClient.invalidateQueries({ queryKey: ['crm', 'public-quote', token] });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] p-4 sm:p-8">
      <div className="max-w-3xl mx-auto p-6 sm:p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div>
            <div className="text-xs font-mono text-[var(--accent-primary)] font-bold uppercase">{q.business_name}</div>
            <h1 className="font-display text-2xl font-extrabold mt-1">{q.title}</h1>
            <div className="text-xs text-[var(--text-muted)] mt-1">
              {q.quote_number} · Prepared for <strong>{q.client_name || 'Client'}</strong>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] self-start">
            {q.status}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono uppercase">
              <tr>
                <th className="py-2.5 pr-3">Service</th>
                <th className="py-2.5 px-3">SAC</th>
                <th className="py-2.5 px-3 text-right">Qty</th>
                <th className="py-2.5 px-3 text-right">Rate</th>
                <th className="py-2.5 pl-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {(q.items || []).map((item) => (
                <tr key={item.id}>
                  <td className="py-3 pr-3 font-semibold">{item.name}</td>
                  <td className="py-3 px-3 font-mono text-[var(--text-muted)]">{item.sac_code}</td>
                  <td className="py-3 px-3 text-right font-mono">{item.quantity}</td>
                  <td className="py-3 px-3 text-right font-mono">{q.currency} {Number(item.unit_price).toLocaleString('en-IN')}</td>
                  <td className="py-3 pl-3 text-right font-mono font-bold">{q.currency} {Number(item.line_total).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="max-w-xs ml-auto space-y-1.5 text-xs">
          <div className="flex justify-between"><span>Subtotal</span><span className="font-mono">{q.currency} {Number(q.subtotal).toLocaleString('en-IN')}</span></div>
          <div className="flex justify-between"><span>GST</span><span className="font-mono">{q.currency} {Number(q.tax_total).toLocaleString('en-IN')}</span></div>
          <div className="flex justify-between text-base font-extrabold pt-2 border-t border-[var(--border-subtle)]">
            <span>Total</span>
            <span className="font-mono">{q.currency} {Number(q.total_amount).toLocaleString('en-IN')}</span>
          </div>
        </div>

        {q.status !== 'accepted' && q.status !== 'rejected' && (
          <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3">
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional comments or requested changes..."
              className="form-input text-xs"
            />
            <div className="flex flex-col sm:flex-row gap-3 justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => respond('reject')}
                className="btn-secondary !text-xs !py-3 px-5 min-h-[44px] inline-flex items-center justify-center gap-1.5"
              >
                <XCircleIcon className="w-4 h-4" />
                <span>Request Changes</span>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => respond('accept')}
                className="btn-primary !text-xs !py-3 px-6 min-h-[44px] inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircleIcon className="w-4 h-4" />
                <span>Accept Proposal</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
