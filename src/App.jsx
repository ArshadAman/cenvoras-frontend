import { useEffect, useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import LandingPage from './pages/LandingPage'
import Layout from './components/Layout'
import ContactUs from './pages/ContactUs'
import PrivacyPolicy from './pages/PrivacyPolicy'
import TermsOfService from './pages/TermsOfService'
import Sitemap from './pages/Sitemap'
import CAPortal from './pages/CAPortal'
import Login from './pages/Login'
import Signup from './pages/Signup'
import ForgotPassword from './pages/ForgotPassword'
import Dashboard from './pages/Dashboard'
import Purchase from './pages/Purchase'
import PurchaseOrders from './pages/PurchaseOrders'
import VendorPayments from './pages/VendorPayments'
import Sales from './pages/Sales'
import Quotations from './pages/Quotations'
import Inventory from './pages/Inventory'
import Customers from './pages/Customers'
import Vendors from './pages/Vendors'
import Payments from './pages/Payments'
import Ledger from './pages/Ledger'
import Profile from './pages/Profile'
import SalesOrderList from './pages/SalesOrderList'
import DeliveryChallanList from './pages/DeliveryChallanList'
import ComingSoon from './pages/ComingSoon'
import BOMList from './pages/inventory/BOMList'
import BarcodeGenerator from './pages/inventory/BarcodeGenerator'
import StockJournalList from './pages/inventory/StockJournalList'
import BatchListPage from './pages/inventory/BatchListPage'
import PriceListList from './pages/inventory/PriceListList'
import PriceListForm from './pages/inventory/PriceListForm'
import WarehouseManagement from './pages/inventory/WarehouseManagement'
import ReportsDashboard from './pages/reports/ReportsDashboard'
import StockValuation from './pages/reports/StockValuation'
import ExpiryReport from './pages/reports/ExpiryReport'
import ProfitLossReport from './pages/reports/ProfitLossReport'
import ShortageReport from './pages/reports/ShortageReport'
import StockLedgerReport from './pages/reports/StockLedgerReport'
import AuditLogList from './pages/system/AuditLogList'
import IntegrationsPage from './pages/system/IntegrationsPage'
import ProtectedRoute from './components/ProtectedRoute'
import ModuleProtectedRoute from './components/ModuleProtectedRoute'
import AIChatWidget from './components/AIChatWidget'
import TeamSettings from './pages/settings/TeamSettings'
import AIConnectorsSettings from './pages/settings/AIConnectorsSettings'
import ComplianceSettings from './pages/settings/ComplianceSettings'
import DataMigrationPage from './pages/settings/DataMigrationPage'
import OAuthAuthorize from './pages/OAuthAuthorize'
import Warranty from './pages/Warranty'

// HR Pages
import Departments from './pages/hr/Departments'
import Designations from './pages/hr/Designations'
import Employees from './pages/hr/Employees'
import Attendance from './pages/hr/Attendance'
import LeaveTypes from './pages/hr/LeaveTypes'
import LeaveBalances from './pages/hr/LeaveBalances'
import LeaveApplications from './pages/hr/LeaveApplications'
import SalaryStructures from './pages/hr/SalaryStructures'
import SalaryAssignments from './pages/hr/SalaryAssignments'
import PayrollRuns from './pages/hr/PayrollRuns'
import Payslips from './pages/hr/Payslips'
import HRDashboard from './pages/hr/HRDashboard'
import AdvancesLoans from './pages/hr/AdvancesLoans'
import AllowancesBonuses from './pages/hr/AllowancesBonuses'
import HRDocuments from './pages/hr/HRDocuments'
import HRMSSettings from './pages/hr/HRMSSettings'
import HRReports from './pages/hr/HRReports'

// Employee Pages
import EmployeePortal from './pages/employee/EmployeePortal'

// Lead Operations Pages
import LeadOpsDashboard from './pages/leadOps/LeadOpsDashboard'
import EmployeeGroups from './pages/leadOps/EmployeeGroups'
import CampaignBoard from './pages/leadOps/CampaignBoard'

// CRM Platform Pages
import CrmLayout from './layouts/CrmLayout'
import CrmEntitlementGate from './components/crm/CrmEntitlementGate'
import { isCrmSurface, clearAuthStorage, performFullLogout } from './utils/appSurface'
import AuthHandoff from './pages/crm/AuthHandoff'
import CrmDashboard from './pages/crm/CrmDashboard'
import CrmDealsKanban from './pages/crm/CrmDealsKanban'
import CrmContacts from './pages/crm/CrmContacts'
import CrmAccounts from './pages/crm/CrmAccounts'
import CrmTasks from './pages/crm/CrmTasks'
import CrmBilling from './pages/crm/CrmBilling'
import CrmWebForms from './pages/crm/CrmWebForms'
import CrmTemplatesAndScripts from './pages/crm/CrmTemplatesAndScripts'
import CrmSettingsPage from './pages/crm/CrmSettingsPage'
import MetaCampaignsPage from './pages/crm/ads/MetaCampaignsPage'
import MetaCampaignStudioPage from './pages/crm/ads/MetaCampaignStudioPage'
import MetaFormsPage from './pages/crm/ads/MetaFormsPage'
import MetaAudiencesPage from './pages/crm/ads/MetaAudiencesPage'
import MetaEventsPage from './pages/crm/ads/MetaEventsPage'
import MetaMediaLibraryPage from './pages/crm/ads/MetaMediaLibraryPage'
import MetaRulesPage from './pages/crm/ads/MetaRulesPage'
import PublicWebFormPage from './pages/crm/PublicWebFormPage'
import PublicQuotePage from './pages/crm/PublicQuotePage'
import PublicClientPortalPage from './pages/crm/PublicClientPortalPage'
import CrmApprovalsPage from './pages/crm/CrmApprovalsPage'
import CrmProfitPage from './pages/crm/CrmProfitPage'
import CrmPortalSettingsPage from './pages/crm/CrmPortalSettingsPage'
import CrmInboxPage from './pages/crm/CrmInboxPage'
import CrmHelpdeskPage from './pages/crm/CrmHelpdeskPage'
import PublicBookingPage from './pages/crm/PublicBookingPage'
import CrmSchedulingPage from './pages/crm/CrmSchedulingPage'
import CrmAutomationsPage from './pages/crm/CrmAutomationsPage'

// Critical Gap Pages
import GSTDashboard from './pages/reports/GSTDashboard'
import GSTShieldPage from './pages/reports/GSTShieldPage'
import GSTAndHSNGuide from './pages/GSTAndHSNGuide'
import TaxRegister from './pages/reports/TaxRegister'
import CreditNoteList from './pages/CreditNoteList'
import DebitNoteList from './pages/DebitNoteList'
import ProfitLossStatement from './pages/reports/ProfitLossStatement'
import BalanceSheet from './pages/reports/BalanceSheet'
import TrialBalance from './pages/TrialBalance'
import GSTR3B from './pages/reports/GSTR3B'
import BankReconciliation from './pages/financial/BankReconciliation'
import ManualJournal from './pages/financial/ManualJournal'
import ReAuthenticateModal from './components/auth/ReAuthenticateModal'
import OfflineBanner from './components/common/OfflineBanner'
import MilestoneCelebrationListener from './components/motion/MilestoneCelebration'
import { ToastContainer } from 'react-toastify'
import 'react-toastify/dist/ReactToastify.css'

const getToken = () => {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search || '');
    if (params.get('logged_out') === '1') {
      clearAuthStorage();
      window.history.replaceState({}, '', window.location.pathname);
      return false;
    }
  }
  return !!localStorage.getItem('token');
};

