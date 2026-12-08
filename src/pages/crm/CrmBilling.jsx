import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowDownTrayIcon, DocumentTextIcon, PlusIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { CRM_MOTION, TAP_FEEDBACK } from '../../styles/crmMotionTokens';

function formatInr(val) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(val || 0));
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function CrmBilling() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('quotes');
  const [showNewQuote, setShowNewQuote] = useState(false);
  const [convertModal, setConvertModal] = useState(null);
  const [convertPct, setConvertPct] = useState('30');
  const [milestoneLabel, setMilestoneLabel] = useState('30% Booking Advance');
  const [paymentModal, setPaymentModal] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('upi');
  const [quoteForm, setQuoteForm] = useState({
    title: '',
    itemName: '',
    sac_code: '9983',
    billing_unit: 'fixed',
    quantity: 1,
    unit_price: '',
    gst_rate: 18,
  });

  const quotesQuery = useQuery({ queryKey: ['crm', 'quotes'], queryFn: () => crmApi.listQuotes() });
  const invoicesQuery = useQuery({ queryKey: ['crm', 'invoices'], queryFn: () => crmApi.listInvoices() });

  const createQuoteMutation = useMutation({
    mutationFn: () =>
      crmApi.createQuote({
        title: quoteForm.title,
        items: [
          {
            name: quoteForm.itemName,
            sac_code: quoteForm.sac_code,
            billing_unit: quoteForm.billing_unit,
            quantity: Number(quoteForm.quantity || 1),
            unit_price: Number(quoteForm.unit_price || 0),
            gst_rate: Number(quoteForm.gst_rate || 18),
          },
        ],
      }),
    onSuccess: () => {
      setShowNewQuote(false);
      queryClient.invalidateQueries({ queryKey: ['crm', 'quotes'] });
    },
  });

  const convertMutation = useMutation({
    mutationFn: () =>
      crmApi.convertQuoteToInvoice(convertModal.id, {
        invoice_type: Number(convertPct) < 100 ? 'milestone_advance' : 'standard',
        percentage: Number(convertPct),
        milestone_label: milestoneLabel,
      }),
    onSuccess: () => {
      setConvertModal(null);
      setTab('invoices');
      queryClient.invalidateQueries({ queryKey: ['crm', 'invoices'] });
    },
  });

  const paymentMutation = useMutation({
    mutationFn: () =>
      crmApi.recordInvoicePayment(paymentModal.id, {
        amount: Number(payAmount),
        method: payMethod,
      }),
    onSuccess: () => {
      setPaymentModal(null);
      setPayAmount('');
      queryClient.invalidateQueries({ queryKey: ['crm', 'invoices'] });
    },
  });

  const quotes = quotesQuery.data?.results || quotesQuery.data || [];
  const invoices = invoicesQuery.data?.results || invoicesQuery.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-[var(--text-primary)] text-[clamp(1.25rem,2.2vw,1.875rem)]">
            Agency Quotes &amp; Service Billing
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Non-inventory service proposals (PDF + online client approval) &amp; milestone/retainer invoices
          </p>
        </div>
        <motion.button
          type="button"
          {...TAP_FEEDBACK}
          onClick={() => setShowNewQuote(true)}
          className="btn-primary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <PlusIcon className="w-4 h-4" />
          <span>New Quotation</span>
        </motion.button>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        {[
          { id: 'quotes', label: `Quotations (${quotes.length})` },
          { id: 'invoices', label: `Service Invoices (${invoices.length})` },
        ].map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer ${
                active ? 'text-[var(--text-on-accent)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {active && (
                <motion.span layoutId="crm-bill-tab" transition={CRM_MOTION.springResponsive} className="absolute inset-0 rounded-lg bg-[var(--accent-primary)]" />
              )}
              <span className="relative z-10">{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'quotes' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {quotes.map((q) => (
            <div key={q.id} className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">{q.quote_number}</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                  {q.status}
                </span>
              </div>
              <div className="font-display text-sm font-bold">{q.title}</div>
              <div className="font-mono font-bold text-base">{formatInr(q.total_amount)}</div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    const blob = await crmApi.getQuotePdfBlob(q.id);
                    downloadBlob(blob, `${q.quote_number}.pdf`);
                  }}
                  className="btn-secondary !text-xs !py-2 px-3 min-h-[40px] inline-flex items-center gap-1.5"
                >
                  <ArrowDownTrayIcon className="w-4 h-4" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/q/${q.public_token}`)}
                  className="btn-secondary !text-xs !py-2 px-3 min-h-[40px]"
                >
                  Copy Approval Link
                </button>
                <button
                  type="button"
                  onClick={() => setConvertModal(q)}
                  className="btn-primary !text-xs !py-2 px-3 min-h-[40px]"
                >
                  Convert to Invoice
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {invoices.map((inv) => (
            <div key={inv.id} className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <DocumentTextIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                  <span className="font-mono text-xs font-bold">{inv.invoice_number}</span>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                  {inv.status}
                </span>
              </div>
              {inv.milestone_label && <div className="text-xs font-semibold text-[var(--accent-primary)]">{inv.milestone_label}</div>}
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-mono font-bold text-base">{formatInr(inv.total_amount)}</span>
                <span className="text-[var(--text-muted)]">Balance: <strong className="font-mono text-[var(--text-primary)]">{formatInr(inv.balance_due)}</strong></span>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={async () => {
                    const blob = await crmApi.getInvoicePdfBlob(inv.id);
                    downloadBlob(blob, `${inv.invoice_number}.pdf`);
                  }}
                  className="btn-secondary !text-xs !py-2 px-3 min-h-[40px] inline-flex items-center gap-1.5"
                >
                  <ArrowDownTrayIcon className="w-4 h-4" />
                  <span>PDF</span>
                </button>
                {Number(inv.balance_due) > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentModal(inv);
                      setPayAmount(String(inv.balance_due));
                    }}
                    className="btn-primary !text-xs !py-2 px-3 min-h-[40px]"
                  >
                    Record Payment
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* New Quote Modal */}
      {showNewQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createQuoteMutation.mutate();
            }}
            className="w-full max-w-lg p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
          >
            <h2 className="font-display text-lg font-bold">New Agency Quotation</h2>
            <div>
              <label className="form-label">Proposal Title *</label>
              <input required className="form-input min-h-[44px]" value={quoteForm.title} onChange={(e) => setQuoteForm({ ...quoteForm, title: e.target.value })} placeholder="e.g. Q1 Retainer / Interior BOQ" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="form-label">Service / Line Item *</label>
                <input required className="form-input min-h-[44px]" value={quoteForm.itemName} onChange={(e) => setQuoteForm({ ...quoteForm, itemName: e.target.value })} />
              </div>
              <div>
                <label className="form-label">Billing Unit</label>
                <select className="form-input min-h-[44px] text-xs" value={quoteForm.billing_unit} onChange={(e) => setQuoteForm({ ...quoteForm, billing_unit: e.target.value })}>
                  <option value="fixed">Fixed Fee</option>
                  <option value="monthly_retainer">Monthly Retainer</option>
                  <option value="milestone">Milestone</option>
                  <option value="hourly">Hourly</option>
                  <option value="sq_ft">Per Sq. Ft.</option>
                </select>
              </div>
              <div>
                <label className="form-label">Rate (INR) *</label>
                <input type="number" required className="form-input min-h-[44px]" value={quoteForm.unit_price} onChange={(e) => setQuoteForm({ ...quoteForm, unit_price: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNewQuote(false)} className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]">Cancel</button>
              <button type="submit" disabled={createQuoteMutation.isPending} className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]">Create Quote</button>
            </div>
          </form>
        </div>
      )}

      {/* Convert to Milestone Invoice Modal */}
      {convertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
            <h2 className="font-display text-lg font-bold">Convert {convertModal.quote_number} to Invoice</h2>
            <div>
              <label className="form-label">Milestone % (1–100)</label>
              <input type="number" min="1" max="100" className="form-input min-h-[44px]" value={convertPct} onChange={(e) => setConvertPct(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Milestone Label</label>
              <input className="form-input min-h-[44px]" value={milestoneLabel} onChange={(e) => setMilestoneLabel(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConvertModal(null)} className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]">Cancel</button>
              <button type="button" disabled={convertMutation.isPending} onClick={() => convertMutation.mutate()} className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]">Generate Invoice</button>
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
            <h2 className="font-display text-lg font-bold">Record Payment — {paymentModal.invoice_number}</h2>
            <div>
              <label className="form-label">Amount (INR)</label>
              <input type="number" className="form-input min-h-[44px]" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            </div>
            <div>
              <label className="form-label">Method</label>
              <select className="form-input min-h-[44px] text-xs" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cashfree">Cashfree</option>
                <option value="card">Card</option>
                <option value="cheque">Cheque</option>
                <option value="cash">Cash</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPaymentModal(null)} className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]">Cancel</button>
              <button type="button" disabled={paymentMutation.isPending} onClick={() => paymentMutation.mutate()} className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]">Save Payment</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
