import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { LockClosedIcon, ArrowsRightLeftIcon, ArrowRightOnRectangleIcon } from '@heroicons/react/24/outline';
import { getSubscriptionEntitlements } from '../../api/subscription';
import Loader from '../Loader';
import { performFullLogout, switchPortalSurface } from '../../utils/appSurface';

export default function CrmEntitlementGate({ children }) {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['subscription-entitlements'],
    queryFn: getSubscriptionEntitlements,
    staleTime: 60 * 1000,
    retry: 1,
  });

  if (isLoading) {
    return <Loader />;
  }

  const entitlements = data?.data || data || {};
  const hasCrm = Boolean(entitlements.has_crm);

  if (!hasCrm) {
    const handleGoToErp = async () => {
      try {
        await switchPortalSurface('erp', navigate);
      } catch {
        window.location.href = 'https://cenvora.co.in/dashboard';
      }
    };

    return (
      <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 shadow-xl space-y-5 text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[var(--status-warning-bg)] text-[var(--status-warning)] flex items-center justify-center">
            <LockClosedIcon className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-heading font-bold">Cenvora CRM Access Required</h1>
            <p className="text-sm text-[var(--text-muted)]">
              Your current subscription only includes Cenvora ERP. Upgrade to the ERP + CRM Bundle to unlock Cenvora CRM.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleGoToErp}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity cursor-pointer"
            >
              <ArrowsRightLeftIcon className="w-4 h-4" />
              <span>Go to Cenvora ERP</span>
            </button>
            <button
              type="button"
              onClick={() => performFullLogout()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] text-sm font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowRightOnRectangleIcon className="w-4 h-4" />
              <span>Sign Out to cenvora.co.in</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
