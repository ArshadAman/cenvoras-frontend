import React, { useState } from 'react';
import { 
  BanknotesIcon, 
  ArchiveBoxIcon, 
  DocumentChartBarIcon, 
  UserGroupIcon, 
  Cog6ToothIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';

const categories = [
  {
    id: 'sales',
    title: 'Sales & Billing',
    icon: BanknotesIcon,
    description: 'Manage the complete order-to-cash cycle from quotations to GST tax invoices.',
    features: [
      { name: 'GST Tax Invoices', desc: 'Generate A4, A5, or thermal invoices with auto-calculated CGST, SGST, and IGST.' },
      { name: 'Quotations & Estimates', desc: 'Create quotations, share them via WhatsApp or email, and convert them into invoices.' },
      { name: 'Sales Orders & Challans', desc: 'Track customer orders, dispatch Delivery Challans, and bill completed deliveries.' },
      { name: 'Credit Notes & Returns', desc: 'Issue credit notes for returned goods or rate adjustments with ledger sync.' },
      { name: 'Price Lists & Dues', desc: 'Configure tiered customer price lists and track overdue balances or partial payments.' },
      { name: 'Warranty Tracking', desc: 'Monitor product warranties, active coverage windows, and claim histories.' },
    ]
  },
  {
    id: 'inventory',
    title: 'Warehouse & Stock',
    icon: ArchiveBoxIcon,
    description: 'Control multi-location inventory, batches, manufacturing BOMs, and supplier purchasing.',
    features: [
      { name: 'Multi-Warehouse & Transfers', desc: 'Track stock across multiple godowns and record inter-warehouse stock transfers.' },
      { name: 'Batch & Expiry Tracking', desc: 'Monitor batch numbers, manufacturing dates, and upcoming expiry alerts.' },
      { name: 'BOM & Manufacturing', desc: 'Define Bills of Materials (BOM) to assemble finished goods from raw components.' },
      { name: 'Purchase Orders & Bills', desc: 'Manage supplier POs, incoming purchase bills, and debit notes for returns.' },
      { name: 'Barcode Generator', desc: 'Print product barcode labels directly from your inventory catalog.' },
      { name: 'Stock Journals & Alerts', desc: 'Log stock adjustments, physical count reconciliations, and low-stock reorder alerts.' },
    ]
  },
  {
    id: 'accounting',
    title: 'Accounting, GST & CA',
    icon: DocumentChartBarIcon,
    description: 'Double-entry books, GST compliance, and 1-click handoff to your Chartered Accountant.',
    features: [
      { name: 'Ledgers & Chart of Accounts', desc: 'Customer, vendor, and general ledgers with Trial Balance and running balances.' },
      { name: 'P&L & Balance Sheet', desc: 'View Profit & Loss statements, Balance Sheets, and item-wise profitability.' },
      { name: 'GST Shield (GSTR-2B)', desc: 'Reconcile purchase bills against GSTR-2B to protect Input Tax Credit (ITC).' },
      { name: 'GSTR-1 & GSTR-3B Reports', desc: 'Generate structured tax summaries and tax registers ready for GST portal filing.' },
      { name: '1-Click Tally XML & CA Portal', desc: 'Export TallyPrime XML or share a read-only CA Portal magic link with your accountant.' },
      { name: 'Bank Reconciliation', desc: 'Match cash, UPI, and bank statement entries cleanly against your books.' },
    ]
  },
  {
    id: 'hr',
    title: 'HRMS & Payroll',
    icon: UserGroupIcon,
    description: 'End-to-end staff attendance, leave tracking, and compliant monthly payroll.',
    features: [
      { name: 'Employee Directory & Docs', desc: 'Maintain staff profiles, departments, designations, and HR documents.' },
      { name: 'Attendance & Leave Management', desc: 'Track daily attendance, leave types, leave balances, and approval workflows.' },
      { name: 'Salary Structures', desc: 'Configure custom allowances, bonuses, and deductions per role or employee.' },
      { name: 'Automated Payroll Runs', desc: 'Calculate monthly payroll with TDS, PF, PT, and advance/loan recoveries.' },
      { name: 'Payslips & HR Reports', desc: 'Generate downloadable employee payslips and statutory payroll summaries.' },
      { name: 'Employee Self-Service Portal', desc: 'Dedicated portal for staff to view payslips, attendance, tasks, and leave status.' },
    ]
  },
  {
    id: 'admin',
    title: 'AI, Controls & Security',
    icon: Cog6ToothIcon,
    description: 'AI forecasting, granular staff permissions, audit trails, and daily cloud backups.',
    features: [
      { name: 'AI Business Copilot', desc: 'Ask questions about sales, stock, and receivables right inside your workspace.' },
      { name: 'Sales & Restock Forecasting', desc: 'ML-driven demand forecasts and smart restock predictions based on sales velocity.' },
      { name: 'Role-Based Access', desc: 'Restrict billing staff to invoices while hiding cost prices and profit margins.' },
      { name: 'Timestamped Audit Logs', desc: 'Track who created, edited, or deleted any invoice, stock entry, or price.' },
      { name: 'Quick Keyboard Search', desc: 'Jump to any invoice, customer, or product quickly using keyboard navigation.' },
      { name: 'Daily Cloud Backups', desc: 'Automated daily encrypted backups with Excel/CSV and full business data exports.' },
    ]
  }
];

export default function DetailedFeatures() {
  const [activeCategory, setActiveCategory] = useState(categories[0].id);
  const activeData = categories.find(c => c.id === activeCategory);

  return (
    <div className="flex flex-col lg:flex-row gap-8 w-full">
      {/* Category Navigation */}
      <div className="w-full lg:w-1/3 flex flex-col gap-2">
        {categories.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`text-left p-4 rounded-xl border transition-all duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] flex items-start gap-3.5 ${
                isActive 
                  ? 'bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_28px_-10px_rgba(0,0,0,0.16)]' 
                  : 'bg-[var(--bg-primary)]/60 border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50'
              }`}
            >
              <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${isActive ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]' : 'bg-[var(--bg-primary)] text-[var(--text-muted)]'}`}>
                <cat.icon className="w-5 h-5" />
              </div>
              <div>
                <h4 className={`text-sm font-semibold mb-0.5 ${isActive ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}`}>
                  {cat.title}
                </h4>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed line-clamp-2">
                  {cat.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Feature Details Panel */}
      <div className="w-full lg:w-2/3">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-6 sm:p-8 h-full">
          <div className="mb-6 pb-5 border-b border-[var(--border-subtle)]">
            <h3 className="text-xl font-bold text-[var(--text-primary)] font-display">{activeData?.title}</h3>
            <p className="text-[var(--text-muted)] text-sm mt-1">{activeData?.description}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {activeData?.features.map((feature, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60">
                <div className="flex items-start gap-2.5">
                  <CheckIcon className="w-4 h-4 text-[var(--accent-primary)] mt-1 shrink-0" />
                  <div>
                    <h5 className="text-[var(--text-primary)] text-sm font-semibold mb-1">{feature.name}</h5>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">{feature.desc}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
