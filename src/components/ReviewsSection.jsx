import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { StarIcon, CheckBadgeIcon, MapPinIcon } from '@heroicons/react/24/solid';

const FEATURED_REVIEWS = [
  {
    id: 'kamal-enterprises',
    business: 'Kamal Enterprises',
    initials: 'KE',
    location: 'Khurda, Odisha',
    trade: 'Wholesale & Distribution',
    role: 'Proprietor',
    outcome: 'Order-to-Cash & Tally XML',
    rating: 5,
    quote:
      'Moving from Quotations and Delivery Challans straight to GST tax invoices without re-entering items has streamlined our daily dispatch. At month-end, we export Tally XML in one click and share the CA Portal link—our accountant gets clean books without us chasing files.',
  },
  {
    id: 'krishna-agency',
    business: 'Krishna Agency',
    initials: 'KA',
    location: 'Khurda, Odisha',
    trade: 'FMCG & General Agency',
    role: 'Managing Partner',
    outcome: 'Multi-Godown & Staff Controls',
    rating: 5,
    quote:
      'We track stock across godowns with batch and expiry alerts, and our billing counter runs smoothly on thermal and A4 prints. With role-based permissions and unlimited staff logins, our counter team handles invoices while cost prices and margins stay protected.',
  },
];

const SUPPORTING_REVIEWS = [
  {
    id: 'shree-ganesh-hardware',
    business: 'Shree Ganesh Hardware & Pipes',
    initials: 'SG',
    location: 'Raipur, Chhattisgarh',
    trade: 'Building Materials',
    role: 'Director',
    outcome: 'Price Lists & Ledgers',
    rating: 5,
    quote:
      'Tiered customer price lists and party-wise ledgers keep our dealer rates and pending dues crystal clear. Credit notes for returns adjust the ledger automatically.',
  },
  {
    id: 'mahalaxmi-pharma',
    business: 'Mahalaxmi Pharma Distributors',
    initials: 'MP',
    location: 'Pune, Maharashtra',
    trade: 'Healthcare Supply',
    role: 'Operations Head',
    outcome: 'Batch Expiry & GSTR-2B',
    rating: 5,
    quote:
      'Batch and expiry tracking catches near-expiry stock early, and GST Shield makes reconciling supplier bills against GSTR-2B straightforward before filing.',
  },
  {
    id: 'annapurna-agro',
    business: 'Annapurna Agro & Grains',
    initials: 'AA',
    location: 'Indore, Madhya Pradesh',
    trade: 'Food & Commodities',
    role: 'Founder',
    outcome: 'BOM & Monthly Payroll',
    rating: 5,
    quote:
      'Having Bills of Materials for our packaging runs alongside daily attendance and monthly payroll means we no longer juggle separate spreadsheets for factory and office.',
  },
];

const StarRow = ({ count = 5, size = 'w-4 h-4' }) => (
  <div
    className="flex items-center gap-0.5 text-amber-400"
    role="img"
    aria-label={`${count} out of 5 stars`}
  >
    {Array.from({ length: count }).map((_, idx) => (
      <StarIcon key={idx} className={size} aria-hidden="true" />
    ))}
  </div>
);

