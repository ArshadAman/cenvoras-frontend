import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useIsFetching, useIsMutating, useQuery } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  AdjustmentsHorizontalIcon,
  ArrowRightOnRectangleIcon,
  ArrowsRightLeftIcon,
  BanknotesIcon,
  Bars3Icon,
  BoltIcon,
  BriefcaseIcon,
  BuildingOffice2Icon,
  BuildingOfficeIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  ChevronDownIcon,
  ClipboardDocumentCheckIcon,
  ClockIcon,
  Cog6ToothIcon,
  DocumentDuplicateIcon,
  DocumentTextIcon,
  FolderOpenIcon,
  GlobeAltIcon,
  MagnifyingGlassIcon,
  MegaphoneIcon,
  PhoneArrowUpRightIcon,
  PhotoIcon,
  ShieldCheckIcon,
  UserGroupIcon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import BrandLogo from '../components/common/BrandLogo';
import ThemeToggle from '../components/common/ThemeToggle';
import { LiveBeacon } from '../components/common/BrandMarks';
import { getSubscriptionEntitlements } from '../api/subscription';
import { crmApi } from '../api/crm';
import { UnderDevBadge } from '../components/crm/MetaDevBanner';
import { CRM_MOTION, SHEET_BOTTOM_VARIANTS, TAP_FEEDBACK } from '../styles/crmMotionTokens';
import { performFullLogout, switchPortalSurface } from '../utils/appSurface';

const CRM_NAV_GROUPS = [
  {
    title: 'Overview',
    items: [
      { to: '/crm/dashboard', label: 'Smart Dashboard', shortLabel: 'Home', icon: ChartBarIcon },
    ],
  },
  {
    title: 'Pipeline & Clients',
    items: [
      { to: '/crm/deals', label: 'Deals Pipeline', shortLabel: 'Deals', icon: BriefcaseIcon },
      { to: '/crm/contacts', label: 'Contacts', shortLabel: 'Contacts', icon: UsersIcon },
      { to: '/crm/accounts', label: 'Accounts', shortLabel: 'Accounts', icon: BuildingOffice2Icon },
      { to: '/crm/tasks', label: 'Tasks & Agenda', shortLabel: 'Tasks', icon: ClipboardDocumentCheckIcon },
    ],
  },
  {
    title: 'Lead Ops & Outreach',
    items: [
      { to: '/lead-ops/dashboard', label: 'Lead Ops & Calling', shortLabel: 'Calls', icon: PhoneArrowUpRightIcon },
      { to: '/lead-ops/groups', label: 'Lead Groups', shortLabel: 'Groups', icon: UserGroupIcon },
      { to: '/crm/webforms', label: 'Web Forms', shortLabel: 'Forms', icon: GlobeAltIcon },
      { to: '/crm/templates', label: 'Templates & Scripts', shortLabel: 'Templates', icon: FolderOpenIcon },
      { to: '/crm/inbox', label: 'Unified Inbox', shortLabel: 'Inbox', icon: BoltIcon },
      { to: '/crm/helpdesk', label: 'Helpdesk & KB', shortLabel: 'Support', icon: ClipboardDocumentCheckIcon },
      { to: '/crm/scheduling', label: 'Scheduling & Crew', shortLabel: 'Schedule', icon: CalendarDaysIcon },
      { to: '/crm/automations', label: 'Automations & Referrals', shortLabel: 'Flows', icon: BoltIcon },
    ],
  },
  {
    title: 'Billing & HR',
    items: [
      { to: '/crm/billing', label: 'Quotes & Billing', shortLabel: 'Billing', icon: DocumentTextIcon },
      { to: '/crm/approvals', label: 'Client Approvals', shortLabel: 'Approvals', icon: ShieldCheckIcon },
      { to: '/crm/profit', label: 'Deal Profit', shortLabel: 'Profit', icon: BanknotesIcon },
      { to: '/hr/dashboard', label: 'HR Dashboard', icon: ChartBarIcon },
      { to: '/hr/employees', label: 'Employees', icon: UsersIcon },
      { to: '/hr/departments', label: 'Departments', icon: BuildingOfficeIcon },
      { to: '/hr/attendance', label: 'Attendance', icon: ClockIcon },
      { to: '/hr/leave-applications', label: 'Leave', icon: CalendarDaysIcon },
      { to: '/hr/payroll-runs', label: 'Payroll', icon: BanknotesIcon },
      { to: '/hr/settings', label: 'HR Settings', icon: AdjustmentsHorizontalIcon },
    ],
  },
  {
    title: 'Governance',
    items: [
      { to: '/crm/settings', label: 'CRM Settings', shortLabel: 'Settings', icon: Cog6ToothIcon },
      { to: '/crm/settings/portal', label: 'Client Portal', shortLabel: 'Portal', icon: GlobeAltIcon },
    ],
  },
];

