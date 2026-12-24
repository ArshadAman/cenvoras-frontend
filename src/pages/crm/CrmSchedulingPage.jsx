import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function CrmSchedulingPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('shifts');
  const [resName, setResName] = useState('');
  const [resType, setResType] = useState('equipment');
  const [ruleName, setRuleName] = useState('');
  const [ruleSlug, setRuleSlug] = useState('');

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

  if (resourcesQuery.isLoading) return <Loader />;
  const resources = resourcesQuery.data?.results || resourcesQuery.data || [];
  const reservations = reservationsQuery.data?.results || reservationsQuery.data || [];
  const rules = rulesQuery.data?.results || rulesQuery.data || [];

  const handleAddResource = async (e) => {
    e.preventDefault();
    if (!resName.trim()) return;
    await crmApi.createResource({ name: resName, resource_type: resType });
    setResName('');
    toast.success('Resource added');
    queryClient.invalidateQueries({ queryKey: ['crm', 'resources'] });
  };

  const handleAddRule = async (e) => {
    e.preventDefault();
    if (!ruleName.trim() || !ruleSlug.trim()) return;
    await crmApi.createBookingRule({ name: ruleName, slug: ruleSlug });
    setRuleName('');
    setRuleSlug('');
    toast.success('Booking link created');
    queryClient.invalidateQueries({ queryKey: ['crm', 'booking-rules'] });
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
            Public booking links, resource reservations with conflict checks, and open-shift claiming.
          </p>
        </div>
        <div className="flex gap-2">
          {[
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

      {tab === 'shifts' && (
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
              </div>
            </div>
          ))}
          {reservations.length === 0 && (
            <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)]">
              No reservations or open shifts yet.
            </div>
          )}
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
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              >
                <div className="text-sm font-bold">{r.name}</div>
                <div className="text-[11px] font-mono uppercase text-[var(--text-muted)] mt-0.5">
                  {r.resource_type}
                </div>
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
            <button type="submit" className="btn-primary !text-xs px-5 min-h-[42px]">
              Create Link
            </button>
          </form>
          <div className="space-y-2.5">
            {rules.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold">{r.name}</div>
                  <a
                    href={`${window.location.origin}/book/${r.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-[var(--accent-primary)] underline"
                  >
                    {window.location.origin}/book/{r.slug}
                  </a>
                </div>
                <span className="font-mono text-[var(--text-muted)]">{r.duration_minutes} min</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
