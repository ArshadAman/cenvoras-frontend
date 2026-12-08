import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BuildingOffice2Icon,
  CheckCircleIcon,
  CodeBracketIcon,
  MegaphoneIcon,
  RocketLaunchIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { CRM_MOTION, TAP_FEEDBACK } from '../../styles/crmMotionTokens';

const TEMPLATE_CARDS = [
  {
    id: 'real_estate',
    title: 'Construction & Real Estate',
    desc: 'Site Inquiry -> Site Visit -> Quote/BOQ -> Booking -> Agreement. Includes Project, Unit Type & Budget fields.',
    icon: BuildingOffice2Icon,
  },
  {
    id: 'software_agency',
    title: 'Software / IT Agency',
    desc: 'Discovery -> Technical Scoping -> Proposal -> SOW Signed. Includes Tech Stack & Engagement Model fields.',
    icon: CodeBracketIcon,
  },
  {
    id: 'digital_marketing',
    title: 'Digital Marketing Agency',
    desc: 'Audit -> Strategy Pitch -> Retainer Proposal -> Onboarded. Includes Ad Spend & Primary Channels fields.',
    icon: MegaphoneIcon,
  },
  {
    id: 'general_b2b',
    title: 'General B2B Sales',
    desc: 'Qualification -> Discovery -> Proposal -> Negotiation -> Closed Won. Clean starter for any service team.',
    icon: RocketLaunchIcon,
  },
];

export default function CrmOnboardingWizard({ onCompleted }) {
  const [step, setStep] = useState(1);
  const [selectedTemplate, setSelectedTemplate] = useState('real_estate');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleApplyTemplate = async () => {
    setSaving(true);
    setError('');
    try {
      await crmApi.applyIndustryTemplate(selectedTemplate);
      setStep(2);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not apply template. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={CRM_MOTION.standard}
      className="max-w-3xl mx-auto p-6 sm:p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl"
    >
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--accent-primary)]">
            Step {step} of 3 · CRM Setup
          </span>
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] mt-1">
            {step === 1 && 'Choose Your Industry Starter'}
            {step === 2 && 'Set Up Your HRMS Calling & Sales Team'}
            {step === 3 && 'Launch Your First Pipeline Action'}
          </h1>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-xs text-[var(--status-danger-text)]">
          {error}
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TEMPLATE_CARDS.map((card) => {
              const Icon = card.icon;
              const active = selectedTemplate === card.id;
              return (
                <motion.button
                  key={card.id}
                  type="button"
                  {...TAP_FEEDBACK}
                  onClick={() => setSelectedTemplate(card.id)}
                  className={`p-4 rounded-2xl border text-left transition-colors cursor-pointer min-h-[112px] ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--accent-primary)]/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 mb-2">
                    <Icon className="w-5 h-5 text-[var(--accent-primary)] shrink-0" />
                    <span className="font-display text-sm font-bold text-[var(--text-primary)]">{card.title}</span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">{card.desc}</p>
                </motion.button>
              );
            })}
          </div>
          <div className="flex flex-col sm:flex-row justify-end gap-3">
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              disabled={saving}
              onClick={handleApplyTemplate}
              className="btn-primary !text-xs !py-3 px-6 min-h-[44px] cursor-pointer"
            >
              {saving ? 'Applying Template...' : 'Apply Template & Continue'}
            </motion.button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-5">
          <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <UserGroupIcon className="w-6 h-6 text-[var(--accent-primary)] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">HRMS Departments &amp; Employee Groups</h3>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                  Provision caller/closer Employee Portal logins and create your first outbound Employee Group in Lead Operations.
                </p>
              </div>
            </div>
            <Link
              to="/lead-ops/groups"
              className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px] flex items-center whitespace-nowrap"
            >
              Open Team Setup
            </Link>
          </div>
          <div className="flex justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px] cursor-pointer"
            >
              Back
            </button>
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={() => setStep(3)}
              className="btn-primary !text-xs !py-2.5 px-6 min-h-[44px] cursor-pointer"
            >
              Continue
            </motion.button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link to="/lead-ops/dashboard" className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--accent-primary)] transition-colors">
              <div className="text-sm font-bold text-[var(--text-primary)]">Import Cold Call Leads</div>
              <p className="text-xs text-[var(--text-muted)] mt-1">Upload CSV/XLSX &amp; auto-distribute calls.</p>
            </Link>
            <Link to="/crm/webforms" className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--accent-primary)] transition-colors">
              <div className="text-sm font-bold text-[var(--text-primary)]">Create Web Lead Form</div>
              <p className="text-xs text-[var(--text-muted)] mt-1">Capture inquiries from your site or ads.</p>
            </Link>
            <Link to="/crm/deals" className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:border-[var(--accent-primary)] transition-colors">
              <div className="text-sm font-bold text-[var(--text-primary)]">Open Kanban Deals</div>
              <p className="text-xs text-[var(--text-muted)] mt-1">Track opportunities across stages.</p>
            </Link>
          </div>
          <div className="flex justify-end">
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={() => onCompleted && onCompleted()}
              className="btn-primary !text-xs !py-3 px-6 min-h-[44px] inline-flex items-center gap-2 cursor-pointer"
            >
              <CheckCircleIcon className="w-4 h-4" />
              <span>Go to Smart Dashboard</span>
            </motion.button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