const ADS_AND_GROWTH_GROUP = {
  title: 'Ads & Growth',
  isUnderDev: true,
  items: [
    { to: '/crm/ads/meta/campaigns', label: 'Ads Manager', shortLabel: 'Ads', icon: MegaphoneIcon },
    { to: '/crm/ads/meta/media', label: 'Ad Media Library', shortLabel: 'Media', icon: PhotoIcon },
    { to: '/crm/ads/meta/rules', label: 'Automation Rules', shortLabel: 'Rules', icon: ShieldCheckIcon },
    { to: '/crm/ads/meta/forms', label: 'Lead Forms & Backfill', shortLabel: 'Forms', icon: DocumentDuplicateIcon },
    { to: '/crm/ads/meta/audiences', label: 'Custom Audiences', shortLabel: 'Audiences', icon: UserGroupIcon },
    { to: '/crm/ads/meta/events', label: 'Conversions & Webhooks', shortLabel: 'Events', icon: BoltIcon },
  ],
};

const FLAT_NAV_ITEMS = CRM_NAV_GROUPS.flatMap((g) => g.items);

const MOBILE_PRIMARY_TABS = [
  FLAT_NAV_ITEMS.find((i) => i.to === '/crm/dashboard'),
  FLAT_NAV_ITEMS.find((i) => i.to === '/lead-ops/dashboard'),
  FLAT_NAV_ITEMS.find((i) => i.to === '/crm/deals'),
  FLAT_NAV_ITEMS.find((i) => i.to === '/crm/tasks'),
].filter(Boolean);

