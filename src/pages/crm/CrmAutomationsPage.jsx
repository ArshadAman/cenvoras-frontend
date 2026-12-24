import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function CrmAutomationsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('flows');
  const [flowName, setFlowName] = useState('');
  const [triggerEvent, setTriggerEvent] = useState('proposal.signed');
  const [requiresApproval, setRequiresApproval] = useState(true);

  const [campName, setCampName] = useState('');
  const [campSubject, setCampSubject] = useState('');
  const [campBody, setCampBody] = useState('');

  const flowsQuery = useQuery({
    queryKey: ['crm', 'automation-flows'],
    queryFn: () => crmApi.listAutomationFlows(),
  });
  const runsQuery = useQuery({
    queryKey: ['crm', 'automation-runs'],
    queryFn: () => crmApi.listAutomationRuns(),
  });
  const campaignsQuery = useQuery({
    queryKey: ['crm', 'email-campaigns'],
    queryFn: () => crmApi.listEmailCampaigns(),
  });
  const referralsQuery = useQuery({
    queryKey: ['crm', 'referrals'],
    queryFn: () => crmApi.listReferrals(),
  });

  if (flowsQuery.isLoading) return <Loader />;
  const flows = flowsQuery.data?.results || flowsQuery.data || [];
  const runs = runsQuery.data?.results || runsQuery.data || [];
  const campaigns = campaignsQuery.data?.results || campaignsQuery.data || [];
  const referrals = referralsQuery.data?.results || referralsQuery.data || [];

  const handleCreateFlow = async (e) => {
    e.preventDefault();
    if (!flowName.trim()) return;
    await crmApi.createAutomationFlow({
      name: flowName,
      trigger_event: triggerEvent,
      requires_approval: requiresApproval,
      nodes_json: [{ action: 'send_notification' }],
    });
    setFlowName('');
    toast.success('Automation flow created');
    queryClient.invalidateQueries({ queryKey: ['crm', 'automation-flows'] });
  };

  const handleTrigger = async (id) => {
    const res = await crmApi.triggerAutomationFlow(id, { test: true });
    toast.info(`Run created: ${res.status}`);
    queryClient.invalidateQueries({ queryKey: ['crm', 'automation-runs'] });
  };

  const handleRunAction = async (id, approve) => {
    try {
      if (approve) await crmApi.approveAutomationRun(id);
      else await crmApi.rejectAutomationRun(id);
      queryClient.invalidateQueries({ queryKey: ['crm', 'automation-runs'] });
    } catch (err) {
      toast.error(err?.response?.data?.detail || 'Manager or admin required');
    }
  };

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!campName.trim() || !campSubject.trim()) return;
    await crmApi.createEmailCampaign({ name: campName, subject: campSubject, body: campBody });
    setCampName('');
    setCampSubject('');
    setCampBody('');
    toast.success('Campaign draft saved');
    queryClient.invalidateQueries({ queryKey: ['crm', 'email-campaigns'] });
  };

  const handleMarkPaid = async (id) => {
    await crmApi.markReferralPaid(id);
    queryClient.invalidateQueries({ queryKey: ['crm', 'referrals'] });
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Automations, Campaigns &amp; Referrals</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Approval-gated workflows, BYO SMTP email campaigns, and referral commission payouts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'flows', label: 'Flows' },
            { id: 'runs', label: 'Approval Queue' },
            { id: 'campaigns', label: 'Email Campaigns' },
            { id: 'referrals', label: 'Referrals' },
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

      {tab === 'flows' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateFlow}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid sm:grid-cols-3 gap-3 items-center"
          >
            <input
              required
              value={flowName}
              onChange={(e) => setFlowName(e.target.value)}
              placeholder="Flow name (e.g. Post-Sign Kickoff)"
              className="form-input text-xs min-h-[42px]"
            />
            <select
              value={triggerEvent}
              onChange={(e) => setTriggerEvent(e.target.value)}
              className="form-input text-xs min-h-[42px]"
            >
              <option value="lead.created">Lead Created</option>
              <option value="deal.stage_changed">Deal Stage Changed</option>
              <option value="proposal.signed">Proposal Signed</option>
              <option value="invoice.overdue">Invoice Overdue</option>
              <option value="ticket.created">Ticket Created</option>
              <option value="booking.confirmed">Booking Confirmed</option>
            </select>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresApproval}
                  onChange={(e) => setRequiresApproval(e.target.checked)}
                />
                <span>Require Approval</span>
              </label>
              <button type="submit" className="btn-primary !text-xs px-4 min-h-[42px]">
                Add Flow
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {flows.map((f) => (
              <div
                key={f.id}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold">{f.name}</div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    {f.trigger_event} {f.requires_approval ? '· Approval Gate ON' : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleTrigger(f.id)}
                  className="btn-secondary !text-xs px-4 min-h-[38px]"
                >
                  Test Run
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'runs' && (
        <div className="space-y-3">
          {runs.map((r) => (
            <div
              key={r.id}
              className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="text-sm font-bold">{r.flow_name}</div>
                <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">{r.status}</div>
              </div>
              {r.status === 'pending_approval' && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRunAction(r.id, false)}
                    className="btn-secondary !text-xs px-4 min-h-[36px]"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRunAction(r.id, true)}
                    className="btn-primary !text-xs px-4 min-h-[36px]"
                  >
                    Approve &amp; Run
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateCampaign}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                value={campName}
                onChange={(e) => setCampName(e.target.value)}
                placeholder="Campaign name"
                className="form-input text-xs min-h-[42px]"
              />
              <input
                required
                value={campSubject}
                onChange={(e) => setCampSubject(e.target.value)}
                placeholder="Email subject"
                className="form-input text-xs min-h-[42px]"
              />
            </div>
            <textarea
              rows={3}
              value={campBody}
              onChange={(e) => setCampBody(e.target.value)}
              placeholder="Campaign body (sent via your connected BYO SMTP/ESP channel)"
              className="form-input text-xs"
            />
            <div className="flex justify-end">
              <button type="submit" className="btn-primary !text-xs px-5 min-h-[42px]">
                Save Draft
              </button>
            </div>
          </form>
          <div className="space-y-2.5">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold">{c.name}</div>
                  <div className="text-[var(--text-muted)]">{c.subject}</div>
                </div>
                <span className="font-mono uppercase text-[var(--text-muted)]">{c.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'referrals' && (
        <div className="space-y-2.5">
          {referrals.map((r) => (
            <div
              key={r.id}
              className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between text-xs"
            >
              <div>
                <div className="font-bold">{r.deal_title}</div>
                <div className="font-mono text-[var(--text-muted)]">
                  INR {Number(r.commission_amount).toLocaleString('en-IN')} · {r.status}
                </div>
              </div>
              {r.status !== 'paid' && (
                <button
                  type="button"
                  onClick={() => handleMarkPaid(r.id)}
                  className="btn-primary !text-xs px-4 min-h-[36px]"
                >
                  Mark Paid
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
