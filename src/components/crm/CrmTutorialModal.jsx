import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowTopRightOnSquareIcon,
  BanknotesIcon,
  BoltIcon,
  CalendarDaysIcon,
  CheckCircleIcon,
  ClipboardDocumentCheckIcon,
  Cog6ToothIcon,
  GlobeAltIcon,
  InboxIcon,
  LightBulbIcon,
  MagnifyingGlassIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import CrmModal from './CrmModal';
import { CRM_MOTION, TAP_FEEDBACK } from '../../styles/crmMotionTokens';

export const CRM_TUTORIAL_STEPS = [
  {
    id: 'dashboard',
    shortTitle: 'Dashboard',
    category: 'Overview',
    title: 'Smart Dashboard — Your Daily Scoreboard',
    summary: 'See all open deals, expected cash, and team calls on one clean screen.',
    route: '/crm/dashboard',
    image: '/crm-tutorial/step1_dashboard.png',
    steps: [
      'Open Smart Dashboard from the top of the left sidebar.',
      'Use the 7D / 30D / 90D filter at the top right to switch your reporting window.',
      'Review Open Pipeline (total deal value) vs Weighted Pipeline (multiplied by stage win %).',
      'Check Stage Funnel and Rep Leaderboard to spot stalled deals and top performers.',
    ],
    tips: [
      'Toggle Cold Call Dispositions between Total Attempts and Unique Leads for accurate team metrics.',
      'Click Refresh anytime after recording payments or closing deals to update live totals.',
    ],
  },
  {
    id: 'deals',
    shortTitle: 'Deals',
    category: 'Pipeline & Clients',
    title: 'Deals Pipeline — Move Money Forward',
    summary: 'Every customer opportunity starts here and moves left-to-right until Won.',
    route: '/crm/deals',
    image: '/crm-tutorial/step2_deals.png',
    steps: [
      'Click + New Deal to enter Title, Value, Account, Contact, Close Date, and Source.',
      'Drag and drop any deal card between stage columns — or switch to List view for bulk scanning.',
      'Click any deal card to open its 360° drawer to edit details, add notes, or check history.',
      'When closing a deal as Closed Lost, pick a quick reason so you can analyze why deals slip.',
    ],
    tips: [
      'Deals sitting untouched past a stage’s rotting-days threshold show a warning badge automatically.',
      'Link an Account & Contact on every deal so Quotes, Approvals, and Portal links sync cleanly.',
    ],
  },
  {
    id: 'contacts',
    shortTitle: 'Contacts',
    category: 'Pipeline & Clients',
    title: 'Contacts — Every Person You Talk To',
    summary: 'Your searchable phonebook of buyers with 1-tap calling and duplicate cleanup.',
    route: '/crm/contacts',
    image: '/crm-tutorial/step3_contacts.png',
    steps: [
      'Click + New Contact and fill in Name, Phone, Email, Role, and linked Account.',
      'Use the search bar to locate any buyer by name, email, or phone number.',
      'Tap the Phone or WhatsApp icon on a contact to reach out in one click.',
      'If two records belong to the same person, click Merge to combine their history safely.',
    ],
    tips: [
      'Always keep a contact’s email or WhatsApp number updated — it powers passwordless Client Portal OTP login.',
      'Every note, task, deal, message, and quote stays connected in one chronological timeline.',
    ],
  },
  {
    id: 'accounts',
    shortTitle: 'Accounts',
    category: 'Pipeline & Clients',
    title: 'Accounts & Companies — Who Pays the Bill',
    summary: 'Group all contacts, deals, and GST invoices under one client company.',
    route: '/crm/accounts',
    image: '/crm-tutorial/step4_accounts.png',
    steps: [
      'Click + New Account to enter Company Name, Industry, Phone, Email, and GSTIN.',
      'Link multiple contacts and deals to that same company for a complete B2B view.',
      'Use the search box to find accounts instantly by name, industry, or GST number.',
    ],
    tips: [
      'When a client logs into the Client Portal, they automatically see proposals, invoices, and approvals linked to their Account.',
    ],
  },
  {
    id: 'tasks',
    shortTitle: 'Tasks',
    category: 'Pipeline & Clients',
    title: 'Tasks & Agenda — Never Forget a Follow-Up',
    summary: 'Organizes your callbacks, meetings, and site visits into Overdue, Today, and Upcoming.',
    route: '/crm/tasks',
    image: '/crm-tutorial/step5_tasks.png',
    steps: [
      'Click + New Task and choose Call, Callback, Site Visit, Meeting, or Email.',
      'Set a due date/time and link it to the relevant Contact, Account, or Deal.',
      'Check Overdue (red) and Today every morning, then click the checkmark to complete tasks.',
    ],
    tips: [
      'Marking a lead as "Callback" in Lead Ops automatically creates a follow-up task here with a 15-minute reminder.',
    ],
  },
  {
    id: 'lead-ops',
    shortTitle: 'Lead Ops',
    category: 'Lead Ops & Outreach',
    title: 'Lead Operations & Calling — Turn Lists Into Calls',
    summary: 'Upload cold-lead spreadsheets, distribute them to callers, and track every outcome.',
    route: '/lead-ops/dashboard',
    image: '/crm-tutorial/step6_lead_ops.png',
    steps: [
      'Click + New Campaign, name your outreach list, and select an Employee Group.',
      'Open the campaign board and upload a CSV/Excel file using column mapping.',
      'Use Auto-Distribute to assign leads fairly across active callers.',
      'Log call outcomes; approved leads can be converted directly into Contacts, Accounts & Deals.',
    ],
    tips: [
      'Duplicate phone numbers/emails inside a campaign are skipped automatically during import.',
      'Use Rollback if you ever upload the wrong spreadsheet by mistake.',
    ],
  },
  {
    id: 'lead-groups',
    shortTitle: 'Lead Groups',
    category: 'Lead Ops & Outreach',
    title: 'Lead Groups & Departments — Organize Callers',
    summary: 'Turn on Departments first so only your sales/calling teams appear in Lead Ops.',
    route: '/lead-ops/groups',
    image: '/crm-tutorial/step7_lead_groups.png',
    steps: [
      'On the right-hand Departments panel, switch Lead Ops ON for sales or calling departments.',
      'Provision Portal Logins for any employees missing an account.',
      'Click New Group, pick a Group Manager, optional Coordinator, and check active callers.',
      'Save the group so it becomes selectable inside new Lead Ops campaigns.',
    ],
    tips: [
      'Leave non-sales departments (like Finance or Factory) switched OFF so they never see cold-call queues.',
    ],
  },
  {
    id: 'webforms',
    shortTitle: 'Web Forms',
    category: 'Lead Ops & Outreach',
    title: 'Web Forms — Capture Website & Ad Leads',
    summary: 'Build a lead form in seconds and send every submission straight into Deals or Campaigns.',
    route: '/crm/webforms',
    image: '/crm-tutorial/step8_webforms.png',
    steps: [
      'Click + New Web Form and add the fields you want to collect (mark required fields).',
      'Choose the destination: CRM Deal Pipeline OR a Lead Ops Calling Campaign.',
      'Copy the public /f/ link or HTML iframe embed code and paste it on your website or landing page.',
      'Run Test Submit and inspect Logs to confirm submissions arrive cleanly.',
    ],
    tips: [
      'Every submission auto-creates a Contact and routes to your chosen pipeline without manual typing.',
    ],
  },
  {
    id: 'templates',
    shortTitle: 'Templates',
    category: 'Lead Ops & Outreach',
    title: 'Templates & Scripts — Say the Right Thing Fast',
    summary: 'Save reusable WhatsApp/Email replies and cold-call scripts with objection answers.',
    route: '/crm/templates',
    image: '/crm-tutorial/step9_templates.png',
    steps: [
      'Click + New Template and write your message using variables like {{contact.first_name}}.',
      'Pick a Contact from the dropdown and click Preview to verify real values.',
      'Click Copy (or WhatsApp/Email button) to send — Cenvora logs outreach automatically.',
      'Switch to the Cold Call Scripts tab to store openers and objection rebuttals for callers.',
    ],
    tips: [
      'Amber warnings flag missing contact fields before you send so you never ship broken {{variables}}.',
    ],
  },
  {
    id: 'billing',
    shortTitle: 'Quotes & Billing',
    category: 'Billing & Portal',
    title: 'Quotes, Interactive Proposals & E-Sign Billing',
    summary: 'Send GST quotes with selectable packages, collect e-signatures, and generate deposit invoices.',
    route: '/crm/billing',
    image: '/crm-tutorial/step10_billing.png',
    steps: [
      'Click + New Quotation, link an Account/Contact/Deal, and set SAC code & GST %.',
      'Copy the private proposal link (/q/...) and send it to your client — or download the branded PDF.',
      'When your client selects a package/add-on and signs electronically, Cenvora locks the SHA-256 hash and auto-creates the deposit invoice.',
      'Record UPI/Bank payments or let clients pay directly via your portal checkout link.',
    ],
    tips: [
      'Live GST totals on /q/... are always recalculated on the server so client totals can never be tampered with.',
      'Double-signing an already signed proposal is automatically blocked.',
    ],
  },
  {
    id: 'approvals',
    shortTitle: 'Approvals',
    category: 'Billing & Portal',
    title: 'Client Approvals — Get Sign-Off Without Endless Emails',
    summary: 'Share mockups, designs, proofs, or deliverables to your Client Portal and track decisions.',
    route: '/crm/approvals',
    icon: ShieldCheckIcon,
    badge: '/crm/approvals → /p/:slug',
    steps: [
      'Go to Client Approvals in the left sidebar.',
      'Enter a Deliverable Title, pick the linked Deal, and paste your File, Canva, Figma, or Drive URL.',
      'Add optional notes for the client and click Share for Approval.',
      'Your client opens the Approvals tab in their Client Portal (/p/your-slug) and clicks Approve or Request Changes with feedback.',
    ],
    tips: [
      'Every client approval or change request is recorded automatically in the Deal’s 360° timeline.',
      'If a client says they don’t see an item, verify Approvals is toggled ON in CRM → Client Portal settings.',
    ],
  },
  {
    id: 'profit',
    shortTitle: 'Deal Profit',
    category: 'Billing & Portal',
    title: 'Deal Profit & Expenses — Know Your Real Margin',
    summary: 'Track revenue, pending vs approved expenses, and true net profit per deal.',
    route: '/crm/profit',
    icon: BanknotesIcon,
    badge: 'Net Profit = Paid Revenue − Approved Expenses',
    steps: [
      'Open Deal Profit from the left sidebar to view Total Revenue, Approved Expenses, Pending Expenses, and Net Profit.',
      'To log a cost, pick the Deal, enter Description, Category, and Amount, then click Log (starts as Pending).',
      'Managers or Admins click Approve or Reject on pending expenses — Net Profit updates instantly.',
      'Click Export CSV anytime to download the complete profit table with totals for accounting.',
    ],
    tips: [
      'Pending expenses are tracked separately so unapproved spend never distorts your confirmed net profit.',
      'Only Managers and Admins can approve or reject expenses.',
    ],
  },
  {
    id: 'inbox',
    shortTitle: 'Unified Inbox',
    category: 'Support & Comms',
    title: 'Unified Inbox — All Customer Chats in One Place',
    summary: 'Read and reply to Email, WhatsApp Cloud API, Instagram/Messenger DMs, and Live Chat together.',
    route: '/crm/inbox',
    icon: InboxIcon,
    badge: 'Email · WhatsApp · IG · Messenger · Live Chat',
    steps: [
      'Open Unified Inbox from the left sidebar.',
      'Use the channel filter pills at the top (All, Email, WhatsApp, Instagram, Messenger, Live Chat).',
      'Click any conversation on the left to load the full thread and clear its unread badge.',
      'Type your reply at the bottom and click Send — it replies and logs against the linked contact/ticket.',
    ],
    tips: [
      'Replying to a conversation linked to a Helpdesk Ticket automatically records First Response time for SLAs.',
      'Connect your own BYO SMTP/ESP, WhatsApp, or website Live Chat widget key via Channels API.',
    ],
  },
  {
    id: 'helpdesk',
    shortTitle: 'Helpdesk & KB',
    category: 'Support & Comms',
    title: 'Helpdesk Tickets, SLAs & Knowledge Base',
    summary: 'Track customer issues with priority SLA deadlines and publish self-serve help articles.',
    route: '/crm/helpdesk',
    icon: ClipboardDocumentCheckIcon,
    badge: 'Tickets · SLA Timers · Public/Internal KB',
    steps: [
      'Open Helpdesk & KB from the left sidebar.',
      'In the Tickets tab, enter Subject, Priority (Low/Medium/High/Urgent), optional description, and click Create Ticket.',
      'Watch the SLA column: On Track (green) vs Breached (red) based on your priority SLA deadlines.',
      'Click Resolve once solved. Switch to Knowledge Base tab to write Public (portal-visible) or Internal (staff-only) articles.',
    ],
    tips: [
      'Urgent tickets default to a 15-minute first-response target and 4-hour resolution target unless overridden by an SLA Policy.',
      'Mark SOPs as Internal (uncheck Public) so clients never see internal runbooks.',
    ],
  },
  {
    id: 'scheduling',
    shortTitle: 'Scheduling',
    category: 'Scheduling & Flows',
    title: 'Scheduling, Booking Links & Open-Shift Claiming',
    summary: 'Share public booking links, prevent double-booked resources, and let crew claim open shifts.',
    route: '/crm/scheduling',
    icon: CalendarDaysIcon,
    badge: '/book/:slug · Conflict Guard · Open Shifts',
    steps: [
      'Go to Scheduling & Crew from the left sidebar.',
      'In Booking Links, enter a Meeting Name and URL Slug (e.g. discovery) → click Create Link and share /book/discovery.',
      'In Resources, add staff roles, rooms, vehicles, or equipment so you can reserve them without overlaps.',
      'In Shifts & Reservations, teammates can click Claim Shift on any open shift — once claimed, it locks immediately.',
    ],
    tips: [
      'Both public bookings and resource reservations reject overlapping time slots automatically (conflict guard).',
      'Every public booking creates or links a Contact and records the event in the timeline.',
    ],
  },
  {
    id: 'automations',
    shortTitle: 'Automations',
    category: 'Scheduling & Flows',
    title: 'Automations, Email Campaigns & Referrals',
    summary: 'Automate follow-ups with manager approval gates, draft BYO SMTP campaigns, and track referral payouts.',
    route: '/crm/automations',
    icon: BoltIcon,
    badge: 'Approval-Gated Flows · BYO SMTP · Referrals',
    steps: [
      'In Flows, name your automation, choose a Trigger (e.g. Proposal Signed), and toggle Require Approval if a manager should verify first.',
      'Click Test Run to simulate — gated flows pause inside Approval Queue until a manager clicks Approve & Run.',
      'In Email Campaigns, draft broadcast emails sent through your own connected BYO SMTP/ESP channel.',
      'In Referrals, track partner commissions per deal and click Mark Paid once settled.',
    ],
    tips: [
      'Cenvora never sends marketing blasts from Cenvora servers — connect your own SMTP/Resend/SES for campaigns.',
      'Keep Require Approval ON for sensitive customer-facing automations.',
    ],
  },
  {
    id: 'portal-settings',
    shortTitle: 'Client Portal',
    category: 'Governance',
    title: 'Client Portal & Payments Setup (/p/:slug)',
    summary: 'Configure your passwordless OTP client hub, visible tabs, UPI QR, and payment gateway keys.',
    route: '/crm/settings/portal',
    icon: GlobeAltIcon,
    badge: '6-digit Email/WhatsApp OTP · UPI / Cashfree / Razorpay',
    steps: [
      'Open Client Portal under Governance in the left sidebar.',
      'Set your Portal Slug (e.g. acme-studio), Brand Name, and Welcome Message.',
      'Toggle which tabs clients see: Proposals, Contracts, Approvals, Invoices, Files, Tasks, Meetings.',
      'Choose Payment Provider (Manual UPI QR, Cashfree, or Razorpay), enter your UPI VPA or gateway keys, and click Save Portal Settings.',
      'Share your link (/p/your-slug) — clients sign in with a 6-digit one-time code, no password needed.',
    ],
    tips: [
      'Gateway API keys are stored Fernet-encrypted and never shown again after saving.',
      'Enable Invoice Tips only if your business accepts optional gratuities.',
    ],
  },
  {
    id: 'settings',
    shortTitle: 'Settings',
    category: 'Governance',
    title: 'CRM Settings & White-Label Customization',
    summary: 'Customize terminology, Deal Labels (Custom Fields), stages, roles, privacy flags, and audit logs.',
    route: '/crm/settings',
    icon: Cog6ToothIcon,
    image: '/crm-tutorial/step11_settings.png',
    steps: [
      'Open CRM Settings from Governance in the left sidebar.',
      'Use Custom Fields to add tenant-specific labels on Deals, Contacts, Accounts, Leads, or Invoices.',
      'Configure Pipelines & Stages (win probability %, rotting-deal days) and terminology to match your industry.',
      'Review Roles & Permissions, Privacy flags (hide finance/cost/PII), and Audit Logs.',
    ],
    tips: [
      'Only Admins and Managers can change governance, custom fields, and privacy rules.',
    ],
  },
];