const RoleBasedRedirect = () => {
  const role = localStorage.getItem('role');
  if (isCrmSurface()) {
    if (role === 'employee') return <Navigate to="/employee/portal" replace />;
    return <Navigate to="/crm/dashboard" replace />;
  }
  if (role === 'employee') return <Navigate to="/employee/portal" replace />;
  if (role === 'hr') return <Navigate to="/hr/dashboard" replace />;
  return <Navigate to="/dashboard" replace />;
};

const AppLayout = ({ onLogout }) => {
  return (
    <Layout onLogout={onLogout}>
      <Outlet />
    </Layout>
  )
}

const SurfaceLayout = ({ onLogout }) => {
  if (isCrmSurface()) {
    return (
      <CrmEntitlementGate>
        <CrmLayout onLogout={onLogout} />
      </CrmEntitlementGate>
    );
  }
  return <AppLayout onLogout={onLogout} />;
};

function App() {
  // Persist login across refresh as long as a token exists.
  const [isAuthenticated, setIsAuthenticated] = useState(getToken())

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search || '');
      if (params.get('logged_out') === '1') {
        clearAuthStorage();
        setIsAuthenticated(false);
        window.history.replaceState({}, '', window.location.pathname);
      }
    }
  }, []);

  const handleLogout = () => {
    performFullLogout();
  };

  return (
    <MotionConfig reducedMotion="user">
    <Router>
      <ToastContainer position="top-right" autoClose={3000} limit={2} pauseOnFocusLoss={false} theme="dark" newestOnTop style={{ zIndex: 2147483647 }} />
      <OfflineBanner />
      <MilestoneCelebrationListener />
      <ReAuthenticateModal />
      <Routes>
        <Route
          path="/"
          element={isAuthenticated ? <RoleBasedRedirect /> : <LandingPage />}
        />
        <Route
          path="/oauth/authorize"
          element={<OAuthAuthorize isAuthenticated={isAuthenticated} />}
        />
        <Route
          path="/login"
          element={isAuthenticated ? <RoleBasedRedirect /> : <Login onLogin={(rememberMe) => {
            void rememberMe;
            setIsAuthenticated(true);
          }} />}
        />
        <Route
          path="/signup"
          element={isAuthenticated ? <RoleBasedRedirect /> : <Signup />}
        />
        <Route
          path="/forgot-password"
          element={isAuthenticated ? <RoleBasedRedirect /> : <ForgotPassword />}
        />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
        <Route path="/contact" element={<ContactUs />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/terms-of-service" element={<Navigate to="/terms" replace />} />
        <Route path="/sitemap" element={<Sitemap />} />
        <Route path="/ca-portal" element={<CAPortal />} />
        <Route
          path="/auth/handoff"
          element={<AuthHandoff onLogin={(rememberMe) => {
            void rememberMe;
            setIsAuthenticated(true);
          }} />}
        />
        <Route path="/f/:slug" element={<PublicWebFormPage />} />
        <Route path="/q/:token" element={<PublicQuotePage />} />
        <Route path="/p/:slug" element={<PublicClientPortalPage />} />
        <Route path="/book/:slug" element={<PublicBookingPage />} />

        {/* --- PROTECTED ROUTES WITH LAYOUT --- */}
        <Route element={isAuthenticated ? <AppLayout onLogout={handleLogout} /> : <Navigate to="/" replace />}>
        <Route
          path="/dashboard"
          element={isAuthenticated ? (
            isCrmSurface() ? (
              <Navigate to="/crm/dashboard" replace />
            ) : (
              <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'salesman', 'hr']}>
                <Dashboard onLogout={handleLogout} />
              </ProtectedRoute>
            )
          ) : <Navigate to="/" replace />}
        />
        <Route
          path="/purchase"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="purchases"><Purchase /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/purchase-orders"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="purchases"><PurchaseOrders /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/vendor-payments"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="purchases"><VendorPayments /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/sales"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="sales"><Sales /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/quotations"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="sales"><Quotations /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/sales-orders"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="sales"><SalesOrderList /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/delivery-challans"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="sales"><DeliveryChallanList /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/inventory"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="inventory"><Inventory /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/boms"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="inventory"><BOMList /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/inventory/barcodes"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="inventory"><BarcodeGenerator /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/stock-journals"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="inventory"><StockJournalList /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/warehouses"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="inventory"><WarehouseManagement /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/batches"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="inventory"><BatchListPage /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/customers"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="sales"><Customers /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/vendors"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="purchases"><Vendors /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/inventory/price-lists"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="inventory"><PriceListList /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/inventory/price-lists/new"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="inventory"><PriceListForm /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/inventory/price-lists/:id"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="inventory"><PriceListForm /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/payments"
          element={isAuthenticated ? <Payments /> : <Navigate to="/" replace />}
        />
        <Route
          path="/ledger"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant']}><Ledger /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><ReportsDashboard /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/stock-valuation"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><StockValuation /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/expiry"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><ExpiryReport /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/profit-loss"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><ProfitLossReport /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/shortage"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><ShortageReport /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/stock-ledger"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><StockLedgerReport /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        {/* Critical Gap Routes */}
        <Route
          path="/gst"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant']}><GSTDashboard /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/tax-register"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><TaxRegister /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/gst-shield"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant']}><GSTShieldPage /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/credit-notes"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="sales"><CreditNoteList /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/debit-notes"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="purchases"><DebitNoteList /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/profit-loss-statement"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><ProfitLossStatement /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/balance-sheet"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><BalanceSheet /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/trial-balance"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><TrialBalance /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/trial-balance"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant', 'hr']}><TrialBalance /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/reports/gstr-3b"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant']}><GSTR3B /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/gstr-3b"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant']}><GSTR3B /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/gst/gstr-3b"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant']}><GSTR3B /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/bank-reconciliation"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant']}><BankReconciliation /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/ledger/manual-journal"
          element={isAuthenticated ? <ProtectedRoute allowedRoles={['admin', 'manager', 'accountant']}><ManualJournal /></ProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/warranty"
          element={isAuthenticated ? <ModuleProtectedRoute moduleKey="sales"><Warranty /></ModuleProtectedRoute> : <Navigate to="/" replace />}
        />
        <Route
          path="/employee/portal"
          element={
            isAuthenticated ? (
              <ProtectedRoute allowedRoles={['employee', 'admin', 'manager']}>
                <EmployeePortal />
              </ProtectedRoute>
            ) : <Navigate to="/" replace />
          }
        />
        <Route path="/gst-hsn-guide" element={<GSTAndHSNGuide />} />
        <Route
          path="/audit-logs"
          element={
            isAuthenticated ? (
              <ProtectedRoute allowedRoles={['admin', 'manager']}>
                <AuditLogList />
              </ProtectedRoute>
            ) : <Navigate to="/" replace />
          }
        />
        <Route
          path="/integrations"
          element={
            isAuthenticated ? (
                <IntegrationsPage />
            ) : <Navigate to="/" replace />
          }
        />
        <Route
          path="/coming-soon"
          element={isAuthenticated ? <ComingSoon /> : <Navigate to="/" replace />}
        />
        <Route
          path="/profile"
          element={isAuthenticated ? <Profile onLogout={() => {
            localStorage.removeItem('token');
            localStorage.removeItem('refresh');
            localStorage.removeItem('role');
            localStorage.removeItem('activeSession');
            window.location.href = '/';
          }} /> : <Navigate to="/" replace />}
        />
        <Route
          path="/settings/team"
          element={
            isAuthenticated ? (
              <ProtectedRoute allowedRoles={['admin']}>
                <TeamSettings />
              </ProtectedRoute>
            ) : <Navigate to="/" replace />
          }
        />
        <Route
          path="/settings/ai-connectors"
          element={
            isAuthenticated ? (
              <ProtectedRoute allowedRoles={['admin']}>
                <AIConnectorsSettings />
              </ProtectedRoute>
            ) : <Navigate to="/" replace />
          }
        />
        <Route
          path="/settings/compliance"
          element={
            isAuthenticated ? (
              <ProtectedRoute allowedRoles={['admin']}>
                <ComplianceSettings />
              </ProtectedRoute>
            ) : <Navigate to="/" replace />
          }
        />
        <Route
          path="/settings/migration"
          element={
            isAuthenticated ? (
              <ProtectedRoute allowedRoles={['admin']}>
                <DataMigrationPage />
              </ProtectedRoute>
            ) : <Navigate to="/" replace />
          }
        />
      </Route>

        {/* --- SHARED HRMS ROUTES (ERP & CRM PORTALS) --- */}
        <Route element={isAuthenticated ? <SurfaceLayout onLogout={handleLogout} /> : <Navigate to="/" replace />}>
          <Route path="/hr/departments" element={<ModuleProtectedRoute moduleKey="hr"><Departments /></ModuleProtectedRoute>} />
          <Route path="/hr/designations" element={<ModuleProtectedRoute moduleKey="hr"><Designations /></ModuleProtectedRoute>} />
          <Route path="/hr/employees" element={<ModuleProtectedRoute moduleKey="hr"><Employees /></ModuleProtectedRoute>} />
          <Route path="/hr/attendance" element={<ModuleProtectedRoute moduleKey="hr"><Attendance /></ModuleProtectedRoute>} />
          <Route path="/hr/leave-types" element={<ModuleProtectedRoute moduleKey="hr"><LeaveTypes /></ModuleProtectedRoute>} />
          <Route path="/hr/leave-balances" element={<ModuleProtectedRoute moduleKey="hr"><LeaveBalances /></ModuleProtectedRoute>} />
          <Route path="/hr/leave-applications" element={<ModuleProtectedRoute moduleKey="hr"><LeaveApplications /></ModuleProtectedRoute>} />
          <Route path="/hr/salary-structures" element={<ModuleProtectedRoute moduleKey="hr"><SalaryStructures /></ModuleProtectedRoute>} />
          <Route path="/hr/salary-assignments" element={<ModuleProtectedRoute moduleKey="hr"><SalaryAssignments /></ModuleProtectedRoute>} />
          <Route path="/hr/payroll-runs" element={<ModuleProtectedRoute moduleKey="hr"><PayrollRuns /></ModuleProtectedRoute>} />
          <Route path="/hr/payroll" element={<ModuleProtectedRoute moduleKey="hr"><PayrollRuns /></ModuleProtectedRoute>} />
          <Route path="/hr/allowances-bonuses" element={<ModuleProtectedRoute moduleKey="hr"><AllowancesBonuses /></ModuleProtectedRoute>} />
          <Route path="/hr/advances-loans" element={<Navigate to="/hr/allowances-bonuses" replace />} />
          <Route path="/hr/documents" element={<ModuleProtectedRoute moduleKey="hr"><HRDocuments /></ModuleProtectedRoute>} />
          <Route path="/hr/settings" element={<ModuleProtectedRoute moduleKey="hr"><HRMSSettings /></ModuleProtectedRoute>} />
          <Route path="/hr/reports" element={<ModuleProtectedRoute moduleKey="hr"><HRReports /></ModuleProtectedRoute>} />
          <Route path="/hr/payslips" element={<ModuleProtectedRoute moduleKey="hr"><Payslips /></ModuleProtectedRoute>} />
          <Route path="/hr/dashboard" element={<ModuleProtectedRoute moduleKey="hr"><HRDashboard /></ModuleProtectedRoute>} />
        </Route>

        {/* --- CRM & LEAD OPS PLATFORM ROUTES (ENTITLEMENT GATED) --- */}
        <Route
          element={
            isAuthenticated ? (
              <CrmEntitlementGate>
                <CrmLayout onLogout={handleLogout} />
              </CrmEntitlementGate>
            ) : (
              <Navigate to="/" replace />
            )
          }
        >
          <Route path="/crm" element={<Navigate to="/crm/dashboard" replace />} />
          <Route path="/crm/dashboard" element={<CrmDashboard />} />
          <Route path="/crm/deals" element={<CrmDealsKanban />} />
          <Route path="/crm/contacts" element={<CrmContacts />} />
          <Route path="/crm/accounts" element={<CrmAccounts />} />
          <Route path="/crm/tasks" element={<CrmTasks />} />
          <Route path="/crm/billing" element={<CrmBilling />} />
          <Route path="/crm/approvals" element={<CrmApprovalsPage />} />
          <Route path="/crm/profit" element={<CrmProfitPage />} />
          <Route path="/crm/inbox" element={<CrmInboxPage />} />
          <Route path="/crm/helpdesk" element={<CrmHelpdeskPage />} />
          <Route path="/crm/scheduling" element={<CrmSchedulingPage />} />
          <Route path="/crm/automations" element={<CrmAutomationsPage />} />
          <Route path="/crm/webforms" element={<CrmWebForms />} />
          <Route path="/crm/templates" element={<CrmTemplatesAndScripts />} />
          <Route path="/crm/settings" element={<CrmSettingsPage />} />
          <Route path="/crm/settings/portal" element={<CrmPortalSettingsPage />} />
          <Route path="/crm/ads/meta/campaigns" element={<MetaCampaignsPage />} />
          <Route path="/crm/ads/meta/campaigns/new" element={<MetaCampaignStudioPage />} />
          <Route path="/crm/ads/meta/media" element={<MetaMediaLibraryPage />} />
          <Route path="/crm/ads/meta/rules" element={<MetaRulesPage />} />
          <Route path="/crm/ads/meta/forms" element={<MetaFormsPage />} />
          <Route path="/crm/ads/meta/audiences" element={<MetaAudiencesPage />} />
          <Route path="/crm/ads/meta/events" element={<MetaEventsPage />} />
          <Route path="/lead-ops/dashboard" element={<ModuleProtectedRoute moduleKey="lead_ops"><LeadOpsDashboard /></ModuleProtectedRoute>} />
          <Route path="/lead-ops/groups" element={<ModuleProtectedRoute moduleKey="lead_ops"><EmployeeGroups /></ModuleProtectedRoute>} />
          <Route path="/crm/lead-groups" element={<Navigate to="/lead-ops/groups" replace />} />
          <Route path="/lead-ops/campaigns/:id" element={<ModuleProtectedRoute moduleKey="lead_ops" allowEmployeeCoordinator><CampaignBoard /></ModuleProtectedRoute>} />
        </Route>

        <Route
          path="*"
          element={isAuthenticated ? <RoleBasedRedirect /> : <Navigate to="/" replace />}
        />
      </Routes>
      {isAuthenticated && <AIChatWidget />}
    </Router>
    </MotionConfig>
  )
}

export default App;