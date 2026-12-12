import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowTopRightOnSquareIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';
import CrmModal from './CrmModal';
import { CRM_MOTION, TAP_FEEDBACK } from '../../styles/crmMotionTokens';

export const CRM_TUTORIAL_STEPS = [
  {
    id: 'dashboard',
    shortTitle: 'Dashboard',
    title: 'Smart Dashboard — Your Daily Scoreboard',
    summary: 'See all open deals, expected cash, and team calls on one clean screen.',
    route: '/crm/dashboard',
    image: '/crm-tutorial/step1_dashboard.png',
    hotspot: { x: 82, y: 12, label: 'Filter 7D / 30D / 90D or Refresh' },
    bullets: [
      'Open Pipeline shows total value of active deals; Weighted multiplies by win chance.',
      'Revenue Forecast predicts your next 3 months from past wins and open deals.',
      'Stage Funnel & Rep Leaderboard show where deals sit and who is closing fastest.',
      'Cold Call Dispositions lets you toggle Total Call Attempts vs Unique Leads.',
    ],
  },
  {
    id: 'deals',
    shortTitle: 'Deals',
    title: 'Deals Pipeline — Move Money Forward',
    summary: 'Every customer opportunity starts here and moves left-to-right until Won.',
    route: '/crm/deals',
    image: '/crm-tutorial/step2_deals.png',
    hotspot: { x: 90, y: 11, label: '+ New Deal / Board or List' },
    bullets: [
      'Click + New Deal to add Title, Value, Account, Contact, Close Date & Source.',
      'Drag & drop any deal card across stages (or switch to List table anytime).',
      'Click any deal to open its 360° drawer: edit details, log notes, or delete.',
      'Moving to Closed Lost asks for a quick reason so you learn why deals slip.',
    ],
  },
  {
    id: 'contacts',
    shortTitle: 'Contacts',
    title: 'Contacts — Every Person You Talk To',
    summary: 'Your searchable phonebook of buyers with 1-tap calling and duplicate cleanup.',
    route: '/crm/contacts',
    image: '/crm-tutorial/step3_contacts.png',
    hotspot: { x: 88, y: 11, label: 'Merge Duplicates or + New Contact' },
    bullets: [
      'Click + New Contact to save Name, Phone, Email, Role, and linked Account.',
      'Tap a person’s phone or WhatsApp icon to reach them in one click.',
      'Use Merge to combine two duplicate contacts into one clean history.',
      'Every note, task, and deal linked to that person stays in one timeline.',
    ],
  },
  {
    id: 'accounts',
    shortTitle: 'Accounts',
    title: 'Accounts & Companies — Who Pays the Bill',
    summary: 'Group all contacts, deals, and GST invoices under one client company.',
    route: '/crm/accounts',
    image: '/crm-tutorial/step4_accounts.png',
    hotspot: { x: 90, y: 11, label: '+ New Account' },
    bullets: [
      'Click + New Account to add Company Name, Industry, Phone, Email, and GSTIN.',
      'Search instantly by company name, industry, or GST number.',
      'Link multiple contacts and deals to one company for a true 360° view.',
    ],
  },
  {
    id: 'tasks',
    shortTitle: 'Tasks',
    title: 'Tasks & Agenda — Never Forget a Follow-Up',
    summary: 'Organizes your callbacks, meetings, and site visits into Overdue, Today, and Upcoming.',
    route: '/crm/tasks',
    image: '/crm-tutorial/step5_tasks.png',
    hotspot: { x: 90, y: 11, label: '+ New Task' },
    bullets: [
      'Click + New Task to schedule a Call, Callback, Site Visit, Meeting, or Email.',
      'When a caller marks a lead "Callback" in Lead Ops, a task appears here automatically.',
      'Each task arms a 15-minute reminder before it is due.',
      'Click the checkmark button on any task to mark it done in one tap.',
    ],
  },
  {
    id: 'lead-ops',
    shortTitle: 'Lead Ops',
    title: 'Lead Operations & Calling — Turn Lists Into Calls',
    summary: 'Upload cold-lead spreadsheets, distribute them to callers, and track every outcome.',
    route: '/lead-ops/dashboard',
    image: '/crm-tutorial/step6_lead_ops.png',
    hotspot: { x: 88, y: 11, label: '+ New Campaign & Manage' },
    bullets: [
      'Campaign Target Velocity tracks unique called leads and manager approvals.',
      'Group Health shows how your calling team is performing across campaigns.',
      'Click + New Campaign to name a list and pick an Employee Group.',
      'Inside a campaign, upload CSV/Excel (with duplicate rules & 1-click Rollback) and log calls.',
    ],
  },
  {
    id: 'lead-groups',
    shortTitle: 'Lead Groups',
    title: 'Lead Groups & Departments — Organize Callers',
    summary: 'Turn on Departments first so only your sales/calling teams appear in Lead Ops.',
    route: '/lead-ops/groups',
    image: '/crm-tutorial/step7_lead_groups.png',
    hotspot: { x: 84, y: 20, label: 'Turn On Department Lead Ops' },
    bullets: [
      'Departments (like Sales or Telesales) must be switched ON to receive leads.',
      'This keeps non-sales staff (like Finance or Factory) out of cold-call queues.',
      'Create a Lead Group, pick a Group Manager & Coordinator, and add active callers.',
      'Every campaign picks a Lead Group so leads auto-distribute fairly.',
    ],
  },
  {
    id: 'webforms',
    shortTitle: 'Web Forms',
    title: 'Web Forms — Capture Website & Ad Leads',
    summary: 'Build a lead form in seconds and send every submission straight into Deals or Campaigns.',
    route: '/crm/webforms',
    image: '/crm/step8_webforms.png'.replace('/crm/', '/crm-tutorial/'),
    hotspot: { x: 90, y: 11, label: '+ New Web Form' },
    bullets: [
      'Click + New Web Form, add custom fields, and mark which ones are required.',
      'Choose where leads land: CRM Deal Pipeline OR Lead Ops Calling Campaign.',
      'Copy the public /f/ link or Embed HTML iframe onto your website or ads.',
      'Click Test Submit and Logs anytime to prove leads arrive before going live.',
    ],
  },
  {
    id: 'templates',
    shortTitle: 'Templates',
    title: 'Templates & Scripts — Say the Right Thing Fast',
    summary: 'Save reusable WhatsApp/Email replies and cold-call scripts with objection answers.',
    route: '/crm/templates',
    image: '/crm-tutorial/step9_templates.png',
    hotspot: { x: 88, y: 11, label: '+ New Template or Live Preview' },
    bullets: [
      'Pick a Contact from the dropdown and click Preview to fill {{contact.first_name}} live.',
      'Missing fields are flagged in amber before you copy so you never send broken text.',
      'Click Copy to paste straight into WhatsApp/Email (automatically logs outreach).',
      'Switch to Cold Call Scripts tab for step-by-step opener & objection responses.',
    ],
  },
  {
    id: 'billing',
    shortTitle: 'Billing',
    title: 'Quotes & Billing — Proposals to Paid Invoices',
    summary: 'Send GST service quotes, get online client approval, and collect milestone payments.',
    route: '/crm/billing',
    image: '/crm-tutorial/step10_billing.png',
    hotspot: { x: 90, y: 11, label: '+ New Quotation' },
    bullets: [
      'Click + New Quotation, link an Account/Contact/Deal, and set SAC code & GST %.',
      'Copy the private approval link (/q/...) or download a clean branded PDF.',
      'Convert any quote into a Milestone Advance (e.g. 30%) or Standard Invoice.',
      'Record UPI/Bank payments against invoices — paid totals update Smart Dashboard live.',
    ],
  },
  {
    id: 'settings',
    shortTitle: 'Settings',
    title: 'CRM Governance & Settings — Control Everything',
    summary: 'Add Deal Labels (Custom Fields), inspect stage rules, roles, audit logs, and policies.',
    route: '/crm/settings',
    image: '/crm-tutorial/step11_settings.png',
    hotspot: { x: 78, y: 31, label: 'Add Custom Fields & Governance Tabs' },
    bullets: [
      'Custom Fields (Deal Labels): choose Deal/Contact/Account/Lead, type a label, click Add Field.',
      'Pipelines & Stages: see every stage’s win probability % and rotting-deal day limit.',
      'Roles & Permissions: control what Admins, Managers, and Sales Reps can view or edit.',
      'Audit Logs & Policies: track all changes and toggle auto-callbacks & rotting alerts.',
    ],
  },
];

