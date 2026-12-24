import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

const ACTION_OPTIONS = [
  { value: 'create_task', label: 'Create Follow-Up Task' },
  { value: 'log_activity', label: 'Log Timeline Activity' },
  { value: 'create_ticket', label: 'Create Support Ticket' },
];

export default function CrmAutomationsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('flows');

  // Flow builder
  const [flowName, setFlowName] = useState('');
  const [triggerEvent, setTriggerEvent] = useState('proposal.signed');
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [steps, setSteps] = useState([{ action: 'create_task', title: 'Kickoff follow-up call' }]);

  // Campaign builder
  const [campName, setCampName] = useState('');
  const [campSubject, setCampSubject] = useState('');
  const [campBody, setCampBody] = useState('');
  const [campChannel, setCampChannel] = useState('');
  const [campSchedule, setCampSchedule] = useState('');

  // Referral form
  const [refDeal, setRefDeal] = useState('');
  const [refContact, setRefContact] = useState('');
  const [refAmount, setRefAmount] = useState('');
  const [refNotes, setRefNotes] = useState('');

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
  const channelsQuery = useQuery({
    queryKey: ['crm', 'inbox-channels'],
    queryFn: () => crmApi.listInboxChannels(),
  });
  const dealsQuery = useQuery({
    queryKey: ['crm', 'deals-mini'],
    queryFn: () => crmApi.listDeals(),
  });
  const contactsQuery = useQuery({
    queryKey: ['crm', 'contacts-mini'],
    queryFn: () => crmApi.listContacts(),
  });

  if (flowsQuery.isLoading) return <Loader />;
  const flows = flowsQuery.data?.results || flowsQuery.data || [];
  const runs = runsQuery.data?.results || runsQuery.data || [];
  const campaigns = campaignsQuery.data?.results || campaignsQuery.data || [];
  const referrals = referralsQuery.data?.results || referralsQuery.data || [];
  const emailChannels = (channelsQuery.data?.results || channelsQuery.data || []).filter((c) => c.channel === 'email');
  const deals = dealsQuery.data?.results || dealsQuery.data || [];
  const contacts = contactsQuery.data?.results || contactsQuery.data || [];

  const pendingTotal = referrals.filter((r) => r.status === 'pending').reduce((s, r) => s + Number(r.commission_amount || 0), 0);
  const approvedTotal = referrals.filter((r) => r.status === 'approved').reduce((s, r) => s + Number(r.commission_amount || 0), 0);
  const paidTotal = referrals.filter((r) => r.status === 'paid').reduce((s, r) => s + Number(r.commission_amount || 0), 0);

  const handleAddStep = () => setSteps((prev) => [...prev, { action: 'log_activity', title: '' }]);
  const handleRemoveStep = (idx) => setSteps((prev) => prev.filter((_, i) => i !== idx));
  const handleStepChange = (idx, key, val) =>
    setSteps((prev) => prev.map((st, i) => (i === idx ? { ...st, [key]: val } : st)));

  const handleCreateFlow = async (e) => {
    e.preventDefault();
    if (!flowName.trim()) return;
    await crmApi.createAutomationFlow({
      name: flowName,
      trigger_event: triggerEvent,
      requires_approval: requiresApproval,
      nodes_json: steps.filter((s) => s.action),
    });
    setFlowName('');
    setSteps([{ action: 'create_task', title: '' }]);
    toast.success('Automation flow created');
    queryClient.invalidateQueries({ queryKey: ['crm', 'automation-flows'] });
  };

  const handleToggleFlow = async (flow) => {
    await crmApi.updateAutomationFlow(flow.id, { is_active: !flow.is_active });
    queryClient.invalidateQueries({ queryKey: ['crm', 'automation-flows'] });
  };

  const handleDeleteFlow = async (id) => {
    await crmApi.deleteAutomationFlow(id);
    toast.success('Flow deleted');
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
    await crmApi.createEmailCampaign({
      name: campName,
      subject: campSubject,
      body: campBody,
      channel_account: campChannel || null,
      scheduled_for: campSchedule ? new Date(campSchedule).toISOString() : null,
      status: campSchedule ? 'scheduled' : 'draft',
    });
    setCampName('');
    setCampSubject('');
    setCampBody('');
    setCampSchedule('');
    toast.success(campSchedule ? 'Campaign scheduled' : 'Campaign draft saved');
    queryClient.invalidateQueries({ queryKey: ['crm', 'email-campaigns'] });
  };

  const handleDeleteCampaign = async (id) => {
    await crmApi.deleteEmailCampaign(id);
    queryClient.invalidateQueries({ queryKey: ['crm', 'email-campaigns'] });
  };

  const handleCreateReferral = async (e) => {
    e.preventDefault();
    if (!refDeal || !refAmount) return;
    await crmApi.createReferral({
      deal: refDeal,
      referred_by_contact: refContact || null,
      commission_amount: refAmount,
      notes: refNotes,
    });
    setRefDeal('');
    setRefContact('');
    setRefAmount('');
    setRefNotes('');
    toast.success('Referral logged');
    queryClient.invalidateQueries({ queryKey: ['crm', 'referrals'] });
  };

  const handleApproveReferral = async (id) => {
    await crmApi.approveReferral(id);
    queryClient.invalidateQueries({ queryKey: ['crm', 'referrals'] });
  };

  const handleMarkPaid = async (id) => {
    await crmApi.markReferralPaid(id);
    queryClient.invalidateQueries({ queryKey: ['crm', 'referrals'] });
  };

  const handleExportReferrals = async () => {
    const blob = await crmApi.getReferralsCsvBlob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'referrals-payouts.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Automations, Campaigns &amp; Referrals</h1>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Approval-gated workflows executing real CRM actions, BYO SMTP campaigns, and referral payouts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'flows', label: 'Flows' },
            { id: 'runs', label: `Run Logs (${runs.length})` },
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
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4"
          >
            <div className="grid sm:grid-cols-3 gap-3 items-center">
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
                <option value="proposal.signed">Proposal Signed (Auto)</option>
                <option value="invoice.overdue">Invoice Overdue</option>
                <option value="ticket.created">Ticket Created (Auto)</option>
                <option value="booking.confirmed">Booking Confirmed (Auto)</option>
              </select>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresApproval}
                  onChange={(e) => setRequiresApproval(e.target.checked)}
                />
                <span>Require Manager Approval</span>
              </label>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold uppercase text-[var(--text-muted)]">Action Steps</span>
                <button type="button" onClick={handleAddStep} className="text-xs font-semibold text-[var(--accent-primary)] inline-flex items-center gap-1">
                  <PlusIcon className="w-3.5 h-3.5" /> Add Step
                </button>
              </div>
              {steps.map((st, idx) => (
                <div key={idx} className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={st.action}
                    onChange={(e) => handleStepChange(idx, 'action', e.target.value)}
                    className="form-input text-xs min-h-[40px] sm:max-w-[220px]"
                  >
                    {ACTION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <input
                    value={st.title}
                    onChange={(e) => handleStepChange(idx, 'title', e.target.value)}
                    placeholder="Step title (e.g. Call client to kick off)"
                    className="form-input text-xs min-h-[40px]"
                  />
                  {steps.length > 1 && (
                    <button type="button" onClick={() => handleRemoveStep(idx)} className="p-2 text-red-500">
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button type="submit" className="btn-primary !text-xs px-5 min-h-[42px]">
                Save Flow
              </button>
            </div>
          </form>

          <div className="space-y-3">
            {flows.map((f) => (
              <div
                key={f.id}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold flex items-center gap-2">
                    <span>{f.name}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase ${f.is_active ? 'bg-emerald-500/10 text-emerald-600' : 'bg-[var(--bg-primary)] text-[var(--text-muted)]'}`}>
                      {f.is_active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                    {f.trigger_event} · {(f.nodes_json || []).length} step(s) {f.requires_approval ? '· Approval Gate ON' : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => handleToggleFlow(f)} className="btn-secondary !text-xs px-3 min-h-[36px]">
                    {f.is_active ? 'Pause' : 'Resume'}
                  </button>
                  <button type="button" onClick={() => handleTrigger(f.id)} className="btn-primary !text-xs px-3 min-h-[36px]">
                    Test Run
                  </button>
                  <button type="button" onClick={() => handleDeleteFlow(f.id)} className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg">
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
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
              className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold">{r.flow_name}</div>
                  <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                    {r.status.replace('_', ' ')} · {new Date(r.created_at).toLocaleString()}
                  </div>
                </div>
                {r.status === 'pending_approval' && (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => handleRunAction(r.id, false)} className="btn-secondary !text-xs px-4 min-h-[36px]">
                      Reject
                    </button>
                    <button type="button" onClick={() => handleRunAction(r.id, true)} className="btn-primary !text-xs px-4 min-h-[36px]">
                      Approve &amp; Run
                    </button>
                  </div>
                )}
              </div>
              {(r.log_json || []).length > 0 && (
                <div className="p-3 rounded-xl bg-[var(--bg-primary)] space-y-1 text-[11px] font-mono text-[var(--text-muted)]">
                  {r.log_json.map((entry, idx) => (
                    <div key={idx}>
                      Step {entry.step}: {entry.action} — {entry.title} ({entry.status})
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {runs.length === 0 && (
            <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)]">
              No automation runs yet.
            </div>
          )}
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateCampaign}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-3"
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <input required value={campName} onChange={(e) => setCampName(e.target.value)} placeholder="Campaign name" className="form-input text-xs min-h-[42px]" />
              <input required value={campSubject} onChange={(e) => setCampSubject(e.target.value)} placeholder="Email subject" className="form-input text-xs min-h-[42px]" />
              <select value={campChannel} onChange={(e) => setCampChannel(e.target.value)} className="form-input text-xs min-h-[42px]">
                <option value="">Select BYO Email Channel (optional)</option>
                {emailChannels.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.identifier})</option>
                ))}
              </select>
              <input type="datetime-local" value={campSchedule} onChange={(e) => setCampSchedule(e.target.value)} className="form-input text-xs min-h-[42px]" />
            </div>
            <textarea rows={3} value={campBody} onChange={(e) => setCampBody(e.target.value)} placeholder="Campaign body (sent via your connected BYO SMTP/ESP channel)" className="form-input text-xs" />
            <div className="flex justify-end">
              <button type="submit" className="btn-primary !text-xs px-5 min-h-[42px]">
                {campSchedule ? 'Schedule Campaign' : 'Save Draft'}
              </button>
            </div>
          </form>
          <div className="space-y-2.5">
            {campaigns.map((c) => (
              <div key={c.id} className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-between text-xs gap-3">
                <div>
                  <div className="font-bold">{c.name}</div>
                  <div className="text-[var(--text-muted)]">{c.subject}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono uppercase text-[var(--text-muted)]">{c.status}</span>
                  <button type="button" onClick={() => handleDeleteCampaign(c.id)} className="p-1.5 text-red-500 hover:bg-red-500/10 rounded-lg">
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'referrals' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Pending', val: pendingTotal },
              { label: 'Approved', val: approvedTotal },
              { label: 'Paid', val: paidTotal },
            ].map((k) => (
              <div key={k.label} className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">{k.label}</div>
                <div className="text-lg font-extrabold font-mono mt-0.5">INR {k.val.toLocaleString('en-IN')}</div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateReferral}
            className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] grid sm:grid-cols-4 gap-3"
          >
            <select required value={refDeal} onChange={(e) => setRefDeal(e.target.value)} className="form-input text-xs min-h-[42px]">
              <option value="">Select Deal</option>
              {deals.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
            </select>
            <select value={refContact} onChange={(e) => setRefContact(e.target.value)} className="form-input text-xs min-h-[42px]">
              <option value="">Referred By (Contact)</option>
              {contacts.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}
            </select>
            <input required type="number" step="0.01" value={refAmount} onChange={(e) => setRefAmount(e.target.value)} placeholder="Commission (INR)" className="form-input text-xs min-h-[42px]" />
            <div className="flex gap-2">
              <input value={refNotes} onChange={(e) => setRefNotes(e.target.value)} placeholder="Notes" className="form-input text-xs min-h-[42px]" />
              <button type="submit" className="btn-primary !text-xs px-4 min-h-[42px]">Add</button>
            </div>
          </form>

          <div className="flex justify-end">
            <button type="button" onClick={handleExportReferrals} className="btn-secondary !text-xs px-4 min-h-[38px]">
              Export Payouts CSV
            </button>
          </div>

          <div className="space-y-2.5">
            {referrals.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold">{r.deal_title}</div>
                  <div className="font-mono text-[var(--text-muted)]">
                    INR {Number(r.commission_amount).toLocaleString('en-IN')} · <span className="uppercase">{r.status}</span>
                    {r.notes ? ` · ${r.notes}` : ''}
                  </div>
                </div>
                <div className="flex gap-2">
                  {r.status === 'pending' && (
                    <button type="button" onClick={() => handleApproveReferral(r.id)} className="btn-secondary !text-xs px-3 min-h-[36px]">
                      Approve
                    </button>
                  )}
                  {r.status !== 'paid' && (
                    <button type="button" onClick={() => handleMarkPaid(r.id)} className="btn-primary !text-xs px-3 min-h-[36px]">
                      Mark Paid
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
