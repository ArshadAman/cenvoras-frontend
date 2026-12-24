import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircleIcon, LockClosedIcon, XCircleIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function PublicQuotePage() {
  const { token } = useParams();
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Interactive package & add-on selection
  const [selectedPackageId, setSelectedPackageId] = useState(null);
  const [selectedAddonIds, setSelectedAddonIds] = useState([]);
  const [liveTotals, setLiveTotals] = useState(null);

  // E-signature state
  const [signerName, setSignerName] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [signatureData, setSignatureData] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [signedResult, setSignedResult] = useState(null);

  const quoteQuery = useQuery({
    queryKey: ['crm', 'public-quote', token],
    queryFn: () => crmApi.getPublicQuote(token),
  });

  const q = quoteQuery.data;
  const packages = Array.isArray(q?.packages_json)
    ? q.packages_json.filter((p) => (p.kind || 'package') === 'package')
    : [];
  const addons = Array.isArray(q?.packages_json)
    ? q.packages_json.filter((p) => p.kind === 'addon')
    : [];
  const sections = Array.isArray(q?.sections_json) ? q.sections_json : [];

  useEffect(() => {
    if (!q || packages.length === 0) return;
    if (!selectedPackageId) {
      setSelectedPackageId(packages[0].id);
    }
  }, [q, packages.length, selectedPackageId]);

  useEffect(() => {
    if (!q || (!selectedPackageId && selectedAddonIds.length === 0)) return;
    let active = true;
    crmApi
      .previewPublicQuoteTotal(token, selectedPackageId, selectedAddonIds)
      .then((res) => {
        if (active) setLiveTotals(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token, q, selectedPackageId, selectedAddonIds]);

  if (quoteQuery.isLoading) return <Loader />;
  if (quoteQuery.isError || !q) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm">
          Proposal link not found or expired.
        </div>
      </div>
    );
  }

  const toggleAddon = (id) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const respond = async (action) => {
    setSubmitting(true);
    setErrorMsg('');
    try {
      await crmApi.respondPublicQuote(token, action, note);
      queryClient.invalidateQueries({ queryKey: ['crm', 'public-quote', token] });
    } catch (err) {
      setErrorMsg(err?.response?.data?.detail || 'Could not submit response.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSign = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await crmApi.signPublicQuote(token, {
        signer_name: signerName,
        signer_email: signerEmail,
        signature_type: 'typed',
        signature_data: signatureData || signerName,
        consent_accepted: consentAccepted,
        selected_package_id: selectedPackageId,
        selected_addon_ids: selectedAddonIds,
      });
      setSignedResult(res);
      queryClient.invalidateQueries({ queryKey: ['crm', 'public-quote', token] });
    } catch (err) {
      setErrorMsg(err?.response?.data?.detail || 'Signature submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const shownSubtotal = liveTotals ? liveTotals.subtotal : q.subtotal;
  const shownTax = liveTotals ? liveTotals.tax_total : q.tax_total;
  const shownTotal = liveTotals ? liveTotals.total_amount : q.total_amount;

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] p-4 sm:p-8">
      <div className="max-w-3xl mx-auto p-6 sm:p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
          <div>
            <div className="text-xs font-mono text-[var(--accent-primary)] font-bold uppercase">
              {q.business_name}
            </div>
            <h1 className="font-display text-2xl font-extrabold mt-1">{q.title}</h1>
            <div className="text-xs text-[var(--text-muted)] mt-1">
              {q.quote_number} · Prepared for <strong>{q.client_name || 'Client'}</strong>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] self-start">
            {q.status}
          </span>
        </div>

        {/* Multi-section proposal blocks */}
        {sections.length > 0 && (
          <div className="space-y-4">
            {sections.map((sec, idx) => (
              <div
                key={sec.id || idx}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 space-y-2"
              >
                {sec.heading && <h2 className="text-sm font-bold">{sec.heading}</h2>}
                {sec.body && (
                  <p className="text-xs text-[var(--text-muted)] whitespace-pre-line leading-relaxed">
                    {sec.body}
                  </p>
                )}
                {sec.video_url && (
                  <a
                    href={sec.video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-xs font-semibold text-[var(--accent-primary)] underline"
                  >
                    Watch proposal video
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Interactive Packages */}
        {packages.length > 0 && q.status !== 'accepted' && (
          <div className="space-y-2.5">
            <h2 className="text-xs font-mono uppercase text-[var(--text-muted)] font-bold">
              Choose Package
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {packages.map((pkg) => {
                const active = selectedPackageId === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setSelectedPackageId(pkg.id)}
                    className={`text-left p-4 rounded-2xl border transition min-h-[44px] ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                        : 'border-[var(--border-subtle)] hover:border-[var(--accent-primary)]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{pkg.name}</span>
                      <span className="text-xs font-mono font-bold">
                        {q.currency} {Number(pkg.price || 0).toLocaleString('en-IN')}
                      </span>
                    </div>
                    {pkg.description && (
                      <p className="text-xs text-[var(--text-muted)] mt-1">{pkg.description}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Interactive Add-ons */}
        {addons.length > 0 && q.status !== 'accepted' && (
          <div className="space-y-2.5">
            <h2 className="text-xs font-mono uppercase text-[var(--text-muted)] font-bold">
              Optional Add-ons
            </h2>
            <div className="space-y-2">
              {addons.map((addon) => {
                const checked = selectedAddonIds.includes(addon.id);
                return (
                  <label
                    key={addon.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border-subtle)] cursor-pointer min-h-[44px]"
                  >
                    <span className="flex items-center gap-2.5 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAddon(addon.id)}
                      />
                      <span>{addon.name}</span>
                    </span>
                    <span className="text-xs font-mono font-bold">
                      + {q.currency} {Number(addon.price || 0).toLocaleString('en-IN')}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Line items table */}
        {(q.items || []).length > 0 && (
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
                {q.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-3 font-semibold">{item.name}</td>
                    <td className="py-3 px-3 font-mono text-[var(--text-muted)]">{item.sac_code}</td>
                    <td className="py-3 px-3 text-right font-mono">{item.quantity}</td>
                    <td className="py-3 px-3 text-right font-mono">
                      {q.currency} {Number(item.unit_price).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono font-bold">
                      {q.currency} {Number(item.line_total).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="max-w-xs ml-auto space-y-1.5 text-xs">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="font-mono">
              {q.currency} {Number(shownSubtotal).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="flex justify-between">
            <span>GST</span>
            <span className="font-mono">
              {q.currency} {Number(shownTax).toLocaleString('en-IN')}
            </span>
          </div>
          <div className="flex justify-between text-base font-extrabold pt-2 border-t border-[var(--border-subtle)]">
            <span>Total</span>
            <span className="font-mono">
              {q.currency} {Number(shownTotal).toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500">
            {errorMsg}
          </div>
        )}

        {signedResult && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs space-y-1">
            <div className="font-bold text-emerald-600 flex items-center gap-1.5">
              <CheckCircleIcon className="w-4 h-4" />
              Proposal signed &amp; locked
            </div>
            <div className="font-mono text-[var(--text-muted)] break-all">
              SHA-256: {signedResult.signature?.document_sha256}
            </div>
            {signedResult.deposit_invoice && (
              <div className="pt-1 font-semibold">
                Deposit Invoice {signedResult.deposit_invoice.invoice_number} generated:{' '}
                {q.currency} {Number(signedResult.deposit_invoice.total_amount).toLocaleString('en-IN')}
              </div>
            )}
          </div>
        )}

        {q.status !== 'accepted' && q.status !== 'rejected' && (
          q.requires_signature ? (
            <form
              onSubmit={handleSign}
              className="pt-4 border-t border-[var(--border-subtle)] space-y-3"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <LockClosedIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>Sign &amp; Accept Proposal</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  required
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Full Legal Name"
                  className="form-input text-xs min-h-[44px]"
                />
                <input
                  required
                  type="email"
                  value={signerEmail}
                  onChange={(e) => setSignerEmail(e.target.value)}
                  placeholder="Email Address"
                  className="form-input text-xs min-h-[44px]"
                />
              </div>
              <input
                required
                value={signatureData}
                onChange={(e) => setSignatureData(e.target.value)}
                placeholder="Type your signature"
                className="form-input text-sm italic font-serif min-h-[44px]"
              />
              <label className="flex items-start gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  I agree to the terms and electronically sign this proposal. A timestamped audit
                  hash (SHA-256) and IP address will be recorded.
                </span>
              </label>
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
                  type="submit"
                  disabled={submitting || !consentAccepted}
                  className="btn-primary !text-xs !py-3 px-6 min-h-[44px] inline-flex items-center justify-center gap-1.5"
                >
                  <CheckCircleIcon className="w-4 h-4" />
                  <span>{submitting ? 'Signing...' : 'Sign & Accept'}</span>
                </button>
              </div>
            </form>
          ) : (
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
          )
        )}
      </div>
    </div>
  );
}