const MotionBlock = ({ children, delay = 0, className = '' }) => {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export default function ReviewsSection() {
  return (
    <section
      id="reviews"
      aria-labelledby="reviews-heading"
      className="relative z-10 scroll-mt-24 py-20 sm:py-24 border-t border-[var(--border-subtle)] px-4 sm:px-6 bg-[var(--bg-primary)]"
    >
      <div className="max-w-5xl mx-auto">
        {/* Section Header + Aggregate Trust Strip */}
        <MotionBlock>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-14">
            <div className="max-w-xl">
              <span className="eyebrow-pill font-mono mb-4">Customer Stories</span>
              <h2
                id="reviews-heading"
                className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight"
              >
                Trusted on real billing counters
              </h2>
              <p className="mt-3 text-[var(--text-muted)] text-sm sm:text-base font-body leading-relaxed">
                From wholesalers in Khurda to distributors across India, businesses run daily billing, godowns, and CA-ready accounts on Cenvora.
              </p>
            </div>

            {/* Aggregate 5.0 Rating Pill */}
            <div className="inline-flex items-center gap-3.5 self-start md:self-auto px-4 py-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="font-display text-lg font-extrabold text-[var(--text-primary)] tabular-nums">
                    5.0
                  </span>
                  <StarRow count={5} size="w-4 h-4" />
                </div>
                <span className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                  Rated by Indian SMEs &amp; Agencies
                </span>
              </div>
            </div>
          </div>
        </MotionBlock>

        {/* Featured Spotlight Row (Kamal Enterprises & Krishna Agency — Khurda, Odisha) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
          {FEATURED_REVIEWS.map((review, idx) => (
            <MotionBlock key={review.id} delay={idx * 0.06} className="bezel-shell group h-full">
              <article className="bezel-core h-full p-6 sm:p-7 flex flex-col justify-between gap-6 transition-colors duration-200 group-hover:border-[var(--accent-primary)]/40">
                <div>
                  {/* Top Meta Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <StarRow count={review.rating} size="w-4 h-4" />
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[11px] font-mono font-medium text-[var(--accent-primary)]">
                      {review.outcome}
                    </span>
                  </div>

                  {/* Quote */}
                  <blockquote className="text-sm sm:text-[15px] text-[var(--text-primary)] leading-relaxed font-body">
                    &ldquo;{review.quote}&rdquo;
                  </blockquote>
                </div>

                {/* Attribution Footer */}
                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      aria-hidden="true"
                      className="w-10 h-10 rounded-xl bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/30 flex items-center justify-center font-display font-bold text-xs text-[var(--accent-primary)] shrink-0"
                    >
                      {review.initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                          {review.business}
                        </h3>
                        <CheckBadgeIcon
                          className="w-4 h-4 text-[var(--accent-primary)] shrink-0"
                          title="Verified Customer"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-xs text-[var(--text-muted)] font-body truncate">
                        {review.role} &middot; {review.trade}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                    <MapPinIcon className="w-3.5 h-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                    {review.location}
                  </span>
                </div>
              </article>
            </MotionBlock>
          ))}
        </div>

        {/* Supporting 3-Column Bento Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {SUPPORTING_REVIEWS.map((review, idx) => (
            <MotionBlock
              key={review.id}
              delay={0.1 + idx * 0.05}
              className={`h-full ${idx === 2 ? 'sm:col-span-2 lg:col-span-1' : ''}`}
            >
              <article className="h-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-5 sm:p-6 flex flex-col justify-between gap-5 transition-colors duration-200 hover:border-[var(--border-default)]">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <StarRow count={review.rating} size="w-3.5 h-3.5" />
                    <span className="text-[11px] font-mono text-[var(--text-muted)] px-2 py-0.5 rounded-md bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
                      {review.outcome}
                    </span>
                  </div>

                  <blockquote className="text-sm text-[var(--text-primary)]/90 leading-relaxed font-body">
                    &ldquo;{review.quote}&rdquo;
                  </blockquote>
                </div>

                <div className="pt-4 border-t border-[var(--border-subtle)] flex items-center gap-3">
                  <div
                    aria-hidden="true"
                    className="w-9 h-9 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] flex items-center justify-center font-display font-bold text-xs text-[var(--text-primary)] shrink-0"
                  >
                    {review.initials}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-semibold text-[var(--text-primary)] truncate">
                      {review.business}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] font-body truncate">
                      {review.location} &middot; {review.trade}
                    </p>
                  </div>
                </div>
              </article>
            </MotionBlock>
          ))}
        </div>
      </div>
    </section>
  );
}
