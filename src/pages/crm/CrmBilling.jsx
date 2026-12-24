import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowDownTrayIcon, DocumentTextIcon, PlusIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { CRM_MOTION, TAP_FEEDBACK } from '../../styles/crmMotionTokens';
import CrmPageHeader from '../../components/crm/CrmPageHeader';
import CrmEmptyState from '../../components/crm/CrmEmptyState';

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
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [convertDueDate, setConvertDueDate] = useState(() =>
    new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10)
  );
  const [billingError, setBillingError] = useState('');
  const [quoteForm, setQuoteForm] = useState({
    title: '',
    account: '',
    contact: '',
    deal: '',
    place_of_supply: 'Maharashtra',
    itemName: '',
    sac_code: '998314',
    billing_unit: 'fixed',
    quantity: 1,
    unit_price: '',
    gst_rate: 18,
    requires_signature: true,
    deposit_on_sign_percent: '',
  });
  const [promoCode, setPromoCode] = useState('');
  const [promoType, setPromoType] = useState('percent');
  const [promoValue, setPromoValue] = useState('');

  const quotesQuery = useQuery({ queryKey: ['crm', 'quotes'], queryFn: () => crmApi.listQuotes() });
  const invoicesQuery = useQuery({ queryKey: ['crm', 'invoices'], queryFn: () => crmApi.listInvoices() });
  const promosQuery = useQuery({ queryKey: ['crm', 'promo-codes'], queryFn: () => crmApi.listPromoCodes() });
  const accountsQuery = useQuery({ queryKey: ['crm', 'accounts', 'billing'], queryFn: () => crmApi.listAccounts({}), enabled: showNewQuote });
  const contactsQuery = useQuery({ queryKey: ['crm', 'contacts', 'billing'], queryFn: () => crmApi.listContacts({}), enabled: showNewQuote });
  const dealsQuery = useQuery({ queryKey: ['crm', 'deals', 'billing'], queryFn: () => crmApi.listDeals({}), enabled: showNewQuote });

  const subtotalPreview = Number(quoteForm.quantity || 1) * Number(quoteForm.unit_price || 0);
  const gstPreview = subtotalPreview * (Number(quoteForm.gst_rate || 0) / 100);
  const totalPreview = subtotalPreview + gstPreview;

  const createQuoteMutation = useMutation({
    mutationFn: () =>
      crmApi.createQuote({
        title: quoteForm.title,
        account: quoteForm.account || null,
        contact: quoteForm.contact || null,
        deal: quoteForm.deal || null,
        place_of_supply: quoteForm.place_of_supply || '',
        requires_signature: Boolean(quoteForm.requires_signature),
        deposit_on_sign_percent: quoteForm.deposit_on_sign_percent ? Number(quoteForm.deposit_on_sign_percent) : null,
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
      setBillingError('');
      setShowNewQuote(false);
      queryClient.invalidateQueries({ queryKey: ['crm', 'quotes'] });
    },
    onError: (err) => setBillingError(err?.response?.data?.detail || JSON.stringify(err?.response?.data || 'Failed to create quote')),
  });

  const convertMutation = useMutation({
    mutationFn: () =>
      crmApi.convertQuoteToInvoice(convertModal.id, {
        invoice_type: Number(convertPct) < 100 ? 'milestone_advance' : 'standard',
        percentage: Number(convertPct),
        milestone_label: milestoneLabel,
        due_date: convertDueDate,
      }),
    onSuccess: () => {
      setBillingError('');
      setConvertModal(null);
      setTab('invoices');
      queryClient.invalidateQueries({ queryKey: ['crm', 'invoices'] });
    },
    onError: (err) => setBillingError(err?.response?.data?.detail || JSON.stringify(err?.response?.data || 'Failed to convert quote')),
  });

  const paymentMutation = useMutation({
    mutationFn: () =>
      crmApi.recordInvoicePayment(paymentModal.id, {
        amount: Number(payAmount),
        payment_date: payDate,
        method: payMethod,
      }),
    onSuccess: () => {
      setBillingError('');
      setPaymentModal(null);
      setPayAmount('');
      queryClient.invalidateQueries({ queryKey: ['crm', 'invoices'] });
      queryClient.invalidateQueries({ queryKey: ['crm', 'analytics'] });
    },
    onError: (err) => setBillingError(err?.response?.data?.detail || JSON.stringify(err?.response?.data || 'Failed to record payment')),
  });

  const quotes = quotesQuery.data?.results || quotesQuery.data || [];
  const invoices = invoicesQuery.data?.results || invoicesQuery.data || [];
  const promos = promosQuery.data?.results || promosQuery.data || [];

  const handleCreatePromo = async (e) => {
    e.preventDefault();
    if (!promoCode.trim() || !promoValue) return;
    try {
      await crmApi.createPromoCode({
        code: promoCode.trim().toUpperCase(),
        discount_type: promoType,
        value: Number(promoValue),
      });
      setPromoCode('');
      setPromoValue('');
      queryClient.invalidateQueries({ queryKey: ['crm', 'promo-codes'] });
    } catch (err) {
      setBillingError(err?.response?.data?.detail || 'Could not create promo code');
    }
  };

  const handleDeletePromo = async (id) => {
    await crmApi.deletePromoCode(id);
    queryClient.invalidateQueries({ queryKey: ['crm', 'promo-codes'] });
  };

  return (
    <div className="space-y-6">
      <CrmPageHeader
        title="Agency Quotes & Service Billing"
        subtitle="Non-inventory service proposals (PDF + online client approval) & milestone/retainer invoices"
        actions={
          <motion.button
            type="button"
            {...TAP_FEEDBACK}
            onClick={() => setShowNewQuote(true)}
            className="btn-primary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <PlusIcon className="w-4 h-4" />
            <span>New Quotation</span>
          </motion.button>
        }
      />

      {/* Tabs (always above content & empty state) */}
      <div className="inline-flex p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex-wrap">
        {[
          { id: 'quotes', label: `Quotations (${quotes.length})` },
          { id: 'invoices', label: `Service Invoices (${invoices.length})` },
          { id: 'promos', label: `Promo Codes (${promos.length})` },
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

      {tab === 'promos' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreatePromo}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid sm:grid-cols-4 gap-3"
          >
            <input required value={promoCode} onChange={(e) => setPromoCode(e.target.value)} placeholder="Code (e.g. SAVE10)" className="form-input text-xs min-h-[42px] font-mono uppercase" />
            <select value={promoType} onChange={(e) => setPromoType(e.target.value)} className="form-input text-xs min-h-[42px]">
              <option value="percent">Percentage (%)</option>
              <option value="fixed">Fixed Amount (INR)</option>
            </select>
            <input required type="number" step="0.01" value={promoValue} onChange={(e) => setPromoValue(e.target.value)} placeholder="Value" className="form-input text-xs min-h-[42px]" />
            <button type="submit" className="btn-primary !text-xs min-h-[42px]">Create Promo</button>
          </form>
          <div className="space-y-2.5">
            {promos.map((p) => (
              <div key={p.id} className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono font-bold text-sm">{p.code}</span>
                  <span className="ml-2 text-[var(--text-muted)]">
                    {p.discount_type === 'percent' ? `${p.value}% off` : `INR ${p.value} off`} · Used {p.used_count}x
                  </span>
                </div>
                <button type="button" onClick={() => handleDeletePromo(p.id)} className="text-red-500 font-bold hover:underline">
                  Delete
                </button>
              </div>
            ))}
            {promos.length === 0 && (
              <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)]">
                No promo codes yet. Create one above for client invoice checkout.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'quotes' && quotes.length === 0 && !quotesQuery.isLoading && (
        <CrmEmptyState
          icon={DocumentTextIcon}
          title="No agency quotations yet"
          description="Create GST-compliant service proposals with e-signature links, PDF export, and automatic deposit invoicing."
          primaryLabel="Create First Quotation"
          onPrimaryAction={() => setShowNewQuote(true)}
          secondaryLabel="Link to Deals Pipeline"
          secondaryTo="/crm/deals"
        />
      )}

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
      ) : tab === 'invoices' ? (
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
      ) : null}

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
            {billingError && <div className="p-2.5 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger-text)] text-xs">{billingError}</div>}
            <div>
              <label className="form-label">Proposal Title *</label>
              <input required className="form-input min-h-[44px]" value={quoteForm.title} onChange={(e) => setQuoteForm({ ...quoteForm, title: e.target.value })} placeholder="e.g. Q1 Retainer / Interior BOQ" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="form-label">Account</label>
                <select className="form-input min-h-[40px] text-xs" value={quoteForm.account} onChange={(e) => setQuoteForm({ ...quoteForm, account: e.target.value })}>
                  <option value="">-- Optional --</option>
                  {(accountsQuery.data?.results || accountsQuery.data || []).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Contact</label>
                <select className="form-input min-h-[40px] text-xs" value={quoteForm.contact} onChange={(e) => setQuoteForm({ ...quoteForm, contact: e.target.value })}>
                  <option value="">-- Optional --</option>
                  {(contactsQuery.data?.results || contactsQuery.data || []).map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Place of Supply</label>
                <input className="form-input min-h-[40px] text-xs" value={quoteForm.place_of_supply} onChange={(e) => setQuoteForm({ ...quoteForm, place_of_supply: e.target.value })} placeholder="State" />
              </div>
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
                <input type="number" min="0" required className="form-input min-h-[44px]" value={quoteForm.unit_price} onChange={(e) => setQuoteForm({ ...quoteForm, unit_price: e.target.value })} />
              </div>
              <div>
                <label className="form-label">Qty &amp; SAC Code</label>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" min="1" className="form-input min-h-[40px] text-xs" value={quoteForm.quantity} onChange={(e) => setQuoteForm({ ...quoteForm, quantity: e.target.value })} />
                  <input className="form-input min-h-[40px] text-xs" value={quoteForm.sac_code} onChange={(e) => setQuoteForm({ ...quoteForm, sac_code: e.target.value })} placeholder="998314" />
                </div>
              </div>
              <div>
                <label className="form-label">GST Rate (%)</label>
                <select className="form-input min-h-[40px] text-xs" value={quoteForm.gst_rate} onChange={(e) => setQuoteForm({ ...quoteForm, gst_rate: e.target.value })}>
                  <option value="0">0% Exempt</option>
                  <option value="5">5% GST</option>
                  <option value="12">12% GST</option>
                  <option value="18">18% GST</option>
                  <option value="28">28% GST</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[var(--bg-primary)]/60 border border-[var(--border-subtle)] text-xs">
              <label className="flex items-center gap-2 cursor-pointer font-semibold">
                <input
                  type="checkbox"
                  checked={Boolean(quoteForm.requires_signature)}
                  onChange={(e) => setQuoteForm({ ...quoteForm, requires_signature: e.target.checked })}
                />
                <span>Require E-Signature on /q/:token</span>
              </label>
              <label className="flex items-center justify-between gap-2 font-semibold">
                <span className="text-[var(--text-muted)]">Deposit on Sign %</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  placeholder="e.g. 50"
                  className="form-input min-h-[36px] text-xs w-24"
                  value={quoteForm.deposit_on_sign_percent}
                  onChange={(e) => setQuoteForm({ ...quoteForm, deposit_on_sign_percent: e.target.value })}
                />
              </label>
            </div>
            <div className="p-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)]">Subtotal {formatInr(subtotalPreview)} + GST {formatInr(gstPreview)}</span>
              <span className="font-mono font-bold text-[var(--text-primary)]">Total: {formatInr(totalPreview)}</span>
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
            <div>
              <label className="form-label">Due Date</label>
              <input type="date" required className="form-input min-h-[44px] text-xs" value={convertDueDate} onChange={(e) => setConvertDueDate(e.target.value)} />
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
              <label className="form-label">Payment Date</label>
              <input type="date" required className="form-input min-h-[44px] text-xs" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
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
