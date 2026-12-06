import React, { useState, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { PopupModal } from 'react-calendly';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckIcon,
  ArrowRightIcon,
  BoltIcon,
  ArchiveBoxIcon,
  DocumentChartBarIcon,
  ShieldCheckIcon,
  QrCodeIcon,
  BanknotesIcon,
  ChevronDownIcon,
  SparklesIcon,
  ClipboardDocumentIcon,
  KeyIcon,
  UsersIcon,
  CpuChipIcon,
} from '@heroicons/react/24/outline';
import PublicNavbar from '../components/PublicNavbar';
import Seo from '../components/Seo';
import DetailedFeatures from '../components/DetailedFeatures';
import BrandLogo from '../components/common/BrandLogo';
import { useTheme } from '../context/ThemeContext';

const HeroPrismCanvas = React.lazy(() => import('../components/3d/HeroPrismCanvas'));

// Framer Motion reveal wrapper
const Reveal = ({ children, delay = 0, className = '' }) => (
  <motion.div
    initial={{ opacity: 0, y: 24 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}
    className={className}
  >
    {children}
  </motion.div>
);

// Trust Marquee Strip
const TrustMarquee = () => {
  const items = [
    'GST Suvidha Provider (GSP) Gateway Ready',
    '1-Click Tally XML Export for Your CA',
    'NIC E-Way Bill & E-Invoice Standard',
    'ISO/IEC 27001 Security Standard Ready',
    '100% Indian Data Center Sovereignty',
    'Unlimited Staff Logins & Zero Per-User Fees',
    'Modular Custom ERP · Tailored to Your Trade',
  ];
  const doubled = [...items, ...items];
  return (
    <div className="relative z-10 overflow-hidden border-y border-[var(--border-subtle)] py-4 bg-[var(--bg-surface)]/90 backdrop-blur-md">
      <div className="flex gap-10 animate-marquee whitespace-nowrap">
        {doubled.map((item, i) => (
          <span key={i} className="flex items-center gap-2 text-xs font-mono font-medium text-[var(--text-muted)] tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)] shrink-0" />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
};

// Product Showcase with animated tab indicator
const ProductShowcase = () => {
  const [activeTab, setActiveTab] = useState('demo');
  const { isDark } = useTheme();

  const tabs = [
    {
      id: 'demo',
      label: 'New Invoice',
      icon: BoltIcon,
      lightImage: '/billing-demo-light.png',
      darkImage: '/billing-demo-dark.png',
    },
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: DocumentChartBarIcon,
      lightImage: '/dashboard-light.png',
      darkImage: '/dashboard-dark.png',
    },
    {
      id: 'sales',
      label: 'Sales Invoices',
      icon: BanknotesIcon,
      lightImage: '/sales-light.png',
      darkImage: '/sales-dark.png',
    },
    {
      id: 'inventory',
      label: 'Product Inventory',
      icon: ArchiveBoxIcon,
      lightImage: '/inventory-light.png',
      darkImage: '/inventory-dark.png',
    },
  ];

  return (
    <Reveal className="mt-16 sm:mt-20 w-full max-w-5xl mx-auto">
      {/* Tab Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors duration-200 cursor-pointer ${
                isActive
                  ? 'text-[var(--bg-primary)] font-bold'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="activeTabBg"
                  className="absolute inset-0 bg-[var(--text-primary)] rounded-xl shadow-lg"
                  transition={{ type: 'spring', stiffness: 380, damping: 35 }}
                />
              )}
              <span className="relative z-10 flex items-center gap-2">
                <Icon className={`w-4 h-4 ${isActive ? 'text-[var(--bg-primary)]' : 'text-[var(--text-muted)]'}`} />
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Browser Frame (Double-Bezel Hardware Architecture) */}
      <div className="bezel-shell">
        <div className="bezel-core">
          <div className="flex items-center px-4 py-3 bg-[var(--bg-primary)] border-b border-[var(--border-subtle)] text-xs text-[var(--text-muted)]">
            <div className="flex items-center gap-1.5 mr-4">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--text-muted)] opacity-40" />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--text-muted)] opacity-60" />
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--text-muted)] opacity-80" />
            </div>
            <div className="flex items-center gap-2 bg-[var(--bg-surface)] px-3 py-1 rounded-md border border-[var(--border-subtle)] font-mono text-xs text-[var(--text-muted)]">
              <ShieldCheckIcon className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>https://app.cenvora.com</span>
            </div>
          </div>

          <div className="relative min-h-[300px] sm:min-h-[500px] bg-[var(--bg-primary)] flex items-center justify-center">
            {tabs.map((tab) => (
              <img 
                key={tab.id}
                src={isDark ? tab.darkImage : tab.lightImage} 
                alt={`Cenvora ${tab.label} (${isDark ? 'Dark' : 'Light'} Mode)`} 
                loading="lazy"
                className={`w-full h-auto object-cover transition-opacity duration-300 ${
                  activeTab === tab.id ? 'opacity-100' : 'opacity-0 absolute inset-0 pointer-events-none'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </Reveal>
  );
};

// Animated FAQ Accordion
const FAQ_ITEMS = [
  {
    q: 'Can I import my existing products and customers from Excel or Tally?',
    a: 'Yes. We provide simple Excel and CSV import templates for your item catalog, starting stock counts, customer directory, and opening balances. Our engineering team also helps you migrate your data seamlessly with zero downtime.',
  },
  {
    q: 'Will my CA be able to file my GST returns without learning new software?',
    a: 'Yes, 100%. Cenvora comes with a built-in 1-Click Tally XML Export engine. At month-end, your accountant clicks one button to download sales, purchases, bank receipts, and journals, and imports the file directly into TallyPrime cleanly. Your CA does not have to learn or touch anything new.',
  },
  {
    q: 'Can we customize Cenvora or choose only specific modules?',
    a: 'Yes. With our Custom ERP plan, you don\'t have to pay for modules you don\'t use. You can pick only the workflows your business needs, request custom features or reports, and even add your own branding and domain. Contact our sales team on WhatsApp for a tailored quote.',
  },
  {
    q: 'How many devices and team members can use Cenvora?',
    a: 'You can create logins for cashiers, stock managers, sales staff, and your accountant. Cenvora does not penalize you with per-user subscription fees.',
  },
  {
    q: 'Where is our data stored? Is it private?',
    a: 'Your data is stored in dedicated, encrypted databases located in Indian data centers. We never sell or share your business data, and your records are completely isolated from other businesses.',
  },
  {
    q: 'Can counter billing staff operate this with keyboard shortcuts only?',
    a: 'Yes. Cenvora is optimized for rapid counter operation with keyboard navigation (Enter to advance inputs, Tab, Ctrl+S to save, Ctrl+P to print) so operators can issue invoices without touching a mouse.',
  },
];

const FaqAccordion = () => {
  const [openIdx, setOpenIdx] = useState(null);
  return (
    <div className="space-y-3 text-left">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={idx} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] backdrop-blur-md overflow-hidden">
            <button
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="w-full flex items-center justify-between p-6 text-left cursor-pointer group"
            >
              <h3 className="text-sm font-bold text-[var(--text-primary)] pr-4 group-hover:text-[var(--accent-primary)] transition-colors">{item.q}</h3>
              <ChevronDownIcon className={`w-5 h-5 text-[var(--text-muted)] shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <p className="px-6 pb-6 text-xs text-[var(--text-muted)] leading-relaxed font-body">{item.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
};

// ======= Main Landing Page =======
export default function LandingPage() {
  const [isCalendlyOpen, setIsCalendlyOpen] = useState(false);
  const [copiedField, setCopiedField] = useState(null);

  const handleCopyDemo = (field, value) => {
    navigator.clipboard?.writeText(value).then(() => {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1500);
    }).catch(() => {});
  };
  const siteUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Cenvora',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web, Android, iOS, Windows, Mac',
      url: siteUrl,
      description: 'GST billing and stock management software for Indian businesses. Available in 6-month Growth, Pro Annual cloud plans, or modular Custom ERP.',
      offers: {
        '@type': 'Offer',
        price: '17999',
        priceCurrency: 'INR',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ_ITEMS.map(item => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  ];

  return (
    <div className="font-body text-[var(--text-primary)] bg-[var(--bg-primary)] min-h-[100dvh]">
      <Seo
        title="Cenvora — Run Your Business & GST Billing From The Cloud"
        description="Run your business and billing from the cloud without changing your CA. GST invoices, live stock, and customer ledgers with 1-click Tally export."
        canonicalPath="/"
        structuredData={structuredData}
      />

      {/* Ambient Lighting Mesh */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-b from-[var(--accent-primary)]/10 via-[var(--accent-primary)]/5 to-transparent blur-3xl opacity-30 dark:opacity-50" />
        <div className="absolute top-[40%] right-[-100px] w-[500px] h-[500px] bg-gradient-to-b from-[var(--accent-primary)]/10 to-transparent blur-3xl opacity-30 dark:opacity-40" />
        <div className="absolute top-[75%] left-[-100px] w-[500px] h-[500px] bg-gradient-to-b from-[var(--accent-primary)]/10 to-transparent blur-3xl opacity-20 dark:opacity-30" />
      </div>

      <PublicNavbar
        links={[
          { label: 'Features', href: '#features' },
          { label: 'Pricing', href: '#pricing' },
          { label: 'HSN Lookup', href: '/gst-hsn-guide' },
          { label: 'Contact', href: '/contact' },
        ]}
      />

      {/* ─── 1. HERO — Split Layout (Left text / Right 3D) ─── */}
      <section className="relative z-10 pt-28 sm:pt-36 pb-12 sm:pb-20 px-6">
        <div className="max-w-6xl mx-auto flex flex-col lg:flex-row items-center gap-10 lg:gap-16">
          {/* Left Column — Copy */}
          <div className="flex-1 max-w-xl lg:max-w-none">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
              className="mb-5"
            >
              <span className="eyebrow-pill font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
                Built for Indian SMEs &amp; Distributors
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[var(--text-primary)] leading-[1.08]"
            >
              Run your business and billing from the cloud.{' '}
              <span className="text-[var(--accent-primary)]">Without changing your CA.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 text-base sm:text-lg text-[var(--text-muted)] max-w-lg leading-relaxed"
            >
              GST invoices, live stock, and customer ledgers with 1-click Tally export for your accountant. Zero remote-desktop lag. No per-user traps.
            </motion.p>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="mt-8 flex flex-col sm:flex-row items-start gap-3.5"
            >
              <button
                onClick={() => setIsCalendlyOpen(true)}
                className="btn-pill-cta group"
              >
                <span>Book a Free Demo</span>
                <span className="btn-pill-icon bg-black/15 dark:bg-black/20 group-hover:translate-x-0.5 group-hover:-translate-y-[1px]">
                  <ArrowRightIcon className="w-4 h-4" />
                </span>
              </button>

              <a
                href="https://wa.me/918456966867?text=Hi%20Cenvora%2C%20I%20would%20like%20to%20see%20a%20quick%20demo%20of%20the%20billing%20software."
                target="_blank"
                rel="noreferrer"
                className="btn-pill-cta-secondary group"
              >
                <span>Chat on WhatsApp</span>
                <span className="btn-pill-icon bg-[var(--bg-primary)] border border-[var(--border-subtle)] group-hover:translate-x-0.5 group-hover:-translate-y-[1px]">
                  <ArrowRightIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                </span>
              </a>
            </motion.div>

            {/* Trust micro-strip */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--text-muted)] font-medium"
            >
              <span className="flex items-center gap-1.5 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
                1-Click Tally Export
              </span>
              <span className="flex items-center gap-1.5 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
                No monthly per-user fees
              </span>
              <span className="flex items-center gap-1.5 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
                100% India-hosted data
              </span>
            </motion.div>
          </div>

          {/* Right Column — 3D Canvas */}
          <div className="flex-1 w-full lg:w-auto">
            <Suspense fallback={<div className="h-[420px] animate-pulse bg-[var(--bg-surface)] rounded-3xl" />}>
              <HeroPrismCanvas />
            </Suspense>
          </div>
        </div>
      </section>

      {/* ─── Trust Marquee Strip ─── */}
      <TrustMarquee />

      {/* ─── 2. CORE PILLARS — Rich 6-Card Asymmetric Bento Grid ─── */}
      <section id="features" className="relative z-10 py-24 px-6 bg-[var(--bg-primary)]">
        <div className="max-w-6xl mx-auto">
          <Reveal>
            <div className="max-w-2xl mb-14">
              <span className="eyebrow-pill font-mono mb-4">Complete ERP Architecture</span>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
                Everything your business runs on
              </h2>
              <p className="mt-3 text-[var(--text-muted)] text-sm sm:text-base font-body">
                Six integrated modules built for Indian distributors, wholesalers, and growing teams — from counter billing to payroll and CA-ready GST filings.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
            {/* 1. GST Billing & Order-to-Cash (Wide 4-col) */}
            <Reveal className="md:col-span-4 bezel-shell group">
              <div className="bezel-core h-full p-6 sm:p-7 flex flex-col justify-between gap-6 transition-colors duration-300 group-hover:border-[var(--accent-primary)]/50">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="max-w-md">
                    <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-mono font-semibold text-[var(--accent-primary)] mb-3">
                      <BanknotesIcon className="w-3.5 h-3.5" />
                      Billing &amp; Order-to-Cash
                    </div>
                    <h3 className="font-display text-xl font-bold text-[var(--text-primary)] mb-2">
                      GST Billing, Orders &amp; Challans
                    </h3>
                    <p className="text-sm text-[var(--text-muted)] leading-relaxed font-body">
                      Move smoothly from Quotations and Sales Orders to Delivery Challans and A4/A5/Thermal GST invoices — with auto CGST/SGST/IGST, price lists, credit notes, and warranty tracking.
                    </p>
                  </div>
                </div>

                {/* Micro-UI Preview: Order-to-Cash + Invoice Strip */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <div className="flex items-center gap-1.5 text-[var(--text-muted)]">
                      <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]">Quote</span>
                      <span>→</span>
                      <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]">Sales Order</span>
                      <span>→</span>
                      <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]">Challan</span>
                      <span>→</span>
                      <span className="px-2 py-0.5 rounded bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/40 text-[var(--accent-primary)] font-semibold">Tax Invoice</span>
                    </div>
                    <span className="text-[var(--text-muted)]">A4 · A5 · Thermal</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs font-mono font-tabular">
                    <div className="rounded-lg bg-[var(--bg-surface)] px-3 py-2 border border-[var(--border-subtle)]">
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Tax Split</div>
                      <div className="font-semibold text-[var(--text-primary)] mt-0.5">CGST + SGST / IGST</div>
                    </div>
                    <div className="rounded-lg bg-[var(--bg-surface)] px-3 py-2 border border-[var(--border-subtle)]">
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Returns</div>
                      <div className="font-semibold text-[var(--text-primary)] mt-0.5">Credit &amp; Debit Notes</div>
                    </div>
                    <div className="rounded-lg bg-[var(--bg-surface)] px-3 py-2 border border-[var(--border-subtle)]">
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Pricing</div>
                      <div className="font-semibold text-[var(--text-primary)] mt-0.5">Custom Price Lists</div>
                    </div>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* 2. Multi-Warehouse & Batch/BOM Inventory (2-col) */}
            <Reveal delay={0.05} className="md:col-span-2 bezel-shell group">
              <div className="bezel-core h-full p-6 sm:p-7 flex flex-col justify-between gap-5 transition-colors duration-300 group-hover:border-[var(--accent-primary)]/50">
                <div>
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-mono font-semibold text-[var(--accent-primary)] mb-3">
                    <ArchiveBoxIcon className="w-3.5 h-3.5" />
                    Warehouse &amp; Stock
                  </div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mb-1.5">
                    Multi-Warehouse, Batch &amp; BOM
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed font-body">
                    Track godown transfers, batch expiry dates, manufacturing BOMs, barcodes, and low-stock alerts automatically.
                  </p>
                </div>

                {/* Micro-UI Preview: Warehouse & Batch Bars */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3.5 space-y-2.5 text-xs font-mono font-tabular">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[var(--text-primary)] font-medium">Main Godown</span>
                      <span className="text-[var(--text-muted)]">1,420 units</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                      <div className="h-full w-4/5 rounded-full bg-[var(--accent-primary)]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-[var(--text-primary)] font-medium">Branch Store</span>
                      <span className="text-[var(--text-muted)]">385 units</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                      <div className="h-full w-2/5 rounded-full bg-[var(--accent-primary)]/70" />
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">Batch &amp; Expiry</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">BOM</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">Barcodes</span>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* 3. Accounting, GST Shield & Tally XML (3-col) */}
            <Reveal delay={0.1} className="md:col-span-3 bezel-shell group">
              <div className="bezel-core h-full p-6 sm:p-7 flex flex-col justify-between gap-5 transition-colors duration-300 group-hover:border-[var(--accent-primary)]/50">
                <div>
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-mono font-semibold text-[var(--accent-primary)] mb-3">
                    <DocumentChartBarIcon className="w-3.5 h-3.5" />
                    Accounting, GST &amp; CA
                  </div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mb-1.5">
                    Ledgers, GST Shield &amp; 1-Click Tally XML
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed font-body">
                    Full double-entry ledgers, P&amp;L, Balance Sheet, Bank Reconciliation, GSTR-2B ITC Shield, and a dedicated CA Portal with TallyPrime XML export.
                  </p>
                </div>

                {/* Micro-UI Preview: GST & CA Export Strip */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3.5 grid grid-cols-2 gap-2.5 text-xs font-mono">
                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                    <div className="text-[10px] text-[var(--text-muted)] uppercase">GST Shield</div>
                    <div className="font-semibold text-[var(--text-primary)] mt-0.5 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      GSTR-2B Matched
                    </div>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-2.5">
                    <div className="text-[10px] text-[var(--text-muted)] uppercase">CA Handoff</div>
                    <div className="font-semibold text-[var(--text-primary)] mt-0.5">Tally XML + Portal</div>
                  </div>
                  <div className="col-span-2 flex flex-wrap gap-1.5 pt-1 text-[10px] text-[var(--text-muted)]">
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">GSTR-1 &amp; 3B</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">Trial Balance</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">P&amp;L</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">Bank Recon</span>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* 4. HRMS & Automated Payroll (3-col) */}
            <Reveal delay={0.15} className="md:col-span-3 bezel-shell group">
              <div className="bezel-core h-full p-6 sm:p-7 flex flex-col justify-between gap-5 transition-colors duration-300 group-hover:border-[var(--accent-primary)]/50">
                <div>
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-mono font-semibold text-[var(--accent-primary)] mb-3">
                    <UsersIcon className="w-3.5 h-3.5" />
                    HRMS &amp; Payroll
                  </div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mb-1.5">
                    Attendance, Payroll Runs &amp; Payslips
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed font-body">
                    Manage staff attendance, leaves, salary structures, advances, TDS/PF/PT calculations, payslips, and an employee self-service portal.
                  </p>
                </div>

                {/* Micro-UI Preview: Payroll Summary */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3.5 space-y-2.5 text-xs font-mono">
                  <div className="flex items-center justify-between rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2">
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Monthly Payroll Run</div>
                      <div className="font-semibold text-[var(--text-primary)]">TDS · PF · PT · Advances</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 text-[10px] font-bold">Payslips Ready</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] text-[var(--text-muted)]">
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">Attendance</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">Leave Balances</span>
                    <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">Employee Portal</span>
                  </div>
                </div>
              </div>
            </Reveal>

            {/* 5. AI Copilot & Demand Forecasting (3-col) */}
            <Reveal delay={0.2} className="md:col-span-3 bezel-shell group">
              <div className="bezel-core h-full p-6 sm:p-7 flex flex-col justify-between gap-5 transition-colors duration-300 group-hover:border-[var(--accent-primary)]/50">
                <div>
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-mono font-semibold text-[var(--accent-primary)] mb-3">
                    <CpuChipIcon className="w-3.5 h-3.5" />
                    AI &amp; Intelligence
                  </div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mb-1.5">
                    AI Copilot &amp; Demand Forecasting
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed font-body">
                    Ask business questions in plain language, view ML-powered sales forecasts, get smart restock alerts, and track item-wise profit margins.
                  </p>
                </div>

                {/* Micro-UI Preview: Sparkline + Restock */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3.5 flex items-center justify-between gap-4">
                  <div className="space-y-1 text-xs font-mono">
                    <div className="text-[10px] text-[var(--text-muted)] uppercase">30-Day Sales Forecast</div>
                    <div className="font-semibold text-[var(--text-primary)]">Restock &amp; Margin Signals</div>
                    <div className="flex gap-1.5 pt-1 text-[10px] text-[var(--text-muted)]">
                      <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">AI Chat</span>
                      <span className="px-2 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)]">Item P&amp;L</span>
                    </div>
                  </div>
                  <svg viewBox="0 0 120 44" className="w-28 h-11 shrink-0 text-[var(--accent-primary)]" fill="none" aria-hidden="true">
                    <path d="M4 36 L24 28 L42 31 L62 19 L82 22 L102 10 L116 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M4 36 L24 28 L42 31 L62 19 L82 22 L102 10 L116 6 L116 42 L4 42 Z" fill="currentColor" fillOpacity="0.12" />
                    <circle cx="116" cy="6" r="3" fill="currentColor" />
                  </svg>
                </div>
              </div>
            </Reveal>

            {/* 6. Staff Roles & Audit Controls (3-col) */}
            <Reveal delay={0.25} className="md:col-span-3 bezel-shell group">
              <div className="bezel-core h-full p-6 sm:p-7 flex flex-col justify-between gap-5 transition-colors duration-300 group-hover:border-[var(--accent-primary)]/50">
                <div>
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-mono font-semibold text-[var(--accent-primary)] mb-3">
                    <ShieldCheckIcon className="w-3.5 h-3.5" />
                    Roles &amp; Audit Controls
                  </div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mb-1.5">
                    Granular Permissions &amp; Audit Logs
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed font-body">
                    Give cashiers billing-only access while hiding cost prices and margins. Track every edit or deletion with timestamped audit logs and daily backups.
                  </p>
                </div>

                {/* Micro-UI Preview: Role Matrix */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3.5 space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-1.5">
                    <span className="text-[var(--text-primary)] font-medium">Cashier / Sales</span>
                    <span className="text-[10px] text-[var(--text-muted)]">Billing Only · Cost Hidden</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-1.5">
                    <span className="text-[var(--text-primary)] font-medium">Audit Trail</span>
                    <span className="text-[10px] text-[var(--accent-primary)] font-semibold">User + Timestamp Logged</span>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ─── 3. PRODUCT SHOWCASE (Tabs) ─── */}
      <section className="relative z-10 py-24 px-6 bg-[var(--bg-primary)]">
        <div className="max-w-5xl mx-auto">
          <Reveal>
            <div className="max-w-2xl mx-auto text-center mb-4">
              <span className="eyebrow-pill font-mono mb-4">Live Workspace</span>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
                See the whole system
              </h2>
              <p className="mt-3 text-[var(--text-muted)] text-sm sm:text-base font-body">
                From billing to staff permissions — every module built for smooth daily trade.
              </p>
            </div>
          </Reveal>
          <ProductShowcase />
        </div>
      </section>

      {/* ─── 4. DETAILED FEATURES EXPLORER ─── */}
      <section className="relative z-10 py-24 border-t border-[var(--border-subtle)] px-6 bg-[var(--bg-surface)]/40">
        <div className="max-w-5xl mx-auto">
          <DetailedFeatures />
        </div>
      </section>

      {/* ─── 6. PRICING ─── */}
      <section id="pricing" className="relative z-10 py-24 border-t border-[var(--border-subtle)] px-6 bg-[var(--bg-primary)]">
        <div className="max-w-5xl mx-auto">
          <Reveal>
            <div className="max-w-2xl mx-auto text-center mb-16">
              <span className="eyebrow-pill font-mono mb-4">Transparent Pricing</span>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
                Simple plans that scale with your business
              </h2>
              <p className="mt-3 text-[var(--text-muted)] text-sm sm:text-base font-body">
                Start with a 14-day free trial. Lock in full cloud ERP access on a 6-month or annual plan, or customize Cenvora around your exact workflow.
              </p>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {/* Tier 1: Growth (6-Month Cloud Plan) */}
            <Reveal delay={0}>
              <div className="h-full p-7 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] backdrop-blur-md flex flex-col justify-between hover:border-[var(--accent-primary)] transition-all">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] font-mono">6-Month Cloud Plan</div>
                  <h3 className="font-display text-xl font-bold text-[var(--text-primary)] mt-1">Growth</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed font-body">
                    Full Cenvora Cloud ERP access with semi-annual flexibility — ideal for growing shops and distributors.
                  </p>

                  <div className="mt-6 pb-6 border-b border-[var(--border-subtle)]">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold text-[var(--text-primary)] font-mono font-tabular">₹2,500</span>
                      <span className="text-xs text-[var(--text-muted)] font-medium">/month</span>
                    </div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5 font-medium">Billed ₹15,000 every 6 months</div>
                    <div className="mt-4 p-3.5 bg-[var(--bg-primary)] rounded-xl text-xs space-y-1.5 text-[var(--text-muted)] border border-[var(--border-subtle)] font-mono font-tabular">
                      <div className="flex justify-between"><span>All Core Modules:</span><span className="text-[var(--text-primary)] font-medium">Included</span></div>
                      <div className="flex justify-between"><span>Cloud Hosting &amp; Backups:</span><span className="text-[var(--text-primary)] font-medium">Included</span></div>
                    </div>
                  </div>

                  <ul className="mt-6 space-y-2.5 text-xs text-[var(--text-muted)]">
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Full GST billing, e-invoicing &amp; stock management</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Unlimited invoices &amp; generous team logins</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> 1-Click Tally XML Export for your CA</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Automated daily cloud backups &amp; GST updates</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> WhatsApp &amp; email support</li>
                  </ul>
                </div>

                <div className="mt-8 pt-4">
                  <Link
                    to="/signup"
                    className="btn-secondary !text-xs !py-3 w-full text-center block cursor-pointer"
                  >
                    Start 14-Day Free Trial
                  </Link>
                </div>
              </div>
            </Reveal>

            {/* Tier 2: Pro Annual (Best Value / Highlighted) */}
            <Reveal delay={0.1}>
              <div className="bezel-shell h-full relative">
                {/* Centered Badge */}
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-black uppercase rounded-full shadow-[0_8px_20px_-6px_rgba(0,0,0,0.28)] flex items-center gap-1.5 whitespace-nowrap z-20">
                  <SparklesIcon className="w-3.5 h-3.5" />
                  Save 20% · Best Value
                </div>
                <div className="bezel-core h-full p-7 border-2 border-[var(--accent-primary)] flex flex-col justify-between">

                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)] font-mono">Annual Cloud Plan</div>
                  <h3 className="font-display text-xl font-bold text-[var(--text-primary)] mt-1">Pro Annual</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed font-body">
                    Everything in Growth with our annual commitment discount — built for established businesses.
                  </p>

                  <div className="mt-6 pb-6 border-b border-[var(--border-subtle)]">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-extrabold text-[var(--text-primary)] font-mono font-tabular">₹1,999</span>
                      <span className="text-xs text-[var(--text-muted)] font-medium">/month</span>
                    </div>
                    <div className="text-xs text-[var(--accent-primary)] mt-0.5 font-bold">Billed ₹23,988/year (Save ₹6,012 vs Growth)</div>
                    <div className="mt-4 p-3.5 bg-[var(--bg-primary)] rounded-xl text-xs space-y-1.5 text-[var(--text-muted)] border border-[var(--border-subtle)] font-mono font-tabular">
                      <div className="flex justify-between"><span>Annual Discount:</span><span className="text-[var(--accent-primary)] font-medium">20% Off (₹6,012 saved)</span></div>
                      <div className="flex justify-between"><span>All Core Modules:</span><span className="text-[var(--text-primary)] font-medium">Included</span></div>
                    </div>
                  </div>

                  <ul className="mt-6 space-y-2.5 text-xs text-[var(--text-primary)] font-medium">
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Everything in Growth — all ERP &amp; inventory modules</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Priority onboarding &amp; data import assistance</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> 1-Click Tally XML Export for your CA</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Automated daily cloud backups &amp; GST updates</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Priority WhatsApp support</li>
                  </ul>
                </div>

                <div className="mt-8 pt-4">
                  <Link
                    to="/signup"
                    className="btn-primary !text-xs !py-3 w-full text-center block shadow-md cursor-pointer"
                  >
                    Start 14-Day Free Trial
                  </Link>
                </div>
              </div>
              </div>
            </Reveal>

            {/* Tier 3: Custom ERP (Contact Sales) */}
            <Reveal delay={0.2}>
              <div className="h-full p-7 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] backdrop-blur-md flex flex-col justify-between hover:border-[var(--accent-primary)] transition-all">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] font-mono">Modular &amp; Tailored</div>
                  <h3 className="font-display text-xl font-bold text-[var(--text-primary)] mt-1">Custom ERP</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed font-body">
                    Don&apos;t need all modules, or need extra features built specifically for your trade? Customize Cenvora to your exact needs.
                  </p>

                  <div className="mt-6 pb-6 border-b border-[var(--border-subtle)]">
                    <div className="text-3xl font-extrabold text-[var(--text-primary)] font-mono font-tabular">Custom Quote</div>
                    <div className="text-xs text-[var(--text-muted)] mt-0.5 font-medium">Pay only for the modules &amp; features you need</div>
                    <div className="mt-4 p-3.5 bg-[var(--bg-primary)] rounded-xl text-xs space-y-1.5 text-[var(--text-muted)] border border-[var(--border-subtle)] font-mono font-tabular">
                      <div className="flex justify-between"><span>Module Selection:</span><span className="text-[var(--text-primary)] font-medium">Pick What You Need</span></div>
                      <div className="flex justify-between"><span>Custom Workflows:</span><span className="text-[var(--accent-primary)] font-medium">Built to Order</span></div>
                    </div>
                  </div>

                  <ul className="mt-6 space-y-2.5 text-xs text-[var(--text-muted)]">
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Remove modules you don&apos;t use for leaner pricing</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Add custom features, reports, or trade-specific workflows</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Custom domain (erp.yourbrand.com) &amp; white-label PDFs</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Custom API integrations &amp; Tally/Excel migration help</li>
                    <li className="flex items-center gap-2"><CheckIcon className="w-4 h-4 text-[var(--accent-primary)] shrink-0" /> Dedicated founder &amp; engineering support</li>
                  </ul>
                </div>

                <div className="mt-8 pt-4">
                  <a
                    href="https://wa.me/918456966867?text=Hi%20Cenvora%20Team%2C%20I%20am%20interested%20in%20a%20Custom%20ERP%20plan%20and%20would%20like%20to%20discuss%20modules%20and%20pricing%20for%20my%20business."
                    target="_blank"
                    rel="noreferrer"
                    className="btn-secondary !text-xs !py-3 w-full text-center block cursor-pointer"
                  >
                    Contact Sales on WhatsApp
                  </a>
                  <Link
                    to="/contact"
                    className="mt-2.5 block text-center text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition-colors"
                  >
                    Or send us a message via contact form →
                  </Link>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Try Before Spending a Single Rupee */}
          <Reveal delay={0.15}>
            <div className="mt-10 p-7 sm:p-9 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] backdrop-blur-md shadow-sm">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7 space-y-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono font-semibold uppercase tracking-wider bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] border border-[var(--accent-primary)]/20">
                    <KeyIcon className="w-3.5 h-3.5" />
                    Zero-Risk Live Sandbox
                  </span>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
                    Signup to try now before spending a single rupee.
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] leading-relaxed font-body max-w-xl">
                    Explore live GST invoicing, multi-warehouse stock transfers, and 1-click Tally XML export right now — sign in with our sample demo account or create your own demo workspace in 30 seconds.
                  </p>
                  <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <Link
                      to="/signup"
                      className="btn-primary !text-xs !py-3 !px-5 text-center inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Create Your Own Demo Account</span>
                      <ArrowRightIcon className="w-4 h-4" />
                    </Link>
                    <Link
                      to="/login"
                      className="btn-secondary !text-xs !py-3 !px-5 text-center inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Login with Sample Account</span>
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-5 p-5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] font-mono">
                    Sample Demo Credentials
                  </div>
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    <div className="min-w-0">
                      <div className="text-[11px] text-[var(--text-muted)]">Username / Email</div>
                      <div className="text-xs sm:text-sm font-mono font-semibold text-[var(--text-primary)] truncate">
                        arshadaman202@gmail.com
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyDemo('email', 'arshadaman202@gmail.com')}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      {copiedField === 'email' ? (
                        <>
                          <CheckIcon className="w-3.5 h-3.5 text-[var(--status-success)]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <ClipboardDocumentIcon className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                    <div className="min-w-0">
                      <div className="text-[11px] text-[var(--text-muted)]">Password</div>
                      <div className="text-xs sm:text-sm font-mono font-semibold text-[var(--text-primary)]">
                        demo1234
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyDemo('password', 'demo1234')}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                    >
                      {copiedField === 'password' ? (
                        <>
                          <CheckIcon className="w-3.5 h-3.5 text-[var(--status-success)]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <ClipboardDocumentIcon className="w-3.5 h-3.5" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ─── 7. FAQ ─── */}
      <section className="relative z-10 py-24 border-t border-[var(--border-subtle)] px-6 bg-[var(--bg-primary)]">
        <div className="max-w-3xl mx-auto">
          <Reveal>
            <div className="text-center mb-14">
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
                Frequently Asked Questions
              </h2>
            </div>
          </Reveal>
          <FaqAccordion />
        </div>
      </section>

      {/* ─── 8. FINAL CTA ─── */}
      <section className="relative z-10 py-20 border-t border-[var(--border-subtle)] px-6 text-center bg-[var(--bg-surface)]">
        <Reveal>
          <div className="max-w-2xl mx-auto">
            <span className="eyebrow-pill font-mono mb-4">Get Started</span>
            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
              See it live in 20 minutes.
            </h2>
            <p className="mt-3 text-[var(--text-muted)] text-sm font-body">
              Book a screen walkthrough or chat with our team on WhatsApp.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <button
                onClick={() => setIsCalendlyOpen(true)}
                className="w-full sm:w-auto btn-pill-cta group"
              >
                <span>Book a Free Demo</span>
                <span className="btn-pill-icon bg-black/15 dark:bg-black/20 group-hover:translate-x-0.5 group-hover:-translate-y-[1px]">
                  <ArrowRightIcon className="w-4 h-4" />
                </span>
              </button>
              <a
                href="https://wa.me/918456966867"
                target="_blank"
                rel="noreferrer"
                className="w-full sm:w-auto btn-pill-cta-secondary group"
              >
                <span>Chat on WhatsApp</span>
                <span className="btn-pill-icon bg-[var(--bg-primary)] border border-[var(--border-subtle)] group-hover:translate-x-0.5 group-hover:-translate-y-[1px]">
                  <ArrowRightIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                </span>
              </a>
            </div>

            {/* Trial link */}
            <div className="mt-5">
              <Link
                to="/signup"
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] text-xs font-medium transition-colors inline-flex items-center gap-1.5"
              >
                Or start a 14-day free trial <ArrowRightIcon className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ─── 9. FOOTER — 3-Column ─── */}
      <footer className="relative z-10 py-14 border-t border-[var(--border-subtle)] px-6 text-xs text-[var(--text-muted)] bg-[var(--bg-primary)]">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-10 sm:gap-8">
          {/* Col 1: Brand */}
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <BrandLogo className="h-9 sm:h-10 w-auto" />
            </div>
            <p className="text-[var(--text-muted)] leading-relaxed">
              Simple business software. GST billing, inventory, and customer management for Indian businesses.
            </p>
            <p className="mt-4 text-[var(--text-muted)] font-mono">&copy; {new Date().getFullYear()} Cenvora.</p>
          </div>

          {/* Col 2: Product */}
          <div>
            <h4 className="text-[var(--text-primary)] font-semibold mb-3 font-display text-sm">Product</h4>
            <ul className="space-y-2">
              <li><a href="#features" className="hover:text-[var(--text-primary)] transition-colors">Features</a></li>
              <li><a href="#pricing" className="hover:text-[var(--text-primary)] transition-colors">Pricing</a></li>
              <li><Link to="/gst-hsn-guide" className="hover:text-[var(--text-primary)] transition-colors">HSN Lookup</Link></li>
              <li><Link to="/sitemap" className="hover:text-[var(--text-primary)] transition-colors">Sitemap</Link></li>
            </ul>
          </div>

          {/* Col 3: Company */}
          <div>
            <h4 className="text-[var(--text-primary)] font-semibold mb-3 font-display text-sm">Company</h4>
            <ul className="space-y-2">
              <li><Link to="/contact" className="hover:text-[var(--text-primary)] transition-colors">Contact</Link></li>
              <li><Link to="/privacy" className="hover:text-[var(--text-primary)] transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-[var(--text-primary)] transition-colors">Terms of Service</Link></li>
              <li>
                <a
                  href="https://wa.me/918456966867"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[var(--text-primary)] transition-colors inline-flex items-center gap-1.5"
                >
                  WhatsApp (+91 84569 66867)
                </a>
              </li>
            </ul>
          </div>
        </div>
      </footer>

      {/* Calendly Modal */}
      <PopupModal
        url="https://calendly.com/cenvora"
        onModalClose={() => setIsCalendlyOpen(false)}
        open={isCalendlyOpen}
        rootElement={document.getElementById("root")}
      />
    </div>
  );
}
