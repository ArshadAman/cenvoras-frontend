import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import PublicNavbar from '../components/PublicNavbar';
import Seo from '../components/Seo';

export default function PrivacyPolicy() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen font-body text-[var(--text-primary)] bg-[var(--bg-primary)]">
      <Seo
        title="Privacy Policy | Cenvora"
        description="Learn how Cenvora collects, protects, and processes ERP, CRM, HRMS, GST, AI/MCP connector, and billing data under India's DPDP Act, 2023."
        canonicalPath="/privacy"
      />

      <PublicNavbar
        links={[
          { label: 'Home', href: '/' },
          { label: 'Pricing', href: '/#pricing' },
          { label: 'HSN Lookup', href: '/gst-hsn-guide' },
          { label: 'Terms', href: '/terms' },
          { label: 'Contact', href: '/contact' },
        ]}
      />

      <main className="mx-auto max-w-3xl px-6 pb-20 pt-32 sm:pt-40">
        <div className="border-b border-[var(--border-subtle)] pb-6 mb-8">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--text-primary)] font-display">
            Privacy Policy
          </h1>
          <p className="mt-2 text-xs text-[var(--text-muted)] font-mono">
            Last Updated: December 2026 • Aligned with Digital Personal Data Protection (DPDP) Act, 2023 (India)
          </p>
        </div>

        <div className="space-y-8 text-sm text-[var(--text-secondary)] leading-relaxed font-normal">
          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">1. Your Business Data &amp; Our Role</h2>
            <p>
              Cenvora provides cloud-based ERP, GST billing, inventory, accounting, HRMS, payroll, CRM, lead operations, and AI-assisted workflow software across <span className="font-mono text-xs">cenvora.co.in</span>, <span className="font-mono text-xs">crm.cenvora.co.in</span>, and <span className="font-mono text-xs">api.cenvora.co.in</span>. Your business records, customer lists, pricing, payroll files, and financial ledgers remain your property. We do not sell, rent, or monetize your data with third-party advertisers.
            </p>
            <p className="mt-2">
              Under India&rsquo;s Digital Personal Data Protection (DPDP) Act, 2023: Cenvora acts as a <strong>Data Fiduciary</strong> for your account registration, billing, and support information, and as a <strong>Data Processor</strong> for personal data you upload about your customers, vendors, leads, and employees. You are responsible for obtaining any legally required notices or consents from your own customers, leads, and employees before entering their data into Cenvora.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">2. Information We Collect &amp; Process</h2>
            <p className="mb-2">
              Depending on the modules and features you use, Cenvora collects and processes the following categories of data:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-muted)] text-xs sm:text-sm">
              <li>
                <strong>Account, Auth &amp; Business Profile:</strong> Name, email, phone number, password hash, Google Sign-In profile identifiers (if you choose Sign in with Google), user roles and permissions, business name, address, state, country, currency, GSTIN, PAN, TRN (if applicable), drug license/GeM identifiers, and business bank/UPI/QR details for invoicing.
              </li>
              <li>
                <strong>Billing, Inventory, Accounting &amp; GST Compliance:</strong> Customers, vendors, products, batches, warehouses, quotations, sales/purchase orders, delivery challans, invoices, credit/debit notes, payments, transport/vehicle/LR details for e-Way Bills, IRN/EWB responses, GSTR-1/GSTR-2B/GSTR-3B reconciliation records, CA mapping profiles, and uploaded bank statements and transaction lines.
              </li>
              <li>
                <strong>HRMS, Payroll &amp; Sensitive Personal Data:</strong> When you use HR &amp; Payroll modules, you may store employee records including full name, parent/guardian name, date of birth, gender, address, personal email/phone, emergency contacts, profile photo, <strong>Aadhaar number, PAN, bank account number, IFSC, UPI ID, UAN, PF/ESIC identifiers</strong>, disability status indicator (for Professional Tax exemption), tax regime/declarations, salary/payslips, loans, attendance/leave logs, and uploaded HR documents.
              </li>
              <li>
                <strong>CRM, Lead Operations &amp; Public Web Forms:</strong> Accounts, contacts, leads, pipeline deals, call scripts and call logs, message templates, custom fields, agency quotes/invoices/payments, and submissions collected through Cenvora-hosted public web forms (<span className="font-mono text-xs">/f/&hellip;</span>) or shared quote links (<span className="font-mono text-xs">/q/&hellip;</span>).
              </li>
              <li>
                <strong>Data Migration &amp; Archives:</strong> Historical records you import from third-party systems such as TallyPrime (XML) or Marg ERP (Excel, CSV, or FoxPro <span className="font-mono text-xs">.DBF</span> archives), stored in your tenant&rsquo;s archive.
              </li>
              <li>
                <strong>Subscription, Technical &amp; Audit Logs:</strong> Subscription plan/status, Cashfree order and webhook identifiers (we do <strong>not</strong> store raw card numbers, CVVs, or UPI PINs), login timestamps, security/error logs, request mutation audit logs, and MCP tool-call logs when you use AI connectors.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">3. How We Use Your Data</h2>
            <p className="mb-2">We process data strictly to deliver, secure, and support the Cenvora services you configure:</p>
            <ul className="list-disc pl-5 space-y-1 text-[var(--text-muted)] text-xs sm:text-sm">
              <li>Operating ERP, GST billing, inventory, accounting, CRM, lead operations, HRMS, payroll, and CA portal workflows.</li>
              <li>Generating GST-compliant invoices, PDFs, GSTR reports, e-Way Bills, and e-Invoices.</li>
              <li>Processing subscription payments, upgrades, renewals, and invoicing via our payment gateway.</li>
              <li>Sending transactional notifications (invoices, payment reminders, offer letters, password resets, and system alerts).</li>
              <li>Enforcing tenant isolation, role-based access control (RBAC), fraud prevention, audit trails, and customer support.</li>
              <li>Executing AI assistant commands or external MCP tool calls that you explicitly initiate or authorize.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">4. Third-Party Subprocessors &amp; Optional Integrations</h2>
            <p className="mb-2">
              To run Cenvora reliably, we share only the minimum necessary data with trusted infrastructure and integration providers:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-[var(--text-muted)] text-xs sm:text-sm">
              <li><strong>Cashfree Payments:</strong> Subscription checkout, payment verification, and webhook reconciliation.</li>
              <li><strong>PeriOne (GST Suvidha Provider / GSP):</strong> Generating, updating, and cancelling e-Way Bills and e-Invoice IRNs when you invoke those features.</li>
              <li><strong>Google Identity Services:</strong> Optional Sign in with Google authentication.</li>
              <li><strong>Google Gemini API:</strong> Processing natural-language prompts inside Cenvora&rsquo;s built-in AI assistant to parse requested ERP/CRM commands.</li>
              <li><strong>AhaSend:</strong> Delivering transactional emails such as account verification, password resets, invoices, reminders, and HR communications.</li>
              <li><strong>Cloudinary:</strong> Private cloud storage for uploaded HR documents and automated PostgreSQL backup archives.</li>
              <li><strong>Google Fonts:</strong> Loading web typography inside the application interface.</li>
              <li><strong>Optional Messaging &amp; Ad-Platform Connectors (When Enabled by You):</strong> If you connect external channels such as the <strong>Meta WhatsApp Business Cloud API</strong> or optional CRM lead-sync/ad integrations (such as <strong>Meta Lead Ads / Conversions API, Google Ads, or LinkedIn Lead Gen Forms</strong>), Cenvora accesses and syncs only the lead, campaign, or messaging data required for the scopes you explicitly authorize.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">5. AI Features &amp; Remote MCP / OAuth 2.1 Connectors</h2>
            <p>
              Cenvora does <strong>not</strong> use your business records, invoices, CRM leads, or employee files to train Cenvora-owned or public AI models.
            </p>
            <p className="mt-2">
              If you connect an external AI assistant (such as ChatGPT, Claude, or Gemini) via Cenvora&rsquo;s Remote MCP server (<span className="font-mono text-xs">https://api.cenvora.co.in/mcp</span>) using OAuth 2.1 (PKCE) or a scoped API key (<span className="font-mono text-xs">cv_pat_&hellip;</span>), you choose the exact read/write scopes granted (for example, <span className="font-mono text-xs">billing:read</span>, <span className="font-mono text-xs">crm:write</span>, <span className="font-mono text-xs">hr:read</span>). Sensitive external actions (such as sending invoice messages, reminders, or generating e-Invoices/e-Way Bills) require explicit confirmation tokens. You can revoke any connector or API key at any time from <strong>Settings &rarr; AI Connectors</strong>. Once data is returned to a third-party AI platform you authorized, that platform&rsquo;s own privacy policy and data-handling terms apply.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">6. Cookies, Local Storage &amp; Analytics</h2>
            <p>
              Cenvora uses minimal, functional browser storage and cookies: authentication tokens (JWT access/refresh tokens) and UI theme preference (<span className="font-mono text-xs">cenvora_theme</span>) stored in <span className="font-mono text-xs">localStorage</span> / functional cookies, plus HTTP-only session and CSRF security cookies on our API. We do <strong>not</strong> embed third-party advertising trackers or behavioral analytics SDKs (such as Google Analytics, Mixpanel, or Hotjar) inside the app.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">7. Data Security, Storage &amp; Cross-Border Processing</h2>
            <p>
              All traffic between your browser, AI connectors, and Cenvora servers is encrypted in transit using TLS (HTTPS). We enforce tenant-level data isolation, role-based access controls, hashed credentials and OAuth tokens (SHA-256), CSRF/XSS/frame-denial protections, and automated database backup rotation (retaining rolling private backups in cloud storage). For self-hosted deployments, data resides on the infrastructure you operate.
            </p>
            <p className="mt-2">
              While core application hosting serves Indian SMEs, certain global cloud subprocessors (such as Cloudinary, AhaSend, Google Gemini, or user-authorized external AI platforms) may process or store data on servers outside India, subject to their security standards and contractual safeguards.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">8. Data Retention, Portability &amp; Deletion</h2>
            <p>
              You can export your customers, product catalogs, invoices, and business backup archives (CSV, Excel, or full backup ZIP) from Cenvora at any time. We retain active tenant data for the duration of your subscription or license. Following account closure or a verified deletion request, we delete or anonymize active account data within a reasonable period, while rolling encrypted backup archives expire automatically through normal rotation (currently up to 7 automated backups). Please note that statutory tax, GST, and accounting records may need to be retained by your business under applicable Indian law.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">9. Your Rights Under the DPDP Act, 2023</h2>
            <p className="mb-2">
              Where Cenvora acts as a Data Fiduciary (and in assisting our customers with Data Principal requests), you may exercise rights under the DPDP Act, 2023, including:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-[var(--text-muted)] text-xs sm:text-sm">
              <li>Requesting access to a summary of your personal data processed by Cenvora.</li>
              <li>Requesting correction, completion, or updating of inaccurate personal data.</li>
              <li>Requesting erasure of personal data no longer required for the purpose collected (subject to legal retention obligations).</li>
              <li>Withdrawing consent for optional processing or revoking OAuth/MCP connectors at any time.</li>
              <li>Registering a grievance or nominating a representative to exercise rights on your behalf.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">10. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy as Cenvora adds modules, integrations, or complies with evolving legal requirements. Material updates will be reflected by the &ldquo;Last Updated&rdquo; date above and, where appropriate, communicated via email or in-app notice.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[var(--text-primary)] mb-2">11. Grievance Officer &amp; Contact</h2>
            <p>
              For privacy questions, DPDP data requests, or grievances, please contact the <strong>Grievance Officer (Cenvora Privacy Team)</strong> at{' '}
              <a href="mailto:support@cenvora.co.in" className="text-[var(--accent-primary)] hover:underline">support@cenvora.co.in</a> or message us on WhatsApp at{' '}
              <span className="text-[var(--status-success)] font-mono">+91 84569 66867</span>. We aim to acknowledge and respond to privacy inquiries promptly.
            </p>
          </section>
        </div>

        <div className="mt-12 pt-6 border-t border-[var(--border-subtle)] flex justify-between text-xs text-[var(--text-muted)]">
          <Link to="/" className="hover:text-[var(--text-primary)] transition-colors">&larr; Back to Home</Link>
          <Link to="/terms" className="hover:text-[var(--text-primary)] transition-colors">Read Terms of Service &rarr;</Link>
        </div>
      </main>
    </div>
  );
}