function matchRouteToStepIndex(pathname) {
  const idx = CRM_TUTORIAL_STEPS.findIndex((s) => {
    if (!s.route) return false;
    return pathname === s.route || pathname.startsWith(`${s.route}/`);
  });
  return idx >= 0 ? idx : 0;
}

export default function CrmTutorialModal({ isOpen, onClose }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSearch('');
      setDirection(1);
      setStepIndex(matchRouteToStepIndex(location.pathname));
    }
  }, [isOpen, location.pathname]);

  const filteredSteps = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return CRM_TUTORIAL_STEPS;
    return CRM_TUTORIAL_STEPS.filter((s) => {
      const hay = [
        s.shortTitle,
        s.category,
        s.title,
        s.summary,
        ...(s.steps || []),
        ...(s.tips || []),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [search]);

  const activeStep = filteredSteps[stepIndex] || filteredSteps[0] || CRM_TUTORIAL_STEPS[0];
  const activeIdx = Math.max(0, filteredSteps.findIndex((s) => s.id === activeStep.id));
  const isFirst = activeIdx === 0;
  const isLast = activeIdx >= filteredSteps.length - 1;

  const goTo = (nextIdx) => {
    if (filteredSteps.length === 0) return;
    const clamped = Math.max(0, Math.min(filteredSteps.length - 1, nextIdx));
    setDirection(clamped >= activeIdx ? 1 : -1);
    setStepIndex(clamped);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.target?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight' && !isLast) {
        e.preventDefault();
        goTo(activeIdx + 1);
      } else if (e.key === 'ArrowLeft' && !isFirst) {
        e.preventDefault();
        goTo(activeIdx - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const progressPct = filteredSteps.length > 0 ? ((activeIdx + 1) / filteredSteps.length) * 100 : 0;
  const StepIcon = activeStep.icon;

  return (
    <CrmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Cenvora CRM Self-Serve Help Guide"
      subtitle="Step-by-step instructions for every feature — find what you need in seconds"
      maxWidth="max-w-5xl"
    >
      <div className="space-y-4">
        {/* Search + Progress */}
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1">
              <MagnifyingGlassIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setStepIndex(0);
                }}
                placeholder="Search any feature or task (e.g. proposal, OTP, SLA, shift, profit)..."
                className="form-input !pl-9 !py-2 text-xs min-h-[38px]"
              />
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
              <span className="font-bold text-[var(--accent-primary)]">
                {activeIdx + 1} / {filteredSteps.length}
              </span>{' '}
              chapters
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-[var(--bg-primary)] overflow-hidden">
            <motion.div
              className="h-full bg-[var(--accent-primary)] origin-left"
              initial={false}
              animate={{ scaleX: progressPct / 100 }}
              transition={CRM_MOTION.springResponsive}
              style={{ width: '100%' }}
            />
          </div>

          {/* Chapter pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {filteredSteps.map((s, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  className={`shrink-0 min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]'
                      : 'bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {s.shortTitle}
                </button>
              );
            })}
          </div>
        </div>

        {filteredSteps.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--text-muted)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]">
            No help chapters matched &ldquo;{search}&rdquo;. Try searching for Deals, Portal, Inbox, Tickets, or Shift.
          </div>
        ) : (
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={activeStep.id}
              custom={direction}
              initial={{ opacity: 0, x: direction * 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -18 }}
              transition={CRM_MOTION.standard}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Left column: Screenshot or clean visual summary card */}
              <div className="lg:col-span-5 space-y-3">
                {activeStep.image ? (
                  <div className="relative rounded-2xl overflow-hidden border border-[var(--border-default)] bg-[var(--bg-primary)] aspect-[16/10] shadow-md">
                    <img
                      src={activeStep.image}
                      alt={`${activeStep.shortTitle} preview`}
                      className="w-full h-full object-cover object-top select-none"
                    />
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-primary)] p-6 space-y-4">
                    <div className="w-12 h-12 rounded-2xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] flex items-center justify-center">
                      {StepIcon && <StepIcon className="w-6 h-6" />}
                    </div>
                    <div className="space-y-1">
                      <div className="text-[10px] font-mono font-bold uppercase text-[var(--accent-primary)]">
                        {activeStep.category}
                      </div>
                      <div className="text-base font-extrabold text-[var(--text-primary)]">
                        {activeStep.shortTitle}
                      </div>
                      {activeStep.badge && (
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">
                          {activeStep.badge}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeStep.tips && activeStep.tips.length > 0 && (
                  <div className="p-4 rounded-2xl border border-amber-500/25 bg-amber-500/5 space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-600">
                      <LightBulbIcon className="w-4 h-4" />
                      <span>Pro Tips</span>
                    </div>
                    <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                      {activeStep.tips.map((tip, i) => (
                        <li key={i} className="leading-relaxed">
                          • {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Right column: What it's for + Numbered How to do it */}
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <span className="text-[10px] font-mono font-bold uppercase text-[var(--accent-primary)]">
                    {activeStep.category}
                  </span>
                  <h3 className="font-display text-lg sm:text-xl font-extrabold text-[var(--text-primary)] leading-snug mt-0.5">
                    {activeStep.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed mt-1">
                    {activeStep.summary}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-mono font-bold uppercase text-[var(--text-muted)]">
                    How to do it (Step-by-Step)
                  </div>
                  <ol className="space-y-2.5">
                    {(activeStep.steps || []).map((line, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-3 p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 text-xs sm:text-[13px] leading-relaxed"
                      >
                        <span className="w-5 h-5 rounded-full bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-[10px] font-bold font-mono flex items-center justify-center shrink-0 mt-0.5">
                          {i + 1}
                        </span>
                        <span className="text-[var(--text-primary)]">{line}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="pt-1">
                  <motion.button
                    {...TAP_FEEDBACK}
                    type="button"
                    onClick={() => {
                      navigate(activeStep.route);
                      onClose();
                    }}
                    className="btn-secondary !text-xs !py-2.5 px-4 min-h-[40px] inline-flex items-center gap-1.5"
                  >
                    <ArrowTopRightOnSquareIcon className="w-4 h-4" />
                    <span>Open {activeStep.shortTitle}</span>
                  </motion.button>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        )}

        {/* Footer Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => goTo(activeIdx - 1)}
            className="btn-secondary !text-xs px-4 min-h-[40px] inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Previous</span>
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={onClose}
              className="btn-primary !text-xs px-5 min-h-[40px] inline-flex items-center gap-1.5"
            >
              <CheckCircleIcon className="w-4 h-4" />
              <span>Got it</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goTo(activeIdx + 1)}
              className="btn-primary !text-xs px-5 min-h-[40px] inline-flex items-center gap-1.5"
            >
              <span>Next</span>
              <ArrowRightIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </CrmModal>
  );
}
