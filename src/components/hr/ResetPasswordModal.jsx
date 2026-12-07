import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  CheckIcon,
  ClipboardDocumentIcon,
  KeyIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { hrApi } from '../../api/hr';

export default function ResetPasswordModal({ isOpen, onClose, employee }) {
  const [customPassword, setCustomPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCustomPassword('');
      setResult(null);
      setCopied(false);
    }
  }, [isOpen, employee?.id]);

  if (!isOpen || !employee) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = customPassword.trim();
    if (trimmed && trimmed.length < 8) {
      toast.error('Custom password must be at least 8 characters');
      return;
    }
    setSubmitting(true);
    try {
      const res = await hrApi.resetEmployeePortalPassword(
        employee.id,
        trimmed ? { password: trimmed } : {}
      );
      setResult(res.data);
      toast.success(res.data?.message || 'Portal password reset');
    } catch (err) {
      toast.error(
        err?.response?.data?.error ||
          err?.response?.data?.detail ||
          'Failed to reset portal password'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.temporary_password) return;
    try {
      await navigator.clipboard.writeText(result.temporary_password);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Reset portal password for ${employee.full_name}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-default)] p-6 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[var(--action-primary-bg)] text-[var(--accent-primary)] flex items-center justify-center">
              <KeyIcon className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)]">
                Reset Portal Password
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {employee.full_name} {employee.employee_code ? `(${employee.employee_code})` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {result ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[var(--status-success-bg)] border border-[var(--status-success-border)] space-y-2">
              <p className="text-xs font-semibold text-[var(--status-success-text)]">
                Password updated{result.email ? ` & emailed to ${result.email}` : ''}.
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Temporary password (shown once):
              </p>
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-default)]">
                <code className="text-sm font-mono font-bold text-[var(--text-primary)] select-all">
                  {result.temporary_password}
                </code>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface-hover)] text-[var(--text-primary)] border border-[var(--border-subtle)] cursor-pointer"
                >
                  {copied ? (
                    <>
                      <CheckIcon className="w-3.5 h-3.5 text-[var(--status-success)]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <ClipboardDocumentIcon className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] rounded-xl bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] text-sm font-semibold cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Leave blank to auto-generate a secure temporary password, or enter a custom password below. New credentials will be emailed to{' '}
              <span className="font-medium text-[var(--text-primary)]">
                {employee.personal_email || 'their portal email'}
              </span>.
            </p>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Custom Password (optional, min 8 chars)
              </label>
              <input
                type="text"
                value={customPassword}
                onChange={(e) => setCustomPassword(e.target.value)}
                placeholder="Auto-generate secure password"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-default)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--border-default)] text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
