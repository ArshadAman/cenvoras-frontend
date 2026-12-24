import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { ClipboardDocumentIcon, TrashIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function CrmSchedulingPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('meetings');

  // Resource form
  const [resName, setResName] = useState('');
  const [resType, setResType] = useState('equipment');

  // Booking link form
  const [ruleName, setRuleName] = useState('');
  const [ruleSlug, setRuleSlug] = useState('');
  const [ruleDuration, setRuleDuration] = useState(30);

  // Schedule meeting form
  const [meetRule, setMeetRule] = useState('');
  const [meetName, setMeetName] = useState('');
  const [meetEmail, setMeetEmail] = useState('');
  const [meetStart, setMeetStart] = useState('');
  const [meetNotes, setMeetNotes] = useState('');

  // Shift / Reservation form
  const [shiftResource, setShiftResource] = useState('');
  const [shiftTitle, setShiftTitle] = useState('');
  const [shiftStart, setShiftStart] = useState('');
  const [shiftEnd, setShiftEnd] = useState('');
  const [shiftStatus, setShiftStatus] = useState('open_shift');

  const resourcesQuery = useQuery({
    queryKey: ['crm', 'resources'],
    queryFn: () => crmApi.listResources(),
  });
  const reservationsQuery = useQuery({
    queryKey: ['crm', 'reservations'],
    queryFn: () => crmApi.listReservations(),
  });
  const rulesQuery = useQuery({
    queryKey: ['crm', 'booking-rules'],
    queryFn: () => crmApi.listBookingRules(),
  });
  const bookingsQuery = useQuery({
    queryKey: ['crm', 'bookings'],
    queryFn: () => crmApi.listBookings(),
  });

  if (resourcesQuery.isLoading) return <Loader />;
  const resources = resourcesQuery.data?.results || resourcesQuery.data || [];
  const reservations = reservationsQuery.data?.results || reservationsQuery.data || [];
  const rules = rulesQuery.data?.results || rulesQuery.data || [];
  const bookings = bookingsQuery.data?.results || bookingsQuery.data || [];

  const copyLink = (url) => {
    navigator.clipboard?.writeText(url);
    toast.success('Booking link copied');
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    if (!resName.trim()) return;
    await crmApi.createResource({ name: resName.trim(), resource_type: resType });
    setResName('');
    toast.success('Resource added');
    queryClient.invalidateQueries({ queryKey: ['crm', 'resources'] });
  };

  const handleDeleteResource = async (id) => {
    await crmApi.deleteResource(id);
    toast.success('Resource deleted');
    queryClient.invalidateQueries({ queryKey: ['crm', 'resources'] });
  };

  const handleAddRule = async (e) => {
    e.preventDefault();
    if (!ruleName.trim() || !ruleSlug.trim()) return;
    try {
      await crmApi.createBookingRule({
        name: ruleName.trim(),
        slug: ruleSlug.trim().toLowerCase().replace(/\s+/g, '-'),
        duration_minutes: Number(ruleDuration) || 30,
      });
      setRuleName('');
      setRuleSlug('');
      toast.success('Booking link created');
      queryClient.invalidateQueries({ queryKey: ['crm', 'booking-rules'] });
    } catch (err) {
      toast.error(err?.response?.data?.slug?.[0] || err?.response?.data?.detail || 'Could not create link');
    }
  };

  const handleDeleteRule = async (id) => {
    try {
      await crmApi.deleteBookingRule(id);
      toast.success('Booking link deleted');
      queryClient.invalidateQueries({ queryKey: ['crm', 'booking-rules'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Delete requires manager/admin role');
    }
  };

  const handleScheduleMeeting = async (e) => {
    e.preventDefault();
    if (!meetRule || !meetName.trim() || !meetEmail.trim() || !meetStart) return;
    const ruleObj = rules.find((r) => r.id === meetRule);
    const startDate = new Date(meetStart);
    const endDate = new Date(startDate.getTime() + (ruleObj?.duration_minutes || 30) * 60000);
    try {
      await crmApi.createBooking({
        rule: meetRule,
        guest_name: meetName.trim(),
        guest_email: meetEmail.trim(),
        start_at: startDate.toISOString(),
        end_at: endDate.toISOString(),
        notes: meetNotes.trim(),
      });
      setMeetName('');
      setMeetEmail('');
      setMeetStart('');
      setMeetNotes('');
      toast.success('Meeting scheduled');
      queryClient.invalidateQueries({ queryKey: ['crm', 'bookings'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Could not schedule meeting');
    }
  };

  const handleDeleteBooking = async (id) => {
    await crmApi.deleteBooking(id);
    toast.success('Meeting removed');
    queryClient.invalidateQueries({ queryKey: ['crm', 'bookings'] });
  };

  const handleCreateShift = async (e) => {
    e.preventDefault();
    if (!shiftResource || !shiftTitle.trim() || !shiftStart || !shiftEnd) return;
    try {
      await crmApi.createReservation({
        resource: shiftResource,
        title: shiftTitle.trim(),
        start_at: new Date(shiftStart).toISOString(),
        end_at: new Date(shiftEnd).toISOString(),
        status: shiftStatus,
      });
      setShiftTitle('');
      setShiftStart('');
      setShiftEnd('');
      toast.success(shiftStatus === 'open_shift' ? 'Open shift created' : 'Reservation created');
      queryClient.invalidateQueries({ queryKey: ['crm', 'reservations'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Time conflict or invalid range');
    }
  };

  const handleDeleteReservation = async (id) => {
    await crmApi.deleteReservation(id);
    toast.success('Reservation deleted');
    queryClient.invalidateQueries({ queryKey: ['crm', 'reservations'] });
  };

  const handleClaim = async (id) => {
    try {
      await crmApi.claimOpenShift(id);
      toast.success('Shift claimed!');
      queryClient.invalidateQueries({ queryKey: ['crm', 'reservations'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Could not claim shift');
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Scheduling &amp; Resources</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Schedule meetings, manage public booking links, reserve resources without conflicts, and claim open shifts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'meetings', label: `Meetings (${bookings.length})` },
            { id: 'shifts', label: 'Shifts & Reservations' },
            { id: 'resources', label: 'Resources' },
            { id: 'rules', label: 'Booking Links' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold border min-h-[38px] ${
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

      {tab === 'meetings' && (
        <div className="space-y-4">
          <form
            onSubmit={handleScheduleMeeting}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid sm:grid-cols-2 lg:grid-cols-3 gap-3"
          >
            <select
              required
              value={meetRule}
              onChange={(e) => setMeetRule(e.target.value)}
              className="form-input text-xs min-h-[42px]"
            >
              <option value="">Select Booking Type</option>
              {rules.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.duration_minutes} min)
                </option>
              ))}
            </select>
            <input
              required
              type="datetime-local"
              value={meetStart}
              onChange={(e) => setMeetStart(e.target.value)}
              className="form-input text-xs min-h-[42px]"
            />
            <input
              required
              value={meetName}
              onChange={(e) => setMeetName(e.target.value)}
              placeholder="Guest / Client Name"
              className="form-input text-xs min-h-[42px]"
            />
            <input
              required
              type="email"
              value={meetEmail}
              onChange={(e) => setMeetEmail(e.target.value)}
              placeholder="Guest Email"
              className="form-input text-xs min-h-[42px]"
            />
            <input
              value={meetNotes}
              onChange={(e) => setMeetNotes(e.target.value)}
              placeholder="Meeting notes (optional)"
              className="form-input text-xs min-h-[42px]"
            />
            <button type="submit" className="btn-primary !text-xs min-h-[42px]">
              Schedule Meeting
            </button>
          </form>

          <div className="space-y-2.5">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-bold text-sm">{b.guest_name} <span className="font-normal text-[var(--text-muted)]">· {b.guest_email}</span></div>
                  <div className="font-mono text-[var(--text-muted)] mt-0.5">
                    {new Date(b.start_at).toLocaleString()} → {new Date(b.end_at).toLocaleTimeString()}
                    {b.notes ? ` · ${b.notes}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-600">
                    {b.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteBooking(b.id)}
                    className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg"
                    title="Delete meeting"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {bookings.length === 0 && (
              <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)]">
                No scheduled meetings yet. Create a Booking Link first, then schedule a meeting above or share your /book/ link.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'shifts' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateShift}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid sm:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            <select required value={shiftResource} onChange={(e) => setShiftResource(e.target.value)} className="form-input text-xs min-h-[42px]">
              <option value="">Select Resource</option>
              {resources.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <input required value={shiftTitle} onChange={(e) => setShiftTitle(e.target.value)} placeholder="Shift / booking title" className="form-input text-xs min-h-[42px]" />
            <input required type="datetime-local" value={shiftStart} onChange={(e) => setShiftStart(e.target.value)} className="form-input text-xs min-h-[42px]" />
            <input required type="datetime-local" value={shiftEnd} onChange={(e) => setShiftEnd(e.target.value)} className="form-input text-xs min-h-[42px]" />
            <div className="flex gap-2">
              <select value={shiftStatus} onChange={(e) => setShiftStatus(e.target.value)} className="form-input text-xs min-h-[42px]">
                <option value="open_shift">Open Shift</option>
                <option value="reserved">Reserved</option>
              </select>
              <button type="submit" className="btn-primary !text-xs px-4 min-h-[42px]">Add</button>
            </div>
          </form>

          <div className="space-y-3">
            {reservations.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold">
                    {r.title} <span className="text-[var(--text-muted)] font-normal">· {r.resource_name}</span>
                  </div>
                  <div className="text-xs font-mono text-[var(--text-muted)] mt-0.5">
                    {new Date(r.start_at).toLocaleString()} → {new Date(r.end_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-mono uppercase bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]">
                    {r.status.replace('_', ' ')}
                  </span>
                  {r.status === 'open_shift' && (
                    <button
                      type="button"
                      onClick={() => handleClaim(r.id)}
                      className="btn-primary !text-xs px-4 min-h-[36px]"
                    >
                      Claim Shift
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteReservation(r.id)}
                    className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg"
                    title="Delete reservation"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {reservations.length === 0 && (
              <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)]">
                No reservations or open shifts yet.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'resources' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddResource}
            className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row gap-3"
          >
            <input
              required
              value={resName}
              onChange={(e) => setResName(e.target.value)}
              placeholder="Resource name (e.g. Conference Room A, Camera Kit)"
              className="form-input text-xs min-h-[42px]"
            />
            <select
              value={resType}
              onChange={(e) => setResType(e.target.value)}
              className="form-input text-xs min-h-[42px] sm:max-w-[180px]"
            >
              <option value="equipment">Equipment</option>
              <option value="staff">Crew / Staff</option>
              <option value="room">Room / Venue</option>
              <option value="vehicle">Vehicle</option>
            </select>
            <button type="submit" className="btn-primary !text-xs px-5 min-h-[42px]">
              Add
            </button>
          </form>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {resources.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-bold">{r.name}</div>
                  <div className="text-[11px] font-mono uppercase text-[var(--text-muted)] mt-0.5">
                    {r.resource_type}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteResource(r.id)}
                  className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg"
                  title="Delete resource"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'rules' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddRule}
            className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row gap-3"
          >
            <input
              required
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="Meeting name (e.g. Discovery Call)"
              className="form-input text-xs min-h-[42px]"
            />
            <input
              required
              value={ruleSlug}
              onChange={(e) => setRuleSlug(e.target.value)}
              placeholder="URL slug (e.g. discovery)"
              className="form-input text-xs min-h-[42px]"
            />
            <select
              value={ruleDuration}
              onChange={(e) => setRuleDuration(e.target.value)}
              className="form-input text-xs min-h-[42px] sm:max-w-[130px]"
            >
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
              <option value={45}>45 min</option>
              <option value={60}>60 min</option>
              <option value={90}>90 min</option>
            </select>
            <button type="submit" className="btn-primary !text-xs px-5 min-h-[42px] shrink-0">
              Create Link
            </button>
          </form>
          <div className="space-y-2.5">
            {rules.map((r) => {
              const linkUrl = `${window.location.origin}/book/${r.slug}`;
              return (
                <div
                  key={r.id}
                  className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-sm">{r.name}</div>
                    <a
                      href={linkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[var(--accent-primary)] underline break-all"
                    >
                      {linkUrl}
                    </a>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-[var(--text-muted)]">{r.duration_minutes} min</span>
                    <button
                      type="button"
                      onClick={() => copyLink(linkUrl)}
                      className="btn-secondary !p-2 min-h-[34px]"
                      title="Copy link"
                    >
                      <ClipboardDocumentIcon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRule(r.id)}
                      className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg min-h-[34px]"
                      title="Delete booking link"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