export default function CrmLayout({ onLogout }) {
  const isFetching = useIsFetching();
  const isMutating = useIsMutating();
  const isSyncing = isFetching + isMutating > 0;
  const location = useLocation();
  const navigate = useNavigate();

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('crm_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [collapsedGroups, setCollapsedGroups] = useState(() => {
    try {
      const saved = localStorage.getItem('crm_collapsed_groups');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const metaConnsQuery = useQuery({
    queryKey: ['crm', 'meta', 'connections'],
    queryFn: crmApi.listMetaConnections,
    staleTime: 60_000,
    retry: false,
  });
  const metaConns = metaConnsQuery.data?.results || metaConnsQuery.data || [];
  const hasConnectedMetaAds = Array.isArray(metaConns) && metaConns.some((c) => c.status !== 'disconnected');

  const crmSettingsQuery = useQuery({
    queryKey: ['crm', 'settings'],
    queryFn: crmApi.getSettings,
    staleTime: 60_000,
    retry: false,
  });
  const term = crmSettingsQuery.data?.terminology_labels || {};

  const navGroups = useMemo(() => {
    const labelMap = {
      '/crm/deals': term.deals ? `${term.deals} Pipeline` : null,
      '/crm/contacts': term.contacts || null,
      '/crm/accounts': term.accounts || null,
      '/crm/tasks': term.tasks ? `${term.tasks} & Agenda` : null,
      '/crm/billing': term.quotes && term.invoices ? `${term.quotes} & ${term.invoices}` : null,
    };
    const localized = CRM_NAV_GROUPS.map((g) => ({
      ...g,
      items: g.items.map((item) =>
        labelMap[item.to] ? { ...item, label: labelMap[item.to] } : item
      ),
    }));
    if (!hasConnectedMetaAds) return localized;
    const out = [];
    for (const g of localized) {
      out.push(g);
      if (g.title === 'Lead Ops & Outreach') {
        out.push(ADS_AND_GROWTH_GROUP);
      }
    }
    return out;
  }, [hasConnectedMetaAds, term.accounts, term.contacts, term.deals, term.invoices, term.quotes, term.tasks]);

  const [moreOpen, setMoreOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [footerMenuOpen, setFooterMenuOpen] = useState(false);
  const footerMenuRef = useRef(null);

  const { data: subscriptionData } = useQuery({
    queryKey: ['subscription-entitlements'],
    queryFn: getSubscriptionEntitlements,
    staleTime: 60_000,
  });
  const planName = subscriptionData?.data?.plan?.name || subscriptionData?.plan?.name || 'CRM';

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('crm_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const toggleGroup = (title) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [title]: !prev[title] };
      try {
        localStorage.setItem('crm_collapsed_groups', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
        e.preventDefault();
        toggleCollapsed();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickJumpOpen((v) => !v);
        setQuickQuery('');
      }
      if (e.key === 'Escape') {
        setQuickJumpOpen(false);
        setFooterMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!footerMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (footerMenuRef.current && !footerMenuRef.current.contains(e.target)) {
        setFooterMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [footerMenuOpen]);

  const filteredQuickItems = useMemo(() => {
    const allItems = navGroups.flatMap((g) => g.items);
    const q = quickQuery.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) => item.label.toLowerCase().includes(q) || item.to.toLowerCase().includes(q)
    );
  }, [navGroups, quickQuery]);

  const handleLogout = () => {
    void onLogout;
    performFullLogout();
  };

  const handleSwitchToErp = async () => {
    try {
      await switchPortalSurface('erp', navigate);
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        'Could not switch to Cenvora ERP. Please check your ERP subscription.';
      toast.error(msg);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] font-body flex flex-col md:flex-row overflow-hidden">
        {/* Background Texture Grid (ERP Parity) */}
        <div className="fixed inset-0 bg-grid z-0 pointer-events-none opacity-40" />
        {/* Mobile Top Bar */}
        <header className="md:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <BrandLogo className="h-7 w-auto" />
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              CRM
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle showLabel={false} />
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-label="Open CRM navigation menu"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--text-primary)] hover:bg-[var(--bg-primary)] cursor-pointer"
            >
              <Bars3Icon className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Desktop & Tablet Collapsible Sidebar (Parity with ERP Layout.jsx) */}
        <aside
          className={`hidden md:flex flex-col shrink-0 glass-sidebar z-30 h-full transition-all duration-300 ${
            isCollapsed ? 'w-20' : 'w-72'
          }`}
        >
          {/* Brand Header + Collapse Toggle */}
          <div className={`h-16 flex items-center border-b border-[var(--border-default)] shrink-0 ${isCollapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
            {!isCollapsed && (
              <div className="flex items-center gap-2 min-w-0">
                <BrandLogo className="h-8 w-auto" />
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border border-[var(--accent-primary)]/25">
                  CRM
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={toggleCollapsed}
              title={isCollapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer"
            >
              {isCollapsed ? (
                <ChevronDoubleRightIcon className="w-4 h-4" />
              ) : (
                <ChevronDoubleLeftIcon className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Quick Jump (Cmd+K) */}
          <div className={`pt-3 pb-1 shrink-0 ${isCollapsed ? 'px-2 flex justify-center' : 'px-3.5'}`}>
            <button
              type="button"
              onClick={() => {
                setQuickJumpOpen(true);
                setQuickQuery('');
              }}
              aria-label="Quick search CRM routes"
              className={`flex items-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50 transition-colors cursor-pointer ${
                isCollapsed ? 'w-11 h-11 justify-center' : 'w-full justify-between px-3 py-2.5'
              }`}
            >
              <span className="flex items-center gap-2">
                <MagnifyingGlassIcon className="w-4 h-4 shrink-0" />
                {!isCollapsed && <span>Quick jump…</span>}
              </span>
              {!isCollapsed && (
                <kbd className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                  ⌘K
                </kbd>
              )}
            </button>
          </div>

          {/* Grouped Navigation */}
          <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
            {navGroups.map((group) => {
              const groupCollapsed = Boolean(collapsedGroups[group.title]);
              return (
                <div key={group.title} className="space-y-1">
                  {!isCollapsed && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.title)}
                      className="w-full flex items-center justify-between px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {group.title}
                        {group.isUnderDev && <UnderDevBadge />}
                      </span>
                      <ChevronDownIcon
                        className={`w-3.5 h-3.5 transition-transform duration-200 ${groupCollapsed ? '-rotate-90' : ''}`}
                      />
                    </button>
                  )}

                  {(!groupCollapsed || isCollapsed) && (
                    <div className="space-y-1">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const isActive = location.pathname.startsWith(item.to);
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            title={item.label}
                            className={`relative group flex items-center rounded-xl transition-all duration-150 ${
                              isCollapsed ? 'justify-center p-2.5 min-h-[44px]' : 'gap-3 px-3 py-2.5 min-h-[42px]'
                            } ${
                              isActive
                                ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--accent-primary)] font-semibold shadow-sm'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 border border-transparent font-medium'
                            }`}
                          >
                            <Icon
                              className={`w-5 h-5 shrink-0 transition-colors ${
                                isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                              }`}
                            />
                            {!isCollapsed && (
                              <span className="text-sm truncate flex-1">{item.label}</span>
                            )}
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Bottom Workspace Dock (ERP Parity) */}
          <div
            ref={footerMenuRef}
            className={`relative shrink-0 pt-2.5 pb-3.5 border-t border-[var(--border-default)] ${
              isCollapsed ? 'px-2 flex flex-col items-center space-y-2' : 'px-3.5 space-y-2'
            }`}
          >
            <AnimatePresence>
              {footerMenuOpen && !isCollapsed && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={CRM_MOTION.fast}
                  className="absolute bottom-full left-3.5 right-3.5 mb-2 z-[60] rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-xl shadow-2xl p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-subtle)]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <LiveBeacon isSyncing={isSyncing} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {isSyncing ? 'Syncing workspace…' : 'Workspace live'}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] truncate">
                          {planName} plan
                        </div>
                      </div>
                    </div>
                    <ThemeToggle showLabel={false} />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFooterMenuOpen(false);
                      handleSwitchToErp();
                    }}
                    className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-primary)] transition-colors cursor-pointer"
                  >
                    <ArrowsRightLeftIcon className="w-4 h-4 shrink-0 text-[var(--accent-primary)]" />
                    <span>Switch to Cenvora ERP</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {!isCollapsed ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFooterMenuOpen((v) => !v)}
                  className="flex-1 min-w-0 min-h-[42px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]/50 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <LiveBeacon isSyncing={isSyncing} />
                    <span className="truncate">{planName}</span>
                  </span>
                  <ChevronDownIcon className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform ${footerMenuOpen ? 'rotate-0' : 'rotate-180'}`} />
                </button>
                <motion.button
                  type="button"
                  {...TAP_FEEDBACK}
                  onClick={handleLogout}
                  title="Sign Out"
                  aria-label="Sign Out"
                  className="min-h-[42px] px-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <ArrowRightOnRectangleIcon className="w-4 h-4" />
                  <span>Sign Out</span>
                </motion.button>
              </div>
            ) : (
              <>
                <ThemeToggle showLabel={false} />
                <button
                  type="button"
                  onClick={handleSwitchToErp}
                  title="Switch to Cenvora ERP"
                  aria-label="Switch to Cenvora ERP"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <ArrowsRightLeftIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign Out"
                  aria-label="Sign Out"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                >
                  <ArrowRightOnRectangleIcon className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </aside>

        {/* Main Content Canvas (Intentional Breathing Room) */}
        <main className="flex-1 min-w-0 overflow-y-auto relative z-10">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 md:pb-8">
            <Outlet />
          </div>
        </main>

        {/* Mobile Bottom Tab Bar (< 768px) */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 px-2 bg-[var(--bg-surface)]/95 backdrop-blur-xl border-t border-[var(--border-default)] grid grid-cols-5 items-center pb-[env(safe-area-inset-bottom)]">
          {MOBILE_PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname.startsWith(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition-colors ${
                  isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.shortLabel}</span>
              </NavLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold text-[var(--text-muted)] cursor-pointer"
          >
            <Bars3Icon className="w-5 h-5" />
            <span>More</span>
          </button>
        </nav>

        {/* Quick Jump Command Modal (Cmd+K) */}
        <AnimatePresence>
          {quickJumpOpen && (
            <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/60 backdrop-blur-xs">
              <motion.div
                initial={{ opacity: 0, scale: 0.96, y: -8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: -8 }}
                transition={CRM_MOTION.fast}
                className="w-full max-w-lg rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
              >
                <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[var(--border-subtle)]">
                  <MagnifyingGlassIcon className="w-4 h-4 text-[var(--text-muted)]" />
                  <input
                    autoFocus
                    type="text"
                    value={quickQuery}
                    onChange={(e) => setQuickQuery(e.target.value)}
                    placeholder="Jump to CRM, Lead Ops, or HRMS page..."
                    className="flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setQuickJumpOpen(false)}
                    aria-label="Close quick jump"
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <XMarkIcon className="w-4 h-4" />
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto p-2 space-y-1">
                  {filteredQuickItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.to}
                        type="button"
                        onClick={() => {
                          setQuickJumpOpen(false);
                          navigate(item.to);
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-primary)] cursor-pointer text-left"
                      >
                        <Icon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                        <span className="flex-1">{item.label}</span>
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">{item.to}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Mobile "More" Bottom Sheet */}
        <AnimatePresence>
          {moreOpen && (
            <div className="md:hidden fixed inset-0 z-50 flex items-end">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={CRM_MOTION.fast}
                onClick={() => setMoreOpen(false)}
                className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              />
              <motion.div
                variants={SHEET_BOTTOM_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={0.2}
                onDragEnd={(_, info) => {
                  if (info.offset.y > 90 || info.velocity.y > 400) {
                    setMoreOpen(false);
                  }
                }}
                className="relative z-10 w-full max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-[var(--bg-surface)] border-t border-[var(--border-default)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-5"
              >
                <div className="w-10 h-1 rounded-full bg-[var(--border-subtle)] mx-auto" />
                <div className="flex items-center justify-between">
                  <span className="font-display text-base font-bold">CRM Workspace</span>
                  <button
                    type="button"
                    onClick={() => setMoreOpen(false)}
                    aria-label="Close workspace drawer"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--text-muted)]"
                  >
                    <XMarkIcon className="w-5 h-5" />
                  </button>
                </div>

                {navGroups.map((group) => (
                  <div key={group.title} className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] inline-flex items-center gap-1.5">
                      {group.title}
                      {group.isUnderDev && <UnderDevBadge />}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        return (
                          <NavLink
                            key={item.to}
                            to={item.to}
                            onClick={() => setMoreOpen(false)}
                            className="min-h-[46px] flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs font-semibold text-[var(--text-primary)]"
                          >
                            <Icon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="pt-4 border-t border-[var(--border-subtle)] flex gap-2">
                  <button
                    type="button"
                    onClick={handleSwitchToErp}
                    className="flex-1 min-h-[44px] rounded-xl border border-[var(--border-default)] text-xs font-semibold flex items-center justify-center gap-2"
                  >
                    <ArrowsRightLeftIcon className="w-4 h-4" />
                    <span>Switch to ERP</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger)] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <ArrowRightOnRectangleIcon className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
