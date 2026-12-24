import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CalendarDaysIcon, CheckCircleIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function PublicBookingPage() {
  const { slug } = useParams();
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [startAt, setStartAt] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmed, setConfirmed] = useState(null);

  const ruleQuery = useQuery({
    queryKey: ['crm', 'public-booking', slug],
    queryFn: () => crmApi.getPublicBookingRule(slug),
  });

  if (ruleQuery.isLoading) return <Loader />;
  if (ruleQuery.isError || !ruleQuery.data) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm">
          Booking link not found or inactive.
        </div>
      </div>
    );
  }

  const rule = ruleQuery.data;

  const handleReserve = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    try {
      const iso = startAt.endsWith('Z') ? startAt : new Date(startAt).toISOString();
      const res = await crmApi.reservePublicBooking(slug, {
        guest_name: guestName,
        guest_email: guestEmail,
        guest_phone: guestPhone,
        start_at: iso,
        notes,
      });
      setConfirmed(res);
    } catch (err) {
      setErrorMsg(err?.response?.data?.detail || 'Could not confirm booking.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex items-center justify-center p-4">
      <div className="w-full max-w-lg p-6 sm:p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl space-y-5">
        <div className="flex items-center gap-2 text-xs font-mono uppercase text-[var(--accent-primary)] font-bold">
          <CalendarDaysIcon className="w-4 h-4" />
          <span>{rule.duration_minutes} min · {rule.timezone_name}</span>
        </div>
        <h1 className="font-display text-2xl font-extrabold">{rule.name}</h1>

        {confirmed ? (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs space-y-1">
            <div className="font-bold text-emerald-600 flex items-center gap-1.5">
              <CheckCircleIcon className="w-4 h-4" />
              Booking confirmed!
            </div>
            <div className="text-[var(--text-muted)] font-mono">
              {new Date(confirmed.start_at).toLocaleString()}
            </div>
          </div>
        ) : (
          <form onSubmit={handleReserve} className="space-y-3">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500">
                {errorMsg}
              </div>
            )}
            <input
              required
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="form-input text-xs min-h-[44px]"
            />
            <input
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Your Name"
              className="form-input text-xs min-h-[44px]"
            />
            <input
              required
              type="email"
              value={guestEmail}
              onChange={(e) => setGuestEmail(e.target.value)}
              placeholder="Email Address"
              className="form-input text-xs min-h-[44px]"
            />
            <input
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              placeholder="Phone / WhatsApp (optional)"
              className="form-input text-xs min-h-[44px]"
            />
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes (optional)"
              className="form-input text-xs"
            />
            <button type="submit" disabled={busy} className="btn-primary w-full !text-xs min-h-[44px]">
              {busy ? 'Booking...' : 'Confirm Booking'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
