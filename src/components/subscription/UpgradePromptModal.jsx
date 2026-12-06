import React from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { LockClosedIcon, XMarkIcon, SparklesIcon, CheckIcon } from '@heroicons/react/24/outline';
import { createPlanPaymentOrder, confirmPlanPayment, getPlanCatalog } from '../../api/subscription';
import useEscKey from '../../hooks/useEscStack';

const PLAN_OPTIONS = [
  {
    id: 'growth',
    cycle: 'half_yearly',
    name: 'Growth',
    label: '6-Month Cloud Plan',
    monthlyDisplay: '₹2,500',
    defaultTotal: 15000,
    billingNote: 'Billed ₹15,000 every 6 months',
  },
  {
    id: 'pro_annual',
    cycle: 'yearly',
    name: 'Pro Annual',
    label: 'Annual Cloud Plan',
    badge: 'Save 20% · Best Value',
    monthlyDisplay: '₹1,999',
    defaultTotal: 23988,
    billingNote: 'Billed ₹23,988/year (Save ₹6,012)',
  },
  {
    id: 'custom_erp',
    cycle: 'custom',
    name: 'Custom ERP',
    label: 'Modular & Tailored',
    monthlyDisplay: 'Custom Quote',
    defaultTotal: null,
    billingNote: 'Pay only for the modules & features you need',
  },
];

const CYCLE_MULTIPLIERS = {
  monthly: 1,
  half_yearly: 6,
  yearly: 12,
};

const CYCLE_DISCOUNTS = {
  monthly: 0,
  half_yearly: 0,
  yearly: 0.20,
};

const normalizePlanCode = (value) => {
  const normalized = String(value || '').trim().toLowerCase();
  if (normalized === 'business' || normalized === 'enterprise') return 'business';
  return 'pro';
};

const formatAmount = (value) => {
  const amount = Number(value || 0);
  return amount.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  });
};

const cyclePriceForPlan = (plan, cycle) => {
  if (cycle === 'custom') return null;
  const rawPrice = Number(plan?.[`${cycle}_price`] || 0);
  if (rawPrice > 0 || cycle === 'monthly') {
    return rawPrice;
  }

  const monthlyPrice = Number(plan?.monthly_price || 0);
  if (monthlyPrice > 0) {
    if (cycle === 'yearly') return Math.round(monthlyPrice * 12 * (1 - (CYCLE_DISCOUNTS.yearly || 0)));
    return monthlyPrice * (CYCLE_MULTIPLIERS[cycle] || 1);
  }
  return cycle === 'yearly' ? 23988 : 15000;
};

const originalCyclePriceForPlan = (plan, cycle) => {
  if (cycle === 'custom') return null;
  const rawPrice = Number(plan?.[`original_${cycle}_price`] || 0);
  if (rawPrice > 0 || cycle === 'monthly') {
    return rawPrice;
  }

  const originalMonthly = Number(plan?.original_monthly_price || plan?.monthly_price || 2500);
  return originalMonthly * (CYCLE_MULTIPLIERS[cycle] || 1);
};

const loadCashfreeSdk = () => {
  if (window.Cashfree) {
    return Promise.resolve(window.Cashfree);
  }

  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector('script[data-cashfree-sdk="true"]');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.Cashfree));
      existingScript.addEventListener('error', () => reject(new Error('Failed to load Cashfree SDK')));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.dataset.cashfreeSdk = 'true';
    script.onload = () => resolve(window.Cashfree);
    script.onerror = () => reject(new Error('Failed to load Cashfree SDK'));
    document.body.appendChild(script);
  });
};