export default function CrmTutorialModal({ isOpen, onClose }) {
  const navigate = useNavigate();
  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  const step = CRM_TUTORIAL_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === CRM_TUTORIAL_STEPS.length - 1;

  const goTo = (nextIdx) => {
    const clamped = Math.max(0, Math.min(CRM_TUTORIAL_STEPS.length - 1, nextIdx));
    setDirection(clamped >= stepIndex ? 1 : -1);
    setStepIndex(clamped);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (!isLast) goTo(stepIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (!isFirst) goTo(stepIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
      setDirection(1);
    }
  }, [isOpen]);

  const progressPct = ((stepIndex + 1) / CRM_TUTORIAL_STEPS.length) * 100;

  return (
    <CrmModal
      isOpen={isOpen}
      onClose={onClose}
      title="Cenvora CRM Interactive Walkthrough"
      subtitle="Step-by-step visual guide — simple, crisp, and built for your whole team"
      maxWidth="max-w-5xl"
    >
      <div className="space-y-5">
        {/* Progress Bar & Chapter Jump Pills */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
            <span className="font-bold text-[var(--accent-primary)]">
              STEP {stepIndex + 1} OF {CRM_TUTORIAL_STEPS.length}
            </span>
            <span>Use ← / → keys or click any chapter</span>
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
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {CRM_TUTORIAL_STEPS.map((s, idx) => {
              const active = idx === stepIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  className={`shrink-0 min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)]'
                      : 'bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {idx + 1}. {s.shortTitle}
                </button>
              );
            })}
          </div>
        </div>

        {/* Unboxed Split Layout (NO Card-on-Card) */}
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step.id}
            custom={direction}
            initial={{ opacity: 0, x: direction * 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -20 }}
            transition={CRM_MOTION.standard}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            {/* Real Screenshot Showcase (7 cols) */}
            <div className="lg:col-span-7 relative rounded-2xl overflow-hidden border border-[var(--border-default)] bg-[var(--bg-primary)] aspect-[16/10] shadow-md group">
              <motion.img
                src={step.image}
                alt={`${step.shortTitle} live screenshot`}
                initial={{ scale: 1 }}
                animate={{ scale: 1.035 }}
                transition={{ duration: 8, ease: 'easeOut' }}
                className="w-full h-full object-cover object-top select-none"
              />

              {/* Animated Pulsing Spotlight Callout */}
              {step.hotspot && (
                <div
                  className="absolute z-10 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ left: `${step.hotspot.x}%`, top: `${step.hotspot.y}%` }}
                >
                  <span className="relative flex h-5 w-5 items-center justify-center">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--accent-primary)] opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-[var(--accent-primary)] ring-2 ring-white shadow-md" />
                  </span>
                  <div className="mt-1.5 -translate-x-1/2 whitespace-nowrap px-2.5 py-1 rounded-lg bg-[var(--bg-surface)]/95 border border-[var(--accent-primary)]/50 text-[10px] font-semibold text-[var(--text-primary)] shadow-lg backdrop-blur-xs">
                    {step.hotspot.label}
                  </div>
                </div>
              )}
            </div>

            {/* Crisp Explanation (5 cols — clean typography, zero nested card) */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-[var(--text-primary)] leading-snug">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {step.summary}
                </p>

                <ul className="divide-y divide-[var(--border-subtle)] pt-1">
                  {step.bullets.map((bullet, i) => (
                    <li key={i} className="py-2.5 first:pt-1 last:pb-1 flex items-start gap-2.5 text-xs text-[var(--text-primary)] leading-relaxed">
                      <CheckCircleIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(step.route);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer min-h-[36px]"
                >
                  <span>Open {step.shortTitle} page</span>
                  <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Footer Navigation */}
        <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <motion.button
            type="button"
            {...TAP_FEEDBACK}
            disabled={isFirst}
            onClick={() => goTo(stepIndex - 1)}
            className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Previous</span>
          </motion.button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Skip Tour
            </button>
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={() => {
                if (isLast) {
                  onClose();
                } else {
                  goTo(stepIndex + 1);
                }
              }}
              className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{isLast ? 'Finish Tour' : 'Next'}</span>
              {!isLast && <ArrowRightIcon className="w-4 h-4" />}
            </motion.button>
          </div>
        </div>
      </div>
    </CrmModal>
  );
}
