import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowsRightLeftIcon,
  ArrowTopRightOnSquareIcon,
  ChatBubbleLeftRightIcon,
  MagnifyingGlassIcon,
  PhoneIcon,
  PlusIcon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import { getMetaAdUrl } from '../../utils/metaDeepLinks';
import { CRM_MOTION, DRAWER_RIGHT_VARIANTS, TAP_FEEDBACK } from '../../styles/crmMotionTokens';
import DynamicCustomFields from '../../components/crm/DynamicCustomFields';
import CrmPageHeader from '../../components/crm/CrmPageHeader';
import CrmEmptyState from '../../components/crm/CrmEmptyState';

export default function CrmContacts() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showMerge, setShowMerge] = useState(false);
  const [mergeSource, setMergeSource] = useState('');
  const [mergeTarget, setMergeTarget] = useState('');
  const [activeContact, setActiveContact] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    phone: '',
    email: '',
    account: '',
    designation: '',
    source: 'direct',
    custom_data: {},
  });

  const accountsQuery = useQuery({
    queryKey: ['crm', 'accounts', 'contact-picker'],
    queryFn: () => crmApi.listAccounts({}),
    enabled: showNew,
  });
  const accountsList = accountsQuery.data?.results || accountsQuery.data || [];

  const contactsQuery = useQuery({
    queryKey: ['crm', 'contacts', search],
    queryFn: () => crmApi.listContacts(search ? { search } : {}),
  });

  const contacts = contactsQuery.data?.results || contactsQuery.data || [];

  const activitiesQuery = useQuery({
    queryKey: ['crm', 'activities', 'contact', activeContact?.id],
    queryFn: () => crmApi.listActivities({ contact: activeContact.id, limit: 25 }),
    enabled: Boolean(activeContact?.id),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => crmApi.createContact(payload),
    onSuccess: () => {
      setShowNew(false);
      setForm({ first_name: '', last_name: '', phone: '', email: '', account: '', designation: '', source: 'direct', custom_data: {} });
      queryClient.invalidateQueries({ queryKey: ['crm', 'contacts'] });
    },
  });

  const mergeMutation = useMutation({
    mutationFn: () => crmApi.mergeContacts(mergeSource, mergeTarget),
    onSuccess: () => {
      setShowMerge(false);
      setMergeSource('');
      setMergeTarget('');
      queryClient.invalidateQueries({ queryKey: ['crm', 'contacts'] });
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: (body) =>
      crmApi.createActivity({
        activity_type: 'note',
        subject: 'Contact Note',
        body,
        contact: activeContact.id,
        account: activeContact.account || null,
      }),
    onSuccess: () => {
      setNoteText('');
      queryClient.invalidateQueries({ queryKey: ['crm', 'activities', 'contact', activeContact.id] });
    },
  });

  return (
    <div className="space-y-6">
      <CrmPageHeader
        title="Contacts"
        subtitle="360° contact directory, 1-tap calling & deduplication"
        actions={
          <>
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={() => setShowMerge(true)}
              className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowsRightLeftIcon className="w-4 h-4" />
              <span>Merge</span>
            </motion.button>
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={() => setShowNew(true)}
              className="btn-primary !text-xs !py-2.5 px-4 min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              <span>New Contact</span>
            </motion.button>
          </>
        }
      />

      {contacts.length === 0 && !contactsQuery.isLoading && !search ? (
        <CrmEmptyState
          icon={UsersIcon}
          title="Your contact directory is empty"
          description="Add decision makers with phone, email, and company links — or capture them automatically via Web Forms and Lead Ops."
          primaryLabel="Add First Contact"
          onPrimaryAction={() => setShowNew(true)}
          secondaryLabel="Set Up Web Forms"
          secondaryTo="/crm/webforms"
        />
      ) : null}

      {/* Search */}
      <div className="relative max-w-md">
        <MagnifyingGlassIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, phone, email, or company..."
          className="form-input !pl-10 min-h-[44px] text-xs"
        />
      </div>

      {/* Mobile Card List (< 768px) */}
      <div className="md:hidden space-y-3">
        {contacts.map((c) => {
          const digits = (c.whatsapp_number || c.phone || '').replace(/\D+/g, '');
          return (
            <div
              key={c.id}
              onClick={() => setActiveContact(c)}
              className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-2.5 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-sm text-[var(--text-primary)]">{c.first_name} {c.last_name}</span>
                    {(c.custom_data?.meta_ads || c.source === 'meta_lead_ad') && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#1877F2]/10 text-[#1877F2]">
                        Meta Ads
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">{c.account_name || c.designation || c.email || 'Contact'}</div>
                </div>
                <span className="text-[11px] font-mono font-bold text-[var(--accent-primary)]">
                  {c.open_deals_count || 0} deals
                </span>
              </div>
              <div className="flex gap-2 pt-1" onClick={(e) => e.stopPropagation()}>
                {c.phone && (
                  <a
                    href={`tel:${c.phone}`}
                    className="flex-1 min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <PhoneIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>Call</span>
                  </a>
                )}
                {digits && (
                  <a
                    href={`https://wa.me/${digits}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <ChatBubbleLeftRightIcon className="w-4 h-4 text-[var(--status-success)]" />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table (>= 768px) */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-subtle)] text-[var(--text-muted)] font-mono uppercase text-[11px]">
            <tr>
              <th className="p-4">Name</th>
              <th className="p-4">Account</th>
              <th className="p-4">Phone</th>
              <th className="p-4">Email</th>
              <th className="p-4 text-right">Open Deals</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {contacts.map((c) => (
              <tr
                key={c.id}
                onClick={() => setActiveContact(c)}
                className="hover:bg-[var(--bg-primary)]/60 cursor-pointer transition-colors"
              >
                <td className="p-4 font-semibold text-[var(--text-primary)]">
                  <div className="flex items-center gap-2">
                    <span>{c.first_name} {c.last_name}</span>
                    {(c.custom_data?.meta_ads || c.source === 'meta_lead_ad') && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-[#1877F2]/10 text-[#1877F2]">
                        Meta Ads
                      </span>
                    )}
                  </div>
                </td>
                <td className="p-4 text-[var(--text-muted)]">{c.account_name || '—'}</td>
                <td className="p-4 font-mono">{c.phone || '—'}</td>
                <td className="p-4 text-[var(--text-muted)]">{c.email || '—'}</td>
                <td className="p-4 text-right font-mono font-bold">{c.open_deals_count || 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* New Contact Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate(form);
            }}
            className="w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4"
          >
            <h2 className="font-display text-lg font-bold">New Contact</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="form-label">First Name *</label>
                <input required className="form-input min-h-[44px]" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
              </div>
              <div>
                <label className="form-label">Last Name</label>
                <input className="form-input min-h-[44px]" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
              </div>
              <div>
                <label className="form-label">Phone</label>
                <input type="tel" className="form-input min-h-[44px]" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div>
                <label className="form-label">Email</label>
                <input type="email" className="form-input min-h-[44px]" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label className="form-label">Account / Company</label>
                <select className="form-input min-h-[44px] text-xs" value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value })}>
                  <option value="">-- Optional Account --</option>
                  {accountsList.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">Designation / Role</label>
                <input className="form-input min-h-[44px]" placeholder="e.g. Founder, Marketing Head" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
              </div>
            </div>
            <DynamicCustomFields
              entityType="contact"
              values={form.custom_data}
              onChange={(cd) => setForm({ ...form, custom_data: cd })}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNew(false)} className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]">Cancel</button>
              <button type="submit" disabled={createMutation.isPending} className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]">
                {createMutation.isPending ? 'Saving...' : 'Save Contact'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Merge Contacts Modal */}
      {showMerge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
            <h2 className="font-display text-lg font-bold">Merge Duplicate Contacts</h2>
            <div>
              <label className="form-label">Duplicate (will be archived)</label>
              <select className="form-input min-h-[44px] text-xs" value={mergeSource} onChange={(e) => setMergeSource(e.target.value)}>
                <option value="">Select source...</option>
                {contacts.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name} ({c.phone || c.email})</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Primary (keeps all deals &amp; history)</label>
              <select className="form-input min-h-[44px] text-xs" value={mergeTarget} onChange={(e) => setMergeTarget(e.target.value)}>
                <option value="">Select target...</option>
                {contacts.map((c) => <option key={c.id} value={c.id}>{c.first_name} {c.last_name} ({c.phone || c.email})</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowMerge(false)} className="btn-secondary !text-xs !py-2.5 px-4 min-h-[44px]">Cancel</button>
              <button
                type="button"
                disabled={!mergeSource || !mergeTarget || mergeSource === mergeTarget || mergeMutation.isPending}
                onClick={() => mergeMutation.mutate()}
                className="btn-primary !text-xs !py-2.5 px-5 min-h-[44px]"
              >
                {mergeMutation.isPending ? 'Merging...' : 'Merge Contacts'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contact 360 Drawer */}
      <AnimatePresence>
        {activeContact && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={CRM_MOTION.fast} onClick={() => setActiveContact(null)} className="fixed inset-0 bg-black/50" />
            <motion.div variants={DRAWER_RIGHT_VARIANTS} initial="initial" animate="animate" exit="exit" className="relative z-10 w-full md:w-[480px] h-full bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] flex flex-col">
              <div className="p-5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">{activeContact.first_name} {activeContact.last_name}</h2>
                  <p className="text-xs text-[var(--text-muted)]">{activeContact.phone} · {activeContact.email}</p>
                </div>
                <button type="button" onClick={() => setActiveContact(null)} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)]">
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {(activeContact.custom_data?.meta_ads || activeContact.source === 'meta_lead_ad') && (
                  <div className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#1877F2]/10 text-[#1877F2]">
                        Meta · {activeContact.custom_data?.meta_ads?.campaign_name || 'Meta Lead Ad'}
                      </span>
                      {activeContact.custom_data?.meta_ads?.ad_name && (
                        <div className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
                          Ad: {activeContact.custom_data.meta_ads.ad_name}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {activeContact.custom_data?.meta_ads?.ad_id && (
                        <a
                          href={getMetaAdUrl('', activeContact.custom_data.meta_ads.ad_id)}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <span>Open Ad in Meta</span>
                          <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <Link
                        to="/crm/ads/meta/campaigns/new?audience_stage=contacts"
                        className="min-h-[36px] px-2.5 rounded-lg bg-[#1877F2] text-white text-[11px] font-semibold inline-flex items-center"
                      >
                        Launch Retargeting Ad
                      </Link>
                    </div>
                  </div>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (noteText.trim()) addNoteMutation.mutate(noteText.trim());
                  }}
                  className="space-y-2"
                >
                  <textarea rows={2} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add contact note..." className="form-input text-xs" />
                  <button type="submit" disabled={!noteText.trim()} className="btn-primary !text-xs !py-2 px-4 min-h-[40px]">Add Note</button>
                </form>
                <div className="space-y-2">
                  {(activitiesQuery.data?.results || []).map((a) => (
                    <div key={a.id} className="p-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs">
                      <div className="font-semibold">{a.subject}</div>
                      {a.body && <p className="text-[var(--text-muted)] mt-1">{a.body}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
