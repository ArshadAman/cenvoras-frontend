import React, { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Bars3Icon,
  BriefcaseIcon,
  BuildingOffice2Icon,
  ChartBarIcon,
  ClipboardDocumentCheckIcon,
  Cog6ToothIcon,
  DocumentTextIcon,
  FolderOpenIcon,
  GlobeAltIcon,
  PhoneArrowUpRightIcon,
  SparklesIcon,
  UserGroupIcon,
  UsersIcon,
  XMarkIcon,
  ArrowRightOnRectangleIcon,
  ArrowsRightLeftIcon,
  ChevronDownIcon,
  ClockIcon,
  CalendarDaysIcon,
  BanknotesIcon,
  AdjustmentsHorizontalIcon,
  BuildingOfficeIcon,
} from '@heroicons/react/24/outline';
import BrandLogo from '../components/common/BrandLogo';
import { CRM_MOTION, SHEET_BOTTOM_VARIANTS, TAP_FEEDBACK } from '../styles/crmMotionTokens';
import { performFullLogout, switchPortalSurface } from '../utils/appSurface';

const CRM_NAV_ITEMS = [
  { to: '/crm/dashboard', label: 'Smart Dashboard', shortLabel: 'Home', icon: ChartBarIcon },
  { to: '/lead-ops/dashboard', label: 'Lead Ops & Calling', shortLabel: 'Calls', icon: PhoneArrowUpRightIcon },
  { to: '/crm/deals', label: 'Deals Pipeline', shortLabel: 'Deals', icon: BriefcaseIcon },
  { to: '/crm/contacts', label: 'Contacts', shortLabel: 'Contacts', icon: UsersIcon },
  { to: '/crm/accounts', label: 'Accounts', shortLabel: 'Accounts', icon: BuildingOffice2Icon },
  { to: '/crm/tasks', label: 'Tasks & Agenda', shortLabel: 'Tasks', icon: ClipboardDocumentCheckIcon },
  { to: '/crm/billing', label: 'Quotes & Billing', shortLabel: 'Billing', icon: DocumentTextIcon },
  { to: '/crm/webforms', label: 'Web Forms', shortLabel: 'Forms', icon: GlobeAltIcon },
  { to: '/crm/templates', label: 'Templates & Scripts', shortLabel: 'Templates', icon: FolderOpenIcon },
  { to: '/lead-ops/groups', label: 'Lead Groups', shortLabel: 'Groups', icon: UserGroupIcon },
  { to: '/crm/settings', label: 'CRM Settings', shortLabel: 'Settings', icon: Cog6ToothIcon },
];

const CRM_HRMS_ITEMS = [
  { to: '/hr/dashboard', label: 'HR Dashboard', icon: ChartBarIcon },
  { to: '/hr/employees', label: 'Employees', icon: UsersIcon },
  { to: '/hr/departments', label: 'Departments', icon: BuildingOfficeIcon },
  { to: '/hr/attendance', label: 'Attendance', icon: ClockIcon },
  { to: '/hr/leave-applications', label: 'Leave', icon: CalendarDaysIcon },
  { to: '/hr/payroll-runs', label: 'Payroll', icon: BanknotesIcon },
  { to: '/hr/settings', label: 'HR Settings', icon: AdjustmentsHorizontalIcon },
];

const MOBILE_PRIMARY_TABS = [
  CRM_NAV_ITEMS[0], // Dashboard
  CRM_NAV_ITEMS[1], // Calls
  CRM_NAV_ITEMS[2], // Deals
  CRM_NAV_ITEMS[5], // Tasks
];

