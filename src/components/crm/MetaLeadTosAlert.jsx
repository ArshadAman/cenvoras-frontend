import React from 'react';
import { ArrowTopRightOnSquareIcon, ExclamationTriangleIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { toast } from 'react-toastify';
import { isLeadAdsTosError, META_LEAD_ADS_TOS_URL } from '../../utils/metaDeepLinks';

export function showMetaErrorToast(err, fallbackMessage, onErrorDetected) {
  const data = err?.response?.data || {};
  const detail = data.detail || data.error || fallbackMessage;
  if (isLeadAdsTosError(detail)) {
    if (onErrorDetected) onErrorDetected({ detail, type: 'tos' });
    toast.error(
      <div className="space-y-2 text-xs">
        <p className="font-medium leading-snug">{detail}</p>
        <a
          href={META_LEAD_ADS_TOS_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1877F2] text-white font-semibold hover:opacity-90"
        >
          <span>Accept Lead Ads Terms on Facebook</span>
          <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
        </a>
      </div>,
      { autoClose: 12000 }
    );
    return;
  }
  if (data.billing_issue && data.billing_url) {
    if (onErrorDetected) onErrorDetected({ detail, type: 'billing', billing_url: data.billing_url });
    toast.error(
      <div className="space-y-2 text-xs">
        <p className="font-medium leading-snug">{detail}</p>
        <a
          href={data.billing_url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1877F2] text-white font-semibold hover:opacity-90"
        >
          <span>Pay / Fix Billing in Meta</span>
          <ArrowTopRightOnSquareIcon className="w-3.5 h-3.5" />
        </a>
      </div>,
      { autoClose: 12000 }
    );
    return;
  }
  if (onErrorDetected) onErrorDetected({ detail, type: 'error' });
  toast.error(detail);
}

export default function MetaLeadTosAlert({ message, billingUrl, onDismiss }) {
  if (!message) return null;
  const isBilling = Boolean(billingUrl);
  const isTos = isLeadAdsTosError(message);
  return (
    <div className="p-4 rounded-2xl border border-[var(--status-warning)]/40 bg-[var(--status-warning-bg)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-start gap-2.5 text-xs text-[var(--text-primary)]">
        <ExclamationTriangleIcon className="w-5 h-5 text-[var(--status-warning)] shrink-0 mt-0.5" />
        <div>
          <p className="font-bold">
            {isBilling
              ? 'Meta Ad Account Payment / Billing Action Required'
              : isTos
              ? 'Facebook Page Lead Ads Terms Required'
              : 'Meta Ads Action Failed'}
          </p>
          <p className="text-[var(--text-muted)] mt-0.5">{message}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {isBilling && (
          <a
            href={billingUrl}
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#1877F2] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
          >
            <span>Pay / Fix Billing in Meta</span>
            <ArrowTopRightOnSquareIcon className="w-4 h-4" />
          </a>
        )}
        {isTos && (
          <a
            href={META_LEAD_ADS_TOS_URL}
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#1877F2] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90"
          >
            <span>Accept Lead Ads Terms</span>
            <ArrowTopRightOnSquareIcon className="w-4 h-4" />
          </a>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss alert"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
