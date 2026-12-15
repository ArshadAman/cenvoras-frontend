import { canAccessModule } from '../utils/modulePermissions';
import React, { useState, useEffect, useRef } from "react";
import ErrorBoundary from './ErrorBoundary'
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion as Motion } from 'framer-motion';
import { EASE_SMOOTH } from './motion/motionTokens';
import { useQuery, useIsFetching, useIsMutating } from '@tanstack/react-query';
import { LiveBeacon } from './common/BrandMarks';
import { getUserProfile } from '../api/users';
import GstStatusConfirmBanner from './GstStatusConfirmBanner';
import { getSubscriptionEntitlements } from '../api/subscription';
import UpgradePromptModal from './subscription/UpgradePromptModal';
import { getCountryCode } from '../utils/currency';
import { 
  ChartBarIcon, 
  CurrencyRupeeIcon, 
  ShoppingBagIcon, 
  CubeIcon, 
  UsersIcon, 
  BookOpenIcon,
  UserIcon,
  BanknotesIcon,
  Bars3Icon,
  XMarkIcon,
  BeakerIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  Cog6ToothIcon,
  ArrowUturnLeftIcon,
  ArrowUturnRightIcon,
  ReceiptPercentIcon,
  BuildingLibraryIcon,
  ScaleIcon,
  ShieldCheckIcon,
  ChatBubbleLeftRightIcon,
  BuildingOfficeIcon,
  BriefcaseIcon,
  ClockIcon,
  CalendarDaysIcon,
  FolderIcon,
  AdjustmentsHorizontalIcon,
  GiftIcon,
  TruckIcon,
  ChevronDownIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  ArrowRightOnRectangleIcon,
  MagnifyingGlassIcon,
  CommandLineIcon,
  PhoneArrowUpRightIcon,
  UserGroupIcon,
  ArrowsRightLeftIcon,
  CircleStackIcon,
} from '@heroicons/react/24/outline';
import { getUserRole } from "../utils/auth";
import { performFullLogout, switchPortalSurface } from "../utils/appSurface";
import OnboardingWizard from './OnboardingWizard';
import CommandPalette from './common/CommandPalette';
import KeyboardShortcutsModal from './common/KeyboardShortcutsModal';
import ThemeToggle from './common/ThemeToggle';
import BrandLogo from './common/BrandLogo';