export default function CrmLayout({ onLogout }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [hrmsOpen, setHrmsOpen] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname.startsWith('/hr') : false
  );
  const location = useLocation();
  const navigate = useNavigate();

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
      <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] font-body flex overflow-x-hidden">
        {/* Desktop Persistent Sidebar (>= 1024px) */}
        <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] sticky top-0 h-[100dvh]">
          <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2 min-w-0">
              <BrandLogo className="h-8 w-auto" />
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                CRM
              </span>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {CRM_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors min-h-[40px] ${
                    isActive
                      ? 'text-[var(--text-on-accent)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]/60'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="crm-nav-pill"
                      transition={CRM_MOTION.springResponsive}
                      className="absolute inset-0 rounded-xl bg-[var(--accent-primary)] shadow-sm"
                    />
                  )}
                  <Icon className="w-4 h-4 relative z-10 shrink-0" />
                  <span className="relative z-10 truncate">{item.label}</span>
                </NavLink>
              );
            })}

            <div className="pt-3 mt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setHrmsOpen((prev) => !prev)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <span>HRMS</span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${hrmsOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {hrmsOpen && (
                <div className="mt-1 space-y-1">
                  {CRM_HRMS_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname.startsWith(item.to);
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={`flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-colors min-h-[38px] ${
                          isActive
                            ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]/60'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          <div className="p-3 border-t border-[var(--border-subtle)] space-y-1.5">
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={handleSwitchToErp}
              className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)] transition-colors cursor-pointer"
            >
              <ArrowsRightLeftIcon className="w-4 h-4 shrink-0" />
              <span>Switch to Cenvora ERP</span>
            </motion.button>
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={handleLogout}
              className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors cursor-pointer"
            >
              <ArrowRightOnRectangleIcon className="w-4 h-4 shrink-0" />
              <span>Sign Out</span>
            </motion.button>
          </div>
        </aside>

        {/* Tablet Compact Icon Rail (768px - 1023px) */}
        <aside className="hidden md:flex lg:hidden flex-col w-[68px] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] sticky top-0 h-[100dvh] items-center py-3">
          <div className="mb-4 flex flex-col items-center gap-1">
            <SparklesIcon className="w-6 h-6 text-[var(--accent-primary)]" />
            <span className="text-[9px] font-mono font-bold uppercase text-[var(--accent-primary)]">CRM</span>
          </div>
          <nav className="flex-1 overflow-y-auto space-y-1.5 w-full px-2">
            {CRM_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.label}
                  className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                    isActive
                      ? 'bg-[var(--accent-primary)] text-[var(--text-on-accent)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </NavLink>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
          >
            <ArrowRightOnRectangleIcon className="w-5 h-5" />
          </button>
        </aside>

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Mobile Sticky Top Bar (< 768px) */}
          <header className="md:hidden sticky top-0 z-30 h-14 px-4 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BrandLogo className="h-7 w-auto" />
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                CRM
              </span>
            </div>
            <motion.button
              type="button"
              {...TAP_FEEDBACK}
              onClick={() => setMoreOpen(true)}
              aria-label="Open CRM menu"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-primary)]"
            >
              <Bars3Icon className="w-5 h-5" />
            </motion.button>
          </header>

          <main className="flex-1 w-full max-w-[1600px] mx-auto p-4 sm:p-6 pb-24 md:pb-8">
            <Outlet />
          </main>
        </div>

        {/* Mobile Bottom Tab Bar (< 768px) */}
        <nav
          aria-label="Mobile CRM navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] grid grid-cols-5 px-1 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))]"
        >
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
                className="relative z-10 w-full max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
              >
                <div className="w-10 h-1 rounded-full bg-[var(--border-subtle)] mx-auto mb-4" />
                <div className="flex items-center justify-between mb-4">
                  <span className="font-display text-base font-bold">CRM Workspace</span>
                  <button
                    type="button"
                    onClick={() => setMoreOpen(false)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--text-muted)]"
                  >
                    <XMarkIcon className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {CRM_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMoreOpen(false)}
                        className="min-h-[48px] flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs font-semibold text-[var(--text-primary)]"
                      >
                        <Icon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--border-subtle)]">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    HRMS
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {CRM_HRMS_ITEMS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => setMoreOpen(false)}
                          className="min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] text-xs font-semibold text-[var(--text-primary)]"
                        >
                          <Icon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] flex gap-2">
                  <button
                    type="button"
                    onClick={handleSwitchToErp}
                    className="flex-1 min-h-[44px] rounded-xl border border-[var(--border-subtle)] text-xs font-semibold flex items-center justify-center gap-2"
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
