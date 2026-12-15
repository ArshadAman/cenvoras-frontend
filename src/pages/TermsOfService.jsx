import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import PublicNavbar from '../components/PublicNavbar';
import Seo from '../components/Seo';

export default function TermsOfService() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen font-body text-[var(--text-primary)] bg-[var(--bg-primary)]">
      <Seo
        title="Terms of Service & Subscription Agreement | Cenvora"
        description="Review Cenvora's SaaS subscription terms, free trial, Cashfree billing, cancellation and refund policy, AI/MCP connector terms, and legacy perpetual license addendum."
        canonicalPath="/terms"
      />

      <PublicNavbar
        links={[
          { label: 'Home', href: '/' },
          { label: 'Pricing', href: '/#pricing' },
          { label: 'HSN Lookup', href: '/gst-hsn-guide' },
          { label: 'Privacy', href: '/privacy' },
          { label: 'Contact', href: '/contact' },
        ]}
      />

      <main className="mx-auto max-w-3xl px-6 pb-20 pt-32 sm:pt-40">
        <div className="border-b border-[var(--border-subtle)] pb-6 mb-8">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-primary)] font-display">
            Terms of Service &amp; Subscription Agreement
          </h1>
          <p className="mt-2 text-xs text-[var(--text-muted)] font-mono">
            Last Updated: December 2026 • SaaS Subscription &amp; Legacy License Terms
          </p>
        </div>

        <div className="space-y-8 text-sm text-[var(--text-secondary)] leading-relaxed font-normal">
          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">1. Acceptance &amp; Scope of Services</h2>
            <p>
              By creating an account, starting a trial, purchasing a subscription, or accessing Cenvora across <span className="font-mono text-xs">cenvora.co.in</span>, <span className="font-mono text-xs">crm.cenvora.co.in</span>, or <span className="font-mono text-xs">api.cenvora.co.in</span> (including our Remote MCP server and AI connectors), you agree to these Terms of Service and our{' '}
              <Link to="/privacy" className="text-[var(--accent-primary)] hover:underline">Privacy Policy</Link>. If you are accepting on behalf of a business, you represent that you are authorized to bind that business.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">2. Subscription Plans, Free Trial &amp; Seat Limits</h2>
            <p className="mb-2">
              Cenvora is primarily offered as a cloud software-as-a-service (SaaS) subscription, including product options for <strong>Cenvora ERP</strong>, <strong>Cenvora CRM</strong>, the <strong>ERP + CRM Bundle</strong>, and <strong>Custom ERP / CRM</strong> deployments. Current plan features, billing cycles (such as 6-month and annual plans), and pricing are published on our{' '}
              <Link to="/#pricing" className="text-[var(--accent-primary)] hover:underline">Pricing page</Link> and confirmed at checkout.
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-muted)] text-xs sm:text-sm">
              <li><strong>14-Day Free Trial:</strong> New accounts receive a 14-day free trial to evaluate eligible modules. If you do not upgrade when the trial expires, your workspace moves to a limited Free tier covering core invoicing, customers, payments, and profile/export access while restricting premium modules.</li>
              <li><strong>Module Entitlements &amp; Seat Limits:</strong> Access to ERP, CRM, HRMS, AI Connectors (MCP), and team member/manager counts is governed by your active plan order and checkout terms.</li>
              <li><strong>Plan Changes &amp; Proration:</strong> Upgrading mid-cycle to a higher tier or longer billing cycle credits the unused value of your current paid period toward the new order, as calculated and shown in the upgrade quote before payment.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">3. Billing, Payments &amp; Taxes</h2>
            <p>
              Online subscription payments are processed securely through <strong>Cashfree Payments</strong>. You authorize Cenvora and Cashfree to process the payable amount shown on your order summary. Applicable taxes (if any) will be stated transparently at checkout or on your tax invoice. Cenvora reserves the right to update plan pricing for future renewal cycles with reasonable prior notice; changes will not affect an already paid billing term.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">4. Cancellation &amp; Refund Policy</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-muted)] text-xs sm:text-sm">
              <li><strong>Cancellation:</strong> You may cancel your subscription at any time to prevent renewal at the end of the current paid period. Your workspace retains paid access until the end of that term, after which it downgrades automatically to the limited Free tier.</li>
              <li><strong>No Partial-Period Refunds:</strong> Because you receive a 14-day free trial and full digital access upon activation, subscription fees are non-refundable for partially used billing periods, unused modules, or early cancellations.</li>
              <li><strong>Duplicate or Erroneous Charges:</strong> If you experience a duplicate payment, failed activation after debit, or billing discrepancy via Cashfree, email{' '}
                <a href="mailto:support@cenvora.co.in" className="text-[var(--accent-primary)] hover:underline">support@cenvora.co.in</a> with your order reference. Verified erroneous or duplicate charges will be refunded to the original payment method within 7 business days.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">5. Legacy &amp; Custom Perpetual License / AMC Addendum</h2>
            <p className="mb-2">
              This section applies <strong>only</strong> to grandfathered or custom enterprise customers who hold an executed Perpetual License or Annual Maintenance Contract (AMC) order with Cenvora:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-muted)] text-xs sm:text-sm">
              <li><strong>License Grant:</strong> Subject to your signed order and license key terms, you hold a non-exclusive, non-transferable license to use the licensed version of Cenvora for your internal business operations.</li>
              <li><strong>AMC &amp; Grace Period:</strong> Ongoing updates, statutory GST rule changes, security patches, and priority support require an active AMC. Upon AMC expiry, a 30-day grace period applies; thereafter, hosted/managed perpetual instances may transition to read-only AMC-locked mode for new write operations until renewed, while billing/subscription management and full data export/backup access remain available.</li>
              <li><strong>Self-Hosted Deployments:</strong> Customers running self-hosted instances are responsible for their own cloud infrastructure, server security, and backups.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">6. Data Ownership, Portability &amp; Migration</h2>
            <p>
              All business catalogs, invoices, accounting ledgers, customer/vendor records, CRM leads, and HR/payroll records you enter or import (including from TallyPrime XML or Marg ERP Excel/CSV/<span className="font-mono text-xs">.DBF</span> archives) remain your exclusive property. You may export your data in standard CSV, Excel, or full backup archive format at any time. Cenvora is not liable for pre-existing inaccuracies or formatting anomalies in legacy third-party data files you choose to import.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">7. AI Features, Remote MCP &amp; OAuth 2.1 Connectors</h2>
            <p>
              Eligible plans may access Cenvora&rsquo;s built-in AI assistant and Remote MCP server (<span className="font-mono text-xs">https://api.cenvora.co.in/mcp</span>) via OAuth 2.1 (PKCE) or scoped API keys (<span className="font-mono text-xs">cv_pat_&hellip;</span>). You are solely responsible for safeguarding API keys, selecting appropriate read/write scopes, reviewing preview/confirmation prompts before executing external actions (such as sending messages or generating e-Invoices/e-Way Bills), and complying with the terms of any external AI platform (such as ChatGPT, Claude, or Gemini) you connect. You may revoke access anytime under <strong>Settings &rarr; AI Connectors</strong>.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">8. Third-Party &amp; Optional Integrations</h2>
            <p>
              Features that connect to external services—including <strong>PeriOne</strong> (e-Way Bill / e-Invoice GSP), <strong>Meta WhatsApp Business Cloud API</strong>, <strong>Google Sign-In</strong>, and optional CRM lead-sync or advertising integrations (such as <strong>Meta Lead Ads / Conversions API, Google Ads, or LinkedIn Lead Gen Forms</strong>)—are subject to those providers&rsquo; availability and terms. Cenvora is not responsible for third-party API downtime, policy changes, or rejection of statutory filings by external portals.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">9. Acceptable Use, Tax &amp; Legal Compliance</h2>
            <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-muted)] text-xs sm:text-sm">
              <li><strong>Lawful Use:</strong> You agree to use Cenvora in compliance with applicable Indian laws, including the Information Technology Act, 2000, GST legislation, labour/payroll laws, and the DPDP Act, 2023. You must not use Cenvora CRM, public web forms (<span className="font-mono text-xs">/f/&hellip;</span>), or messaging templates for spam, unauthorized scraping, fraud, or unlawful outreach.</li>
              <li><strong>Account Security:</strong> You are responsible for keeping user credentials, sub-user role permissions, and API keys confidential.</li>
              <li><strong>No Tax or Legal Advice:</strong> Cenvora automates calculations, invoice formatting, GST report preparation, and payroll computations to assist your workflow, but final verification and statutory filing accuracy remain the responsibility of your business management and Chartered Accountant.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">10. Service Availability &amp; Limitation of Liability</h2>
            <p>
              We work diligently to keep Cenvora secure and available, but services are provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis without uninterrupted-uptime guarantees during maintenance, infrastructure outages, or force majeure events. To the maximum extent permitted by applicable law, Cenvora&rsquo;s total aggregate liability arising out of or relating to these Terms or the software shall not exceed the total fees actually paid by you to Cenvora during the twelve (12) months immediately preceding the claim. Cenvora is not liable for indirect, incidental, or consequential damages, including lost profits, tax penalties, or data loss caused by third-party services.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">11. Suspension, Termination &amp; Updates to Terms</h2>
            <p>
              We may suspend or terminate access if an account materially breaches these Terms, engages in abusive or unlawful activity, or poses a security risk. We may update these Terms from time to time; updated versions take effect when posted with a revised &ldquo;Last Updated&rdquo; date. Continued use of Cenvora after changes are posted constitutes acceptance.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">12. Governing Law &amp; Contact</h2>
            <p>
              These Terms are governed by the laws of India, and disputes shall be subject to the jurisdiction of competent courts in India. For commercial, licensing, billing, or legal inquiries, please contact us at{' '}
              <a href="mailto:support@cenvora.co.in" className="text-[var(--accent-primary)] hover:underline">support@cenvora.co.in</a> or via WhatsApp at{' '}
              <span className="text-[var(--status-success)] font-mono">+91 84569 66867</span>.
            </p>
          </section>
        </div>

        <div className="mt-12 pt-6 border-t border-[var(--border-subtle)] flex justify-between text-xs text-[var(--text-muted)]">
          <Link to="/" className="hover:text-[var(--text-primary)] transition-colors">&larr; Back to Home</Link>
          <Link to="/privacy" className="hover:text-[var(--text-primary)] transition-colors">Read Privacy Policy &rarr;</Link>
        </div>
      </main>
    </div>
  );
}
