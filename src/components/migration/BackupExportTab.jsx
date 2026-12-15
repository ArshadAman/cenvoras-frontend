import React, { useState } from 'react';
import { motion as Motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ArrowDownTrayIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ArrowTopRightOnSquareIcon,
} from '@heroicons/react/24/outline';
import { downloadCompleteBackupZip } from '../../api/migration';
import { extractApiError, migrationMotion } from './migrationMotion';

const BackupExportTab = () => {
  const [downloading, setDownloading] = useState(false);
  const [lastBackupName, setLastBackupName] = useState(null);
  const [error, setError] = useState(null);

  const handleDownloadBackup = async () => {
    setError(null);
    setDownloading(true);
    try {
      const { filename } = await downloadCompleteBackupZip();
      setLastBackupName(filename);
    } catch (err) {
      setError(extractApiError(err, 'Failed to generate complete business backup ZIP.'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-hairline bg-obsidian-elevated p-5 sm:p-6 space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-signal-bg border border-signal-border flex items-center justify-center text-sovereign shrink-0">
            <ShieldCheckIcon className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-cenvora-text">Complete Business Backup (ZIP)</h2>
            <p className="text-sm text-cenvora-text-secondary max-w-prose">
              Download your full tenant snapshot for offline archival and data sovereignty. This endpoint remains accessible even in read-only license states.
            </p>
          </div>
        </div>

        {lastBackupName && (
          <div
            className="flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm"
            style={{
              backgroundColor: 'var(--status-success-bg)',
              borderColor: 'var(--status-success-border)',
              color: 'var(--status-success-text)',
            }}
          >
            <CheckCircleIcon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="truncate">Downloaded: <strong>{lastBackupName}</strong></span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-sm"
            style={{
              backgroundColor: 'var(--status-danger-bg)',
              borderColor: 'var(--status-danger-border)',
              color: 'var(--status-danger-text)',
            }}
          >
            <ExclamationCircleIcon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
          <Motion.button
            type="button"
            whileTap={{ scale: migrationMotion.scale.pressed }}
            transition={{ duration: migrationMotion.duration.instant }}
            disabled={downloading}
            onClick={handleDownloadBackup}
            className={[
              'inline-flex items-center justify-center gap-2 rounded-lg px-5 min-h-[44px] text-sm font-semibold w-full sm:w-auto',
              'focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign',
              downloading ? 'bg-cenvora-surface border border-hairline text-cenvora-text-muted cursor-not-allowed' : 'bg-sovereign text-white hover:opacity-95',
            ].join(' ')}
          >
            {downloading ? (
              <>
                <span className="w-4 h-4 rounded-full border-2 border-cenvora-border border-t-sovereign animate-spin" aria-hidden="true" />
                <span>Packaging ZIP...</span>
              </>
            ) : (
              <>
                <ArrowDownTrayIcon className="w-4 h-4" aria-hidden="true" />
                <span>Download Complete Backup (.zip)</span>
              </>
            )}
          </Motion.button>
        </div>
      </div>

      <div className="rounded-xl border border-hairline bg-cenvora-surface p-5 space-y-3">
        <h3 className="text-sm font-semibold text-cenvora-text">Related CA & Tally Exports</h3>
        <p className="text-sm text-cenvora-text-secondary max-w-prose">
          Need monthly TallyPrime XML vouchers or a passwordless link for your CA? Use the GST & Compliance tools.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/reports/gst-shield"
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-obsidian-elevated px-4 min-h-[44px] text-sm font-medium text-cenvora-text hover:bg-cenvora-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
          >
            <span>Open GST Shield</span>
            <ArrowTopRightOnSquareIcon className="w-4 h-4 text-cenvora-text-muted" aria-hidden="true" />
          </Link>
          <Link
            to="/settings/compliance"
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-obsidian-elevated px-4 min-h-[44px] text-sm font-medium text-cenvora-text hover:bg-cenvora-canvas focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
          >
            <span>Compliance Settings</span>
            <ArrowTopRightOnSquareIcon className="w-4 h-4 text-cenvora-text-muted" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default BackupExportTab;