export default function UpgradePromptModal({
  isOpen,
  onClose,
  title = 'Upgrade required',
  featureName = 'this feature',
  currentPlanName = 'Free',
  targetPlanName = 'Pro',
  targetPlanCode = '',
  description = '',
  ctaLabel = '',
  subtitle = '',
}) {
  useEscKey(onClose, isOpen, 20);
  const [isPaying, setIsPaying] = React.useState(false);
  const [selectedOptionId, setSelectedOptionId] = React.useState('pro_annual');
  const resolvedTargetPlanCode = React.useMemo(
    () => normalizePlanCode(targetPlanCode || targetPlanName),
    [targetPlanCode, targetPlanName]
  );

  const selectedOption = PLAN_OPTIONS.find((opt) => opt.id === selectedOptionId) || PLAN_OPTIONS[1];
  const billingCycle = selectedOption.cycle;

  const { data: planCatalogData } = useQuery({
    queryKey: ['subscription-plans'],
    queryFn: getPlanCatalog,
    staleTime: 60_000,
    enabled: isOpen,
  });

  const targetPlan = (planCatalogData?.data || []).find(
    (plan) => String(plan.code || '').toLowerCase() === resolvedTargetPlanCode
  );
  const cyclePrice = cyclePriceForPlan(targetPlan, billingCycle);
  const originalCyclePrice = originalCyclePriceForPlan(targetPlan, billingCycle);
  const hasOriginalPrice = Number(originalCyclePrice || 0) > Number(cyclePrice || 0);

  React.useEffect(() => {
    if (isOpen) {
      setSelectedOptionId('pro_annual');
    }
  }, [isOpen, resolvedTargetPlanCode]);

  const handlePayAndUpgrade = async () => {
    if (billingCycle === 'custom') return;
    try {
      setIsPaying(true);

      const orderRes = await createPlanPaymentOrder(resolvedTargetPlanCode, { billingCycle });
      const order = orderRes?.data || {};

      if (!order.order_id) {
        throw new Error('Missing order details from server.');
      }

      if (order.skip_checkout) {
        const confirmRes = await confirmPlanPayment(order.order_id);
        if (!confirmRes?.success) {
          throw new Error('Payment not confirmed yet. Please wait a moment and retry.');
        }

        toast.success(`Plan upgraded to ${selectedOption.name}.`);
        onClose();
        window.location.reload();
        return;
      }

      if (!order.payment_session_id) {
        throw new Error('Missing payment session details from server.');
      }

      const CashfreeConstructor = await loadCashfreeSdk();
      if (!CashfreeConstructor) {
        throw new Error('Cashfree checkout unavailable.');
      }

      const mode = String(order.cashfree_env || import.meta.env.VITE_CASHFREE_ENV || 'sandbox').toLowerCase() === 'production'
        ? 'production'
        : 'sandbox';
      const cashfree = CashfreeConstructor({ mode });

      await cashfree.checkout({
        paymentSessionId: order.payment_session_id,
        redirectTarget: '_modal',
      });

      const confirmRes = await confirmPlanPayment(order.order_id);
      if (confirmRes?.success) {
        toast.success(`Plan upgraded to ${selectedOption.name}!`);
        onClose();
        window.location.reload();
        return;
      }

      const status = confirmRes?.data?.order_status || confirmRes?.order_status || '';
      if (status === 'USER_DROPPED' || status === 'CANCELLED' || !status || status === 'ACTIVE') {
        toast.info('Checkout paused. You can resume upgrading whenever you are ready.');
        return;
      }

      throw new Error(confirmRes?.message || 'Payment not completed yet. Please retry or contact support.');
    } catch (error) {
      const message = error?.response?.data?.error || error?.message || 'Upgrade payment failed.';
      toast.error(message);
    } finally {
      setIsPaying(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] p-5">
          <div className="flex items-start gap-3">
            <div className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-[var(--status-warning)]">
              <LockClosedIcon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[var(--text-primary)] font-display">{title}</h3>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {subtitle || `${featureName} is not included in your current ${currentPlanName} plan.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <p className="text-sm leading-6 text-[var(--text-secondary)]">
            {description || `Choose a Cenvora Cloud plan to unlock ${featureName} and full GST & inventory access, or customize modules for your exact trade.`}
          </p>

          <div>
            <label className="mb-2 block text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)]">Select a plan</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PLAN_OPTIONS.map((option) => {
                const isSelected = option.id === selectedOptionId;
                const optionPrice = option.cycle === 'custom'
                  ? null
                  : cyclePriceForPlan(targetPlan, option.cycle);
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={isPaying}
                    onClick={() => setSelectedOptionId(option.id)}
                    className={`relative rounded-xl border p-3.5 text-left transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 hover:border-[var(--accent-primary)]/50'
                    } disabled:opacity-60`}
                  >
                    {option.badge && (
                      <span className="mb-2 inline-flex w-fit items-center gap-1 rounded-full bg-[var(--accent-primary)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--text-on-accent)]">
                        <SparklesIcon className="h-3 w-3" />
                        {option.badge}
                      </span>
                    )}
                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">{option.label}</div>
                      <div className="mt-0.5 text-base font-bold text-[var(--text-primary)] font-display">{option.name}</div>
                      <div className="mt-2 flex items-baseline gap-1">
                        <span className="text-lg font-extrabold text-[var(--text-primary)] font-mono">{option.monthlyDisplay}</span>
                        {option.cycle !== 'custom' && <span className="text-xs text-[var(--text-muted)]">/mo</span>}
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                        {optionPrice ? `Billed ₹${formatAmount(optionPrice)}` : option.billingNote}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {billingCycle !== 'custom' ? (
            <>
              {!!cyclePrice && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/70 px-4 py-3 text-sm">
                  <div>
                    <span className="text-[var(--text-muted)]">Total payable ({selectedOption.name}): </span>
                    <span className="font-bold text-[var(--text-primary)] font-mono">₹{formatAmount(cyclePrice)}</span>
                    {hasOriginalPrice && (
                      <span className="ml-2 text-xs text-[var(--text-muted)] line-through">₹{formatAmount(originalCyclePrice)}</span>
                    )}
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">No extra GST · Instant activation</span>
                </div>
              )}

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-4">
                <div className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-2">What happens next</div>
                <div className="text-sm text-[var(--text-secondary)] space-y-1.5">
                  <div className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> Your current invoices, customers, and stock stay intact.</div>
                  <div className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> All core ERP modules &amp; 1-Click Tally XML Export unlock immediately.</div>
                  <div className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> Secure one-time payment via Cashfree ({selectedOption.billingNote}).</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isPaying}
                  onClick={handlePayAndUpgrade}
                  className="btn-primary text-sm font-semibold"
                >
                  {isPaying
                    ? 'Processing...'
                    : (ctaLabel || `Pay ₹${formatAmount(cyclePrice || selectedOption.defaultTotal)} & Activate`)}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-secondary text-sm font-medium"
                >
                  Close
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-4">
                <div className="text-xs uppercase tracking-wider font-semibold text-[var(--text-muted)] mb-2">Custom ERP — Tailored to Your Trade</div>
                <p className="text-sm text-[var(--text-secondary)] mb-2">
                  Don&apos;t need all modules, or need extra features built specifically for your workflow?
                </p>
                <div className="text-sm text-[var(--text-secondary)] space-y-1.5">
                  <div className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> Remove modules you don&apos;t use for leaner pricing</div>
                  <div className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> Custom workflows, reports, domain &amp; white-label PDFs</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="https://wa.me/918456966867?text=Hi%20Cenvora%20Team%2C%20I%20am%20interested%20in%20a%20Custom%20ERP%20plan%20and%20would%20like%20to%20discuss%20modules%20and%20pricing%20for%20my%20business."
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary text-sm font-semibold inline-flex items-center justify-center"
                >
                  Contact Sales on WhatsApp
                </a>
                <Link
                  to="/contact"
                  onClick={onClose}
                  className="btn-secondary text-sm font-medium inline-flex items-center justify-center"
                >
                  Contact Form
                </Link>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-2 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