export default function Layout({ children, onLogout }) {
  const isFetching = useIsFetching();
  const isMutating = useIsMutating();
  const isSyncing = isFetching + isMutating > 0;
  const location = useLocation();
  const navigate = useNavigate();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const [isFooterMenuOpen, setIsFooterMenuOpen] = useState(false);
  const footerMenuRef = useRef(null);

  useEffect(() => {
    setIsFooterMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isFooterMenuOpen) return undefined;
    const handlePointerDown = (e) => {
      if (footerMenuRef.current && !footerMenuRef.current.contains(e.target)) {
        setIsFooterMenuOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setIsFooterMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isFooterMenuOpen]);

  const toggleSidebar = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("sidebar_collapsed", String(next));
      } catch {}
      return next;
    });
  };

  // Keyboard shortcut Ctrl+B or Cmd+B to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);

  // Keyboard shortcut Ctrl+K or Cmd+K to toggle Command Palette
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }
      if (e.key === '?' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) {
          return;
        }
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const [collapsedSections, setCollapsedSections] = useState(() => {
    try {
      const saved = localStorage.getItem("sidebar_collapsed_sections");
      const parsed = saved ? JSON.parse(saved) : {};
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch {
      return {};
    }
  });

  const toggleSection = (title) => {
    setCollapsedSections((prev) => {
      const safePrev = (prev && typeof prev === 'object') ? prev : {};
      const updated = { ...safePrev, [title]: !safePrev[title] };
      try {
        localStorage.setItem("sidebar_collapsed_sections", JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };
  const isSigningOutRef = React.useRef(false);
  const handleSignOut = () => {
    isSigningOutRef.current = true;
    if (onLogout) {
      onLogout();
    } else {
      performFullLogout();
    }
  };
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [upgradeModal, setUpgradeModal] = useState({
    open: false,
    title: 'Upgrade required',
    featureName: '',
    description: '',
    targetPlanName: 'Pro',
    targetPlanCode: 'pro',
    ctaLabel: '',
    subtitle: '',
  });

  const role = getUserRole();
  const country = getCountryCode();

  // Intercept browser back button to close the mobile drawer menu instead of navigating back in browser history
  useEffect(() => {
    if (!isMobileMenuOpen) return;

    const stateObj = { mobileMenuOpen: true };
    window.history.pushState(stateObj, '');

    const handlePopState = () => {
      setIsMobileMenuOpen(false);
    };
    const handleEscKey = (e) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleEscKey);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleEscKey);
      if (!isSigningOutRef.current && window.history.state && window.history.state.mobileMenuOpen) {
        window.history.back();
      }
    };
  }, [isMobileMenuOpen]);

  // Intercept browser back button to close the upgrade modal instead of navigating back in browser history
  useEffect(() => {
    if (!upgradeModal.open) return;

    const stateObj = { upgradeModalOpen: true };
    window.history.pushState(stateObj, '');

    const handlePopState = () => {
      setUpgradeModal(prev => ({ ...prev, open: false }));
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (!isSigningOutRef.current && window.history.state && window.history.state.upgradeModalOpen) {
        window.history.back();
      }
    };
  }, [upgradeModal.open]);

  const navigationGroups = [
    {
      title: "Overview",
      items: [
        { path: "/dashboard", label: "Dashboard", icon: ChartBarIcon, roles: [] }
      ]
    },
    {
      title: "Sales & Trade",
      items: [
        { path: "/sales", label: "Sales Invoices", icon: CurrencyRupeeIcon, roles: [] },
        { path: "/quotations", label: "Quotations", icon: DocumentTextIcon, roles: [], upgradePlan: 'Pro', upgradeText: 'Quotations are available on Pro and above.' },
        { path: "/sales-orders", label: "Sales Orders", icon: ShoppingBagIcon, roles: [] },
        { path: "/delivery-challans", label: "Delivery Challans", icon: TruckIcon, roles: [] },
        { path: "/credit-notes", label: "Credit Notes", icon: ArrowUturnLeftIcon, roles: [] },
        { path: "/warranty", label: "Warranty", icon: ShieldCheckIcon, roles: [] },
        { path: "/customers", label: "Customers", icon: UsersIcon, roles: [] },
        { path: "/vendors", label: "Vendors", icon: UsersIcon, roles: [] },
      ]
    },
    {
      title: "Purchasing",
      items: [
        { path: "/purchase", label: "Purchase Bills", icon: ShoppingBagIcon, roles: [] },
        { path: "/purchase-orders", label: "Purchase Orders", icon: BuildingLibraryIcon, roles: [] },
        { path: "/vendor-payments", label: "Vendor Payments", icon: BuildingLibraryIcon, roles: [] },
        { path: "/debit-notes", label: "Debit Notes", icon: ArrowUturnRightIcon, roles: [] },
      ]
    },
    {
      title: "Inventory & Logistics",
      items: [
        { path: "/inventory", label: "Inventory", icon: CubeIcon, roles: [] },
        { path: "/stock-journals", label: "Stock Journals", icon: ClipboardDocumentListIcon, roles: [] },
        { path: "/warehouses", label: "Warehouses", icon: CubeIcon, roles: [], featureKey: 'warehouse', upgradePlan: 'Business', upgradeText: 'Warehouses are available on the Business plan.' },
        { path: "/boms", label: "Bill of Materials", icon: ClipboardDocumentListIcon, roles: [] },
        { path: "/inventory/barcodes", label: "Barcodes", icon: CubeIcon, roles: [] },
      ]
    },
    {
      title: "Financials",
      items: [
        { path: "/payments", label: "Payments", icon: BanknotesIcon, roles: [] },
        { path: "/ledger", label: "Ledger", icon: BookOpenIcon, roles: [] },
        { path: "/reports/trial-balance", label: "Trial Balance", icon: ScaleIcon, roles: [] },
        { path: "/reports", label: "Reports", icon: ChartBarIcon, roles: [] },
        { path: "/gst", label: country === 'IN' ? "GST Dashboard" : "Tax & VAT", icon: ReceiptPercentIcon, roles: [] },
        { path: "/gst-hsn-guide", label: country === 'IN' ? "HSN & GST Guide" : "Tax Codes Guide", icon: BookOpenIcon, roles: [] },
      ]
    },
    {
      title: "HRMS",
      items: [
        { path: "/hr/dashboard", label: "Dashboard", icon: ChartBarIcon, roles: [] },
        { path: "/hr/employees", label: "Employees", icon: UsersIcon, roles: [] },
        { path: "/hr/payroll", label: "Payroll", icon: CurrencyRupeeIcon, roles: [] },
        { path: "/hr/attendance", label: "Attendance", icon: ClockIcon, roles: [] },
        { path: "/hr/leave-applications", label: "Leave", icon: CalendarDaysIcon, roles: [] },
        { path: "/hr/allowances-bonuses", label: "Allowances & Bonus", icon: GiftIcon, roles: [] },
        { path: "/hr/documents", label: "Documents", icon: FolderIcon, roles: [] },
        { path: "/hr/reports", label: "Reports", icon: BookOpenIcon, roles: [] },
        { path: "/hr/settings", label: "Settings", icon: AdjustmentsHorizontalIcon, roles: [] }
      ]
    },
    {
      title: "Employee Portal",
      items: [
        { path: "/employee/portal", label: "My Portal", icon: UserIcon, roles: ['employee'] }
      ]
    },
    {
      title: "System",
      items: [
        { path: "/profile", label: "Profile", icon: UserIcon, roles: [] },
        { path: "/settings/team", label: "Team Settings", icon: UsersIcon, roles: ['admin'] },
        { path: "/settings/migration", label: "Data Migration", icon: CircleStackIcon, roles: ['admin'] },
        { path: "/integrations", label: "Business Tools", icon: Cog6ToothIcon, roles: ['admin', 'manager'], featureKey: 'integrations', upgradePlan: 'Pro', upgradeText: 'Business tools and integrations unlock on Pro.' },
        { path: "/audit-logs", label: "Audit Logs", icon: DocumentTextIcon, roles: ['admin', 'manager'] },
      ]
    }
  ];

  const { data: profileData } = useQuery({
    queryKey: ['profile'],
    queryFn: getUserProfile,
    enabled: !!role // Only fetch if authenticated
  });

  const isProfileIncomplete = profileData?.profile && !profileData.profile.profile_completed && role === 'admin';

  useEffect(() => {
    if (isProfileIncomplete) {
      const skipped = localStorage.getItem('onboarding_skipped');
      if (!skipped) {
        setShowOnboarding(true);
      }
    } else {
      setShowOnboarding(false);
    }
  }, [isProfileIncomplete]);

  const { data: subscriptionData, isLoading: entitlementsLoading, isFetched: entitlementsFetched } = useQuery({
    queryKey: ['subscription-entitlements'],
    queryFn: getSubscriptionEntitlements,
    enabled: !!role,
    staleTime: 60_000,
  });
  
  const permissions = profileData?.profile?.permissions || {};
  const entitlements = subscriptionData?.data || {};
  const hasCrmAccess = Boolean(entitlements.has_crm);
  const handleSwitchToCrm = async () => {
    if (!hasCrmAccess) {
      setUpgradeModal({
        open: true,
        title: 'Cenvora CRM Required',
        featureName: 'Cenvora CRM Portal',
        description: 'Your current subscription only includes Cenvora ERP. Upgrade to the ERP + CRM Bundle to unlock Cenvora CRM.',
      });
      return;
    }
    try {
      await switchPortalSurface('crm', navigate);
    } catch (err) {
      setUpgradeModal({
        open: true,
        title: 'Cenvora CRM Required',
        featureName: 'Cenvora CRM Portal',
        description: err?.response?.data?.error || 'Could not switch to Cenvora CRM.',
      });
    }
  };
  const can = entitlements.can || {};
  const currentPlanName = entitlements.plan?.name || profileData?.profile?.plan_name || 'Starter';
  // Prefer profile plan while entitlements load — never flash "locked on Free" for paid tenants
  const currentPlanCode = (
    entitlements.plan?.code
    || profileData?.profile?.plan_code
    || (entitlementsFetched ? 'free' : '')
  ).toLowerCase();
  const isVipAccess = Boolean(
    entitlements.is_vip
    || entitlements.plan?.is_vip
    || String(currentPlanName).toLowerCase().includes('vip')
  );
  const displayPlanName = isVipAccess ? 'VIP Lifetime' : currentPlanName;
  // R21: no plan badge until the subscription has loaded (avoids a STARTER -> VIP flash).
  const planBadgeReady = Boolean(entitlementsFetched);
  const isFreePlan = Boolean(currentPlanCode) && (currentPlanCode === 'free' || currentPlanCode === 'starter');
  const showFreeLock = isFreePlan && !entitlementsLoading && (entitlementsFetched || Boolean(profileData?.profile?.plan_code));
  const pendingPlanStartsAt = entitlements.plan?.pending_plan_starts_at;
  const nextPlanCode = (entitlements.plan?.pending_plan_code || entitlements.plan?.next_plan_code || '').toLowerCase();
  const currentPeriodEnd = entitlements.plan?.current_period_end;

  const resolvePlanCode = (planNameOrCode) => {
    const value = String(planNameOrCode || '').toLowerCase();
    if (value === 'business') return 'business';
    if (value === 'pro') return 'pro';
    return 'pro';
  };

  const expiryDate = currentPeriodEnd ? new Date(currentPeriodEnd) : null;
  const hasValidExpiryDate = expiryDate && !Number.isNaN(expiryDate.getTime());
  const msInDay = 24 * 60 * 60 * 1000;
  const daysRemaining = hasValidExpiryDate ? Math.ceil((expiryDate.getTime() - Date.now()) / msInDay) : null;
  const showExpiringBanner = !isVipAccess && !isFreePlan && Number.isFinite(daysRemaining) && daysRemaining >= 0 && daysRemaining <= 5;
  const showExpiredBanner = !isVipAccess && !isFreePlan && Number.isFinite(daysRemaining) && daysRemaining < 0;
  const queuedDate = pendingPlanStartsAt ? new Date(pendingPlanStartsAt) : null;
  const hasQueuedDate = queuedDate && !Number.isNaN(queuedDate.getTime());
  const showQueuedBanner = !isVipAccess && ['free', 'starter'].includes(nextPlanCode) && hasQueuedDate;

  const isAllowedFreeRoute = (path) => {
    const route = (path || '').toLowerCase();

    // Free plan access policy:
    // - Allow Sales Invoices only (quotations and sales orders are locked)
    // - Allow Customers
    // - Allow Profile
    // - Allow Payments
    if (route.startsWith('/sales-orders')) return false;
    if (route === '/sales' || route.startsWith('/sales/')) return true;
    if (route.startsWith('/customers')) return true;
    if (route.startsWith('/profile')) return true;
    if (route.startsWith('/payments')) return true;
    return false;
  };

  // Sidebar groups → the module key the route guard checks (same check, UAT P1 #11).
  const GROUP_MODULE = {
    'Sales & Trade': 'sales',
    'Purchasing': 'purchases',
    'Inventory & Logistics': 'inventory',
    'Financials': 'financials',
    'HRMS': 'hr',
  };
  const profileLoaded = role === 'admin' || Boolean(profileData?.profile);
  const groupHiddenByPermission = (groupTitle) => {
    const moduleKey = GROUP_MODULE[groupTitle];
    if (!moduleKey || !profileLoaded) return false;
    return !canAccessModule(role, permissions, moduleKey);
  };

  const getManagerModulePermission = (groupTitle) => {
    if (groupTitle === 'Sales & Trade') return permissions.sales;
    if (groupTitle === 'Purchasing') return permissions.purchases;
    if (groupTitle === 'Inventory & Logistics') return permissions.inventory;
    if (groupTitle === 'Financials') return permissions.financials;
    // Default to 'none' (denied) when permission is unspecified for managers
    return 'none';
  };

  const getSidebarLockState = (groupTitle, itemPath, itemFeatureKey) => {
    const isManagerDenied = role === 'manager' && getManagerModulePermission(groupTitle) === 'none';
    const isPlanLocked = (isFreePlan && !isAllowedFreeRoute(itemPath)) || (itemFeatureKey && can[itemFeatureKey] === false);

    return {
      isLocked: isManagerDenied || isPlanLocked,
      lockLabel: isManagerDenied ? 'Access denied' : 'Locked',
      lockDescription: isManagerDenied
        ? 'You do not have permission to access this section.'
        : 'This feature is locked on your current plan.',
    };
  };

  // Filter groups by role and by the same module permission the route guard uses.
  const filteredGroups = navigationGroups.map(group => {
    // Strict role-based isolation
    if (role === 'hr' && group.title !== 'HR & Payroll' && group.title !== 'HRMS' && group.title !== 'System') return null;
    if (role === 'employee' && group.title !== 'Employee Portal' && group.title !== 'System') return null;
    if (role !== 'employee' && group.title === 'Employee Portal') return null;
    // Hide modules the route guard would block for this role.
    if (groupHiddenByPermission(group.title)) return null;

    const validItems = group.items.filter(item => {
      // 1. Role Check
      if (item.roles && item.roles.length > 0 && !item.roles.includes(role)) {
        return false;
      }
      
      return true;
    });
    return { ...group, items: validItems };
  }).filter(group => group !== null && group.items.length > 0); // Hide empty groups
  
  if (!role) console.log("Layout: No role found (User might be guest or token invalid)");


  return (
    <div className="flex min-h-screen min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans selection:bg-[var(--accent-primary)]/30">
      {/* Background Texture Grid */}
      <div className="fixed inset-0 bg-grid z-0 pointer-events-none opacity-40"></div>

      {/* Sidebar - Desktop */}
      <aside className={`hidden md:flex flex-col glass-sidebar z-50 h-screen h-[100dvh] sticky top-0 transition-[width] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none select-none overflow-x-hidden ${
        isSidebarCollapsed ? 'w-20' : 'w-72'
      }`}>
        
        {/* Logo & Collapse Header Area */}
        <div className={`h-20 flex items-center border-b border-[var(--border-subtle)] shrink-0 ${
          isSidebarCollapsed ? 'justify-center px-2' : 'justify-between px-5'
        }`}>
          {!isSidebarCollapsed ? (
            <div className="flex items-center justify-between w-full gap-2 overflow-hidden">
              <Link to="/" className="flex items-center min-w-0" title="Cenvora Home">
                <BrandLogo 
                  className="h-11 sm:h-12 w-auto object-contain transform origin-left transition-transform duration-150 motion-reduce:transition-none" 
                />
              </Link>
              <div className="flex items-center gap-1.5 shrink-0">
                {planBadgeReady && (
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-bold tracking-wider uppercase border truncate max-w-[85px] ${
                    isVipAccess
                      ? 'badge-success'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)]'
                  }`}
                  title={isVipAccess ? 'This account has VIP lifetime access' : `Current plan: ${displayPlanName}`}
                >
                  {isVipAccess ? 'VIP' : displayPlanName}
                </span>
                )}
                <button
                  type="button"
                  onClick={toggleSidebar}
                  className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] rounded-lg transition-colors cursor-pointer"
                  title="Collapse sidebar (Ctrl+B)"
                  aria-label="Collapse sidebar"
                >
                  <ChevronDoubleLeftIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 w-full py-1">
              <Link to="/" className="flex items-center justify-center hover:opacity-80 transition-opacity" title="Cenvora Home">
                <BrandLogo 
                  iconOnly
                  className="w-11 h-11 p-0.5 rounded-xl object-contain transition-transform hover:scale-105" 
                />
              </Link>
              <button
                type="button"
                onClick={toggleSidebar}
                className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] rounded-md transition-colors cursor-pointer"
                title="Expand sidebar (Ctrl+B)"
                aria-label="Expand sidebar"
              >
                <ChevronDoubleRightIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
        
        {/* Quick Search / Command Palette Trigger */}
        <div className={`pt-3 pb-1 shrink-0 ${isSidebarCollapsed ? 'px-2 flex justify-center' : 'px-3.5'}`}>
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            className={`flex items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-all text-xs font-medium cursor-pointer ${
              isSidebarCollapsed ? 'p-2 justify-center w-full' : 'w-full px-3 py-2 justify-between'
            }`}
            title="Quick Search & Actions (⌘K / Ctrl+K)"
          >
            <div className="flex items-center gap-2 truncate">
              <MagnifyingGlassIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              {!isSidebarCollapsed && <span>Quick Search...</span>}
            </div>
            {!isSidebarCollapsed && (
              <kbd className="text-xs font-mono px-1.5 py-0.5 rounded bg-[var(--bg-primary)] text-[var(--text-muted)] border border-[var(--border-default)]">⌘K</kbd>
            )}
          </button>
        </div>

        {/* Navigation — scrollable middle section */}
        <nav className={`flex-1 min-h-0 py-4 space-y-4 overflow-y-auto custom-scrollbar transition-all duration-300 ${
          isSidebarCollapsed ? 'px-2' : 'px-3.5'
        }`}>
          {filteredGroups.map((group, groupIdx) => {
            const hasActiveItem = group.items.some((item) => location.pathname === item.path);
            const isCollapsed = !hasActiveItem && Boolean(collapsedSections?.[group.title]);

            return (
              <div key={groupIdx} className="space-y-1">
                {/* Category Header or Divider */}
                {!isSidebarCollapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleSection(group.title)}
                    className="w-full flex items-center justify-between px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors group mb-1 cursor-pointer select-none"
                    title={isCollapsed ? `Expand ${group.title}` : `Collapse ${group.title}`}
                  >
                    <span className="truncate flex items-center gap-1.5">
                      <span>{group.title}</span>
                      {group.badge && (
                        <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 leading-none">
                          {group.badge}
                        </span>
                      )}
                    </span>
                    <ChevronDownIcon
                      className={`w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-transform duration-200 shrink-0 ${
                        isCollapsed ? "-rotate-90" : "rotate-0"
                      }`}
                    />
                  </button>
                ) : (
                  groupIdx > 0 && <div className="border-t border-[var(--border-default)] my-2 mx-1" />
                )}
                
                {/* Category Items with Smooth Accordion Transition */}
                <div className={`grid transition-[grid-template-rows,opacity] duration-200 ease-in-out ${
                  isCollapsed && !isSidebarCollapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'
                }`}>
                  <div className="overflow-hidden space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = location.pathname === item.path;
                      const { isLocked, lockLabel, lockDescription } = getSidebarLockState(group.title, item.path, item.featureKey);

                      if (isSidebarCollapsed) {
                        // Collapsed Rail Item with Floating Tooltip
                        if (isLocked) {
                          return (
                            <button
                              key={item.path}
                              type="button"
                              disabled
                              aria-disabled="true"
                              title={lockDescription}
                              onClick={() => setUpgradeModal({
                                open: true,
                                title: 'Upgrade required',
                                featureName: item.label,
                                description: item.upgradeText || lockDescription,
                                targetPlanName: item.upgradePlan || 'Pro',
                                targetPlanCode: resolvePlanCode(item.upgradePlan),
                                ctaLabel: '',
                                subtitle: '',
                              })}
                              className="relative group/nav flex items-center justify-center w-full p-2.5 rounded-xl font-medium transition-all duration-200 opacity-60 cursor-not-allowed text-gray-500 hover:bg-white/[0.02]"
                            >
                              <Icon className="w-5 h-5 shrink-0 text-gray-500" />
                              <div className="fixed left-[76px] px-3 py-1.5 bg-[#141416] text-white text-xs font-medium rounded-lg shadow-2xl border border-white/10 opacity-0 group-hover/nav:opacity-100 translate-x-1 group-hover/nav:translate-x-0 pointer-events-none transition-all duration-150 z-[100] whitespace-nowrap flex items-center gap-2">
                                <span>{item.label}</span>
                                <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)] uppercase">{lockLabel}</span>
                              </div>
                            </button>
                          );
                        }

                        return (
                          <Link 
                            key={item.path}
                            to={item.path} 
                            className={`relative group/nav flex items-center justify-center w-full p-2.5 rounded-xl font-medium transition-all duration-200 ${
                              isActive
                                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--accent-primary)] font-bold'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/60'
                            }`}
                            title={item.label}
                          >
                            <Icon className={`w-5 h-5 shrink-0 transition-colors duration-200 ${isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)] group-hover/nav:text-[var(--text-primary)]'}`} />
                            <div className="fixed left-[76px] px-3 py-1.5 bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-medium rounded-lg shadow-2xl border border-[var(--border-default)] opacity-0 group-hover/nav:opacity-100 translate-x-1 group-hover/nav:translate-x-0 pointer-events-none transition-all duration-150 z-[100] whitespace-nowrap flex items-center gap-2">
                              <span>{item.label}</span>
                            </div>
                          </Link>
                        );
                      }

                      // Expanded Sidebar Item
                      const baseClass = `flex items-center gap-3 px-3.5 py-2 rounded-xl font-medium transition-all duration-200 ${
                        isActive
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--accent-primary)] font-bold shadow-sm'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/60'
                      }`;
                      
                      if (isLocked) {
                        return (
                          <button
                            key={item.path}
                            type="button"
                            disabled
                            aria-disabled="true"
                            title={lockDescription}
                            onClick={() => setUpgradeModal({
                              open: true,
                              title: 'Upgrade required',
                              featureName: item.label,
                              description: item.upgradeText || lockDescription,
                              targetPlanName: item.upgradePlan || 'Pro',
                              targetPlanCode: resolvePlanCode(item.upgradePlan),
                              ctaLabel: '',
                              subtitle: '',
                            })}
                            className={`${baseClass} w-full text-left cursor-not-allowed opacity-70`}
                          >
                            <Icon className={`w-5 h-5 shrink-0 transition-colors duration-200 ${isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}`} />
                            <span className="text-sm flex-1 truncate">{item.label}</span>
                            <span className="px-1.5 py-0.5 rounded text-xs font-bold tracking-wider bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)] uppercase shrink-0">{lockLabel}</span>
                          </button>
                        );
                      }

                      return (
                        <Link 
                          key={item.path}
                          to={item.path} 
                          className={baseClass}
                          title={item.label}
                        >
                          <Icon className={`w-5 h-5 shrink-0 transition-colors duration-200 ${isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}`} />
                          <span className="text-sm truncate flex-1">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </nav>
        
        {/* Bottom section — sleek single-row dock + upward floating popover */}
        <div
          ref={footerMenuRef}
          className={`relative flex-shrink-0 pt-2.5 pb-3.5 border-t border-[var(--border-default)] transition-all duration-300 ${
            isSidebarCollapsed ? 'px-2 flex flex-col items-center space-y-2' : 'px-3.5'
          }`}
        >
          {!isSidebarCollapsed ? (
            <>
              <AnimatePresence>
                {isFooterMenuOpen && (
                  <Motion.div
                    id="sidebar-footer-popover"
                    role="menu"
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: EASE_SMOOTH }}
                    className="absolute bottom-full left-3.5 right-3.5 mb-2 z-[60] rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-xl shadow-2xl p-2 space-y-1"
                  >
                    {/* Workspace Live Status + Theme Toggle */}
                    <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[var(--bg-primary)]/70 border border-[var(--border-subtle)]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <LiveBeacon isSyncing={isSyncing} />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {isSyncing ? 'Syncing workspace…' : 'Workspace live'}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] truncate">
                            {currentPlanName} plan
                          </div>
                        </div>
                      </div>
                      <ThemeToggle showLabel={false} />
                    </div>

                    <div className="my-1 border-t border-[var(--border-subtle)]" />

                    <Link
                      to="/contact"
                      onClick={() => setIsFooterMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors w-full ${
                        location.pathname === '/contact'
                          ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] border border-[var(--accent-primary)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]/60'
                      }`}
                    >
                      <ChatBubbleLeftRightIcon className={`w-4 h-4 shrink-0 ${
                        location.pathname === '/contact' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                      }`} />
                      <span className="flex-1 truncate">Contact Us</span>
                    </Link>

                    <Link
                      to="/coming-soon"
                      onClick={() => setIsFooterMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium transition-colors w-full ${
                        location.pathname === '/coming-soon'
                          ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] border border-[var(--accent-primary)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]/60'
                      }`}
                    >
                      <BeakerIcon className={`w-4 h-4 shrink-0 ${
                        location.pathname === '/coming-soon' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
                      }`} />
                      <span className="flex-1 truncate">Coming Soon</span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] uppercase shrink-0">New</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setIsFooterMenuOpen(false);
                        setIsShortcutsOpen(true);
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)]/60 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <CommandLineIcon className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                        <span>Keyboard Shortcuts</span>
                      </span>
                      <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)] font-mono text-[10px]">?</kbd>
                    </button>

                    <div className="my-1 border-t border-[var(--border-subtle)]" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsFooterMenuOpen(false);
                        handleSwitchToCrm();
                      }}
                      className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-primary)]/60 transition-colors cursor-pointer"
                      title={hasCrmAccess ? 'Switch to Cenvora CRM' : 'Cenvora CRM (Upgrade Required)'}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <ArrowsRightLeftIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                        <span className="truncate">Switch to Cenvora CRM</span>
                      </span>
                      {!hasCrmAccess && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)] shrink-0">
                          Pro
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsFooterMenuOpen(false);
                        handleSignOut();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors cursor-pointer"
                      title="Sign Out"
                    >
                      <ArrowRightOnRectangleIcon className="w-4 h-4 shrink-0" />
                      <span>Sign Out</span>
                    </button>
                  </Motion.div>
                )}
              </AnimatePresence>

              {/* Single-row compact bottom dock */}
              <button
                type="button"
                onClick={() => setIsFooterMenuOpen((prev) => !prev)}
                aria-expanded={isFooterMenuOpen}
                aria-controls="sidebar-footer-popover"
                aria-haspopup="menu"
                className={`w-full min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all duration-150 cursor-pointer select-none ${
                  isFooterMenuOpen
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--accent-primary)] shadow-sm'
                    : 'bg-[var(--bg-surface)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-[var(--border-default)] hover:border-[var(--border-hover)]'
                }`}
                title="Workspace status, theme & tools"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <LiveBeacon isSyncing={isSyncing} />
                  <span className="truncate">More</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {planBadgeReady && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[var(--bg-primary)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                      {isVipAccess ? 'VIP' : displayPlanName}
                    </span>
                  )}
                  <ChevronDownIcon
                    className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-200 ${
                      isFooterMenuOpen ? 'rotate-0' : 'rotate-180'
                    }`}
                  />
                </span>
              </button>
            </>
          ) : (
            <>
              <div className="w-full flex justify-center py-1">
                <ThemeToggle showLabel={false} />
              </div>
              <Link
                to="/contact"
                className={`relative group/nav flex items-center justify-center w-full p-2.5 rounded-xl font-medium transition-all duration-200 ${
                  location.pathname === '/contact'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/60'
                }`}
                title="Contact Us"
              >
                <ChatBubbleLeftRightIcon className={`w-5 h-5 shrink-0 ${location.pathname === '/contact' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)] group-hover/nav:text-[var(--text-primary)]'}`} />
                <div className="fixed left-[76px] px-3 py-1.5 bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-medium rounded-lg shadow-2xl border border-[var(--border-default)] opacity-0 group-hover/nav:opacity-100 translate-x-1 group-hover/nav:translate-x-0 pointer-events-none transition-all duration-150 z-[100] whitespace-nowrap">
                  Contact Us
                </div>
              </Link>

              <Link
                to="/coming-soon"
                className={`relative group/nav flex items-center justify-center w-full p-2.5 rounded-xl font-medium transition-all duration-200 ${
                  location.pathname === '/coming-soon'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--accent-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]/60'
                }`}
                title="Coming Soon"
              >
                <BeakerIcon className={`w-5 h-5 shrink-0 ${location.pathname === '/coming-soon' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)] group-hover/nav:text-[var(--text-primary)]'}`} />
                <div className="fixed left-[76px] px-3 py-1.5 bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-medium rounded-lg shadow-2xl border border-[var(--border-default)] opacity-0 group-hover/nav:opacity-100 translate-x-1 group-hover/nav:translate-x-0 pointer-events-none transition-all duration-150 z-[100] whitespace-nowrap flex items-center gap-1.5">
                  <span>Coming Soon</span>
                  <span className="px-1 py-0.5 rounded text-xs font-bold bg-[var(--bg-primary)] text-[var(--text-primary)] border border-[var(--border-default)]">NEW</span>
                </div>
              </Link>

              <button
                type="button"
                onClick={handleSwitchToCrm}
                className="relative group/nav flex items-center justify-center w-full p-2.5 btn-secondary !py-2.5 rounded-xl cursor-pointer"
                title={hasCrmAccess ? 'Switch to Cenvora CRM' : 'Cenvora CRM (Upgrade Required)'}
              >
                <ArrowsRightLeftIcon className="w-4 h-4 shrink-0" />
                <div className="fixed left-[76px] px-3 py-1.5 bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-medium rounded-lg shadow-2xl border border-[var(--border-default)] opacity-0 group-hover/nav:opacity-100 translate-x-1 group-hover/nav:translate-x-0 pointer-events-none transition-all duration-150 z-[100] whitespace-nowrap">
                  {hasCrmAccess ? 'Switch to Cenvora CRM' : 'Cenvora CRM (Upgrade)'}
                </div>
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                className="relative group/nav flex items-center justify-center w-full p-2.5 btn-secondary !py-2.5 rounded-xl cursor-pointer"
                title="Sign Out"
              >
                <ArrowRightOnRectangleIcon className="w-4 h-4 shrink-0" />
                <div className="fixed left-[76px] px-3 py-1.5 bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-medium rounded-lg shadow-2xl border border-[var(--border-default)] opacity-0 group-hover/nav:opacity-100 translate-x-1 group-hover/nav:translate-x-0 pointer-events-none transition-all duration-150 z-[100] whitespace-nowrap">
                  Sign Out
                </div>
              </button>
            </>
          )}
        </div>
      </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col relative z-10 min-w-0">
        {/* Mobile Header */}
        <header className="md:hidden sticky top-0 z-40 bg-[var(--bg-surface)] backdrop-blur-xl border-b border-[var(--border-default)] flex items-center justify-between px-3 sm:px-4 min-h-16 py-2 safe-pt text-[var(--text-primary)]">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)] transition-colors"
            aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isMobileMenuOpen}
          >
            {isMobileMenuOpen ? (
              <XMarkIcon className="w-6 h-6" />
            ) : (
              <Bars3Icon className="w-6 h-6" />
            )}
          </button>
          
          <Link to="/" className="flex items-center min-w-0">
            <BrandLogo className="h-9 sm:h-10 w-auto object-contain" />
          </Link>
          
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)] transition-colors"
              title="Search commands (⌘K)"
              aria-label="Search commands"
            >
              <MagnifyingGlassIcon className="w-5 h-5 text-[var(--text-secondary)]" />
            </button>
            {planBadgeReady && (
            <span
              className="px-2 py-1 rounded-md text-xs font-bold tracking-wider uppercase border bg-[var(--bg-primary)] text-[var(--text-primary)] border-[var(--border-default)]"
              title={isVipAccess ? 'This account has VIP lifetime access' : `Current plan: ${displayPlanName}`}
            >
              {isVipAccess ? 'VIP' : displayPlanName}
            </span>
            )}
          </div>
        </header>

        {/* Mobile Menu Overlay */}
        <div 
          className={`md:hidden fixed inset-0 z-50 transition-opacity duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
            isMobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/80 backdrop-blur-sm" 
            onClick={() => setIsMobileMenuOpen(false)}
          />
          
          {/* Mobile Sidebar */}
          <div 
            className={`absolute top-0 bottom-0 left-0 w-72 max-w-[85vw] bg-[var(--bg-surface)] border-r border-[var(--border-default)] transform transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none flex flex-col safe-pt safe-pb pl-[env(safe-area-inset-left,0px)] ${
              isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            <div className="h-20 flex items-center justify-between px-5 sm:px-6 border-b border-[var(--border-default)] shrink-0">
              <BrandLogo className="h-10 sm:h-11 w-auto object-contain" />
              <button 
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Close navigation menu"
              >
                <XMarkIcon className="w-6 h-6" />
              </button>
            </div>
            
            <nav className="flex-1 min-h-0 px-4 py-6 space-y-4 overflow-y-auto custom-scrollbar">
              {filteredGroups.map((group, groupIdx) => {
                const hasActiveItem = group.items.some((item) => location.pathname === item.path);
                const isCollapsed = !hasActiveItem && Boolean(collapsedSections?.[group.title]);

                return (
                  <div key={groupIdx} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => toggleSection(group.title)}
                      className="w-full flex items-center justify-between px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors group mb-1 cursor-pointer select-none"
                    >
                      <span className="flex items-center gap-1.5">
                        <span>{group.title}</span>
                        {group.badge && (
                          <span className="px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 leading-none">
                            {group.badge}
                          </span>
                        )}
                      </span>
                      <ChevronDownIcon
                        className={`w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-transform duration-200 ${
                          isCollapsed ? "-rotate-90" : "rotate-0"
                        }`}
                      />
                    </button>
                    {!isCollapsed && group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = location.pathname === item.path;
                      const { isLocked, lockLabel, lockDescription } = getSidebarLockState(group.title, item.path, item.featureKey);
                      const baseClass = `flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 ${
                        isActive
                          ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] border border-[var(--accent-primary)] font-bold'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]/60 hover:text-[var(--text-primary)]'
                      }`;
                      
                      if (isLocked) {
                        return (
                          <button
                            key={item.path}
                            type="button"
                            disabled
                            aria-disabled="true"
                            title={lockDescription}
                            onClick={() => setUpgradeModal({
                              open: true,
                              title: 'Upgrade required',
                              featureName: item.label,
                              description: item.upgradeText || lockDescription,
                              targetPlanName: item.upgradePlan || 'Pro',
                              targetPlanCode: resolvePlanCode(item.upgradePlan),
                              ctaLabel: '',
                              subtitle: '',
                            })}
                            className={`${baseClass} w-full text-left cursor-not-allowed opacity-70`}
                          >
                            <Icon className={`w-5 h-5 ${isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}`} />
                            <span className="text-sm flex-1">{item.label}</span>
                            <span className="px-1.5 py-0.5 rounded text-xs font-bold tracking-wider bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)] uppercase">{lockLabel}</span>
                          </button>
                        );
                      }

                      if (item.isComingSoon) {
                        return (
                          <Link 
                            key={item.label}
                            to="/coming-soon"
                            onClick={() => setIsMobileMenuOpen(false)}
                            className={baseClass}
                          >
                            <Icon className="w-5 h-5 text-[var(--text-muted)]" />
                            <span className="text-sm flex-1">{item.label}</span>
                            <span className="px-1.5 py-0.5 rounded text-xs font-bold tracking-wider bg-[var(--bg-primary)] text-[var(--text-primary)] border border-[var(--border-default)] uppercase">Soon</span>
                          </Link>
                        );
                      }

                      return (
                        <Link 
                          key={item.path}
                          to={item.path} 
                          onClick={() => setIsMobileMenuOpen(false)}
                          className={baseClass}
                        >
                          <Icon className={`w-5 h-5 ${isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}`} />
                          <span className="text-sm">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                );
              })}
            </nav>

            {/* Bottom section — always pinned */}
            <div className="flex-shrink-0 px-4 pt-2 pb-4 border-t border-[var(--border-default)] space-y-2">
              <Link
                to="/contact"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 w-full ${
                  location.pathname === '/contact'
                    ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] border border-[var(--accent-primary)] font-bold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]/60 hover:text-[var(--text-primary)]'
                }`}
              >
                <ChatBubbleLeftRightIcon className={`w-5 h-5 ${location.pathname === '/contact' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}`} />
                <span className="text-sm flex-1">Contact Us</span>
              </Link>

              <Link
                to="/coming-soon"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium transition-all duration-200 w-full ${
                  location.pathname === '/coming-soon'
                    ? 'bg-[var(--bg-primary)] text-[var(--text-primary)] border border-[var(--accent-primary)] font-bold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-primary)]/60 hover:text-[var(--text-primary)]'
                }`}
              >
                <BeakerIcon className={`w-5 h-5 ${location.pathname === '/coming-soon' ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}`} />
                <span className="text-sm flex-1">Coming Soon</span>
                <span className="px-1.5 py-0.5 rounded text-xs font-bold tracking-wider bg-[var(--bg-primary)] text-[var(--text-primary)] border border-[var(--border-default)] uppercase">New</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  handleSwitchToCrm();
                }}
                className="w-full btn-secondary !py-2.5 !text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <ArrowsRightLeftIcon className="w-4 h-4 shrink-0" />
                <span>{hasCrmAccess ? 'Switch to Cenvora CRM' : 'Cenvora CRM (Upgrade)'}</span>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full btn-secondary !py-2.5 !text-sm flex items-center justify-center cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>

        {/* Page Content */}
        <ErrorBoundary>
          <main className="flex-1 overflow-y-auto relative z-10 safe-pb">
          {(showQueuedBanner || showExpiringBanner || showExpiredBanner) && (
            <div className="px-4 pt-4 md:px-6 md:pt-6">
              <div className="mx-auto max-w-7xl space-y-3">
                {showQueuedBanner && (
                  <div className="rounded-2xl border border-[var(--status-info-border)] bg-[var(--status-info-bg)] p-4 md:p-5">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--status-info-text)]">Downgrade Scheduled</p>
                        <p className="mt-1 text-sm text-[var(--text-primary)]">
                          Your account will move to Free on {queuedDate.toLocaleDateString()} after the current cycle ends.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {(showExpiringBanner || showExpiredBanner) && (
                  <div className={`rounded-2xl border p-4 md:p-5 ${showExpiredBanner ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]' : 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]'}`}>
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className={`text-xs font-semibold uppercase tracking-wider ${showExpiredBanner ? 'text-[var(--status-danger-text)]' : 'text-[var(--status-warning-text)]'}`}>
                          {showExpiredBanner ? 'Plan Expired' : 'Renewal Reminder'}
                        </p>
                        <p className="mt-1 text-sm text-gray-100">
                          {showExpiredBanner
                            ? `Your ${currentPlanName} plan has expired. Renew now to restore full access.`
                            : `Your ${currentPlanName} plan expires in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}. Renew now to avoid interruption.`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUpgradeModal({
                          open: true,
                          title: 'Renew your plan',
                          featureName: 'Plan access',
                          description: `Pay now to renew ${currentPlanName}. If your current cycle is still active, renewal starts automatically after it ends.`,
                          targetPlanName: currentPlanName,
                          targetPlanCode: resolvePlanCode(currentPlanCode),
                          ctaLabel: `Pay & Renew ${currentPlanName}`,
                          subtitle: showExpiredBanner
                            ? `Your ${currentPlanName} access has expired.`
                            : `Keep your ${currentPlanName} access active without interruption.`,
                        })}
                        className="inline-flex items-center justify-center rounded-lg bg-white text-black px-4 py-2 text-sm font-semibold hover:bg-gray-200 transition-colors"
                      >
                        Renew now
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {showFreeLock && !isAllowedFreeRoute(location.pathname) ? (
            <div className="p-6 md:p-10">
              <div className="max-w-2xl rounded-2xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-6">
                <h2 className="text-2xl font-bold text-[var(--text-primary)] mb-2">This section is locked on Free</h2>
                <p className="text-sm text-[var(--text-secondary)] mb-4">
                  Your Free plan can access only Sales Invoices, Customers, and Profile. Upgrade to unlock dashboard, inventory, reports, integrations, and advanced features.
                </p>
                <div className="flex gap-3">
                  <Link
                    to="/sales"
                    className="btn-secondary !text-sm"
                  >
                    Go to Sales Invoices
                  </Link>
                  <button
                    type="button"
                    onClick={() => setUpgradeModal({
                      open: true,
                      title: 'Upgrade required',
                      featureName: 'Premium Modules',
                      description: 'Upgrade to Pro or Business to unlock dashboard, reports, integrations, and advanced operations.',
                      targetPlanName: 'Pro',
                      targetPlanCode: 'pro',
                      ctaLabel: '',
                      subtitle: '',
                    })}
                    className="btn-primary !text-sm"
                  >
                    Upgrade Plan
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <GstStatusConfirmBanner profileData={profileData} isAdmin={role === 'admin'} />
              <AnimatePresence mode="wait" initial={false}>
                <Motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.14, ease: EASE_SMOOTH }}
                >
                  {children}
                </Motion.div>
              </AnimatePresence>
            </>
          )}
          </main>
        </ErrorBoundary>
      </div>

      <UpgradePromptModal
        isOpen={upgradeModal.open}
        onClose={() => setUpgradeModal({ open: false, title: 'Upgrade required', featureName: '', description: '', targetPlanName: 'Pro', targetPlanCode: 'pro', ctaLabel: '', subtitle: '' })}
        title={upgradeModal.title || 'Upgrade required'}
        featureName={upgradeModal.featureName}
        targetPlanName={upgradeModal.targetPlanName}
        targetPlanCode={upgradeModal.targetPlanCode || 'pro'}
        description={upgradeModal.description}
        ctaLabel={upgradeModal.ctaLabel}
        subtitle={upgradeModal.subtitle}
      />

      {showOnboarding && profileData?.profile && (
        <OnboardingWizard 
          profile={profileData.profile} 
          onClose={() => setShowOnboarding(false)} 
        />
      )}

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
      />

      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
}
