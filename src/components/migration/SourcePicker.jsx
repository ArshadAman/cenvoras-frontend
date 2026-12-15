import React, { useMemo } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion as Motion } from 'framer-motion';
import {
  DocumentArrowUpIcon,
  CheckCircleIcon,
  XMarkIcon,
  ExclamationCircleIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline';
import { migrationMotion } from './migrationMotion';
import { MIGRATION_SOURCES } from './migrationSources';

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const SourcePicker = ({
  selectedSource,
  onSelectSource,
  file,
  onFileChange,
  error,
  onClearError,
  busy,
  onContinue,
}) => {
  const activeMeta = useMemo(
    () => MIGRATION_SOURCES.find((s) => s.id === selectedSource) || MIGRATION_SOURCES[0],
    [selectedSource]
  );

  const onDrop = (acceptedFiles, fileRejections) => {
    if (fileRejections && fileRejections.length > 0) {
      const rejectedName = fileRejections[0]?.file?.name || 'Selected file';
      onFileChange(null, `${rejectedName} does not match expected format (${activeMeta.acceptLabel}).`);
      return;
    }
    if (acceptedFiles && acceptedFiles[0]) {
      onClearError?.();
      onFileChange(acceptedFiles[0], null);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    disabled: busy,
    accept: activeMeta.accept,
  });

  const primaryActionLabel =
    selectedSource === 'marg_excel' ? 'Preview & Map Columns' : 'Run Validation Dry-Run';

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="text-base font-semibold text-cenvora-text">1. Choose your source software</h2>
        <p className="text-sm text-cenvora-text-secondary max-w-prose">
          Dry-run checks every row in memory. Nothing is written to your database until you review and confirm commit.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4" role="radiogroup" aria-label="Migration source format">
        {MIGRATION_SOURCES.map((source) => {
          const Icon = source.icon;
          const isSelected = source.id === selectedSource;
          return (
            <Motion.button
              key={source.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              whileTap={{ scale: migrationMotion.scale.pressed }}
              transition={{ duration: migrationMotion.duration.instant }}
              disabled={busy}
              onClick={() => onSelectSource(source.id)}
              className={[
                'text-left rounded-xl p-4 sm:p-5 border transition-colors min-h-[44px] flex flex-col gap-3',
                'focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign',
                isSelected
                  ? 'bg-obsidian-elevated border-sovereign ring-1 ring-sovereign'
                  : 'bg-cenvora-surface border-hairline hover:bg-obsidian-elevated/70',
                busy ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer',
              ].join(' ')}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={[
                    'w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border',
                    isSelected
                      ? 'bg-signal-bg border-signal-border text-sovereign'
                      : 'bg-obsidian-elevated border-hairline text-cenvora-text-secondary',
                  ].join(' ')}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-obsidian-elevated border border-hairline text-cenvora-text-secondary">
                  {source.badge}
                </span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-semibold text-cenvora-text">{source.title}</span>
                  {isSelected && (
                    <CheckCircleIcon className="w-4 h-4 text-sovereign shrink-0" aria-hidden="true" />
                  )}
                </div>
                <p className="text-xs leading-relaxed text-cenvora-text-secondary">
                  {source.description}
                </p>
              </div>

              <div className="mt-auto pt-1 text-xs font-medium text-cenvora-text-muted">
                Accepts: <span className="text-cenvora-text font-mono">{source.acceptLabel}</span>
              </div>
            </Motion.button>
          );
        })}
      </div>

      <div className="space-y-2">
        <div
          {...getRootProps()}
          className={[
            'relative rounded-xl border-2 border-dashed p-6 sm:p-10 transition-colors cursor-pointer',
            'flex flex-col items-center justify-center text-center gap-3',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign',
            isDragActive
              ? 'border-sovereign bg-signal-bg scale-[1.005]'
              : 'border-cenvora-border bg-obsidian-elevated hover:border-sovereign/70',
            busy ? 'opacity-60 cursor-not-allowed' : '',
          ].join(' ')}
        >
          <input {...getInputProps()} aria-label={`Upload ${activeMeta.title} file`} />
          <div className="w-12 h-12 rounded-xl bg-cenvora-surface border border-hairline flex items-center justify-center text-sovereign">
            <DocumentArrowUpIcon className="w-6 h-6" aria-hidden="true" />
          </div>

          {!file ? (
            <>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-cenvora-text">
                  {isDragActive
                    ? `Drop your ${activeMeta.acceptLabel} file here`
                    : `Drag & drop your ${activeMeta.title} file, or click to browse`}
                </p>
                <p className="text-xs text-cenvora-text-muted max-w-prose">
                  {activeMeta.hint}
                </p>
              </div>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-cenvora-surface border border-hairline text-cenvora-text-secondary">
                Accepted: {activeMeta.acceptLabel}
              </span>
            </>
          ) : (
            <div className="w-full max-w-md flex items-center justify-between gap-3 rounded-lg bg-cenvora-surface border border-hairline px-4 py-3 text-left">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-cenvora-text truncate">{file.name}</p>
                <p className="text-xs text-cenvora-text-muted tabular-nums">
                  {formatFileSize(file.size)} · Ready to validate
                </p>
              </div>
              <button
                type="button"
                aria-label="Remove selected file"
                disabled={busy}
                onClick={(e) => {
                  e.stopPropagation();
                  onClearError?.();
                  onFileChange(null, null);
                }}
                className="min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center text-cenvora-text-secondary hover:text-cenvora-text hover:bg-obsidian-elevated focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
              >
                <XMarkIcon className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg px-3.5 py-2.5 text-sm border"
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
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-hairline">
        <p className="text-xs text-cenvora-text-muted">
          Stage 3 commits run inside a single database transaction with 100% rollback on failure.
        </p>
        <Motion.button
          type="button"
          whileTap={{ scale: migrationMotion.scale.pressed }}
          transition={{ duration: migrationMotion.duration.instant }}
          disabled={!file || busy}
          onClick={onContinue}
          className={[
            'inline-flex items-center justify-center gap-2 rounded-lg px-5 min-h-[44px] text-sm font-semibold transition-colors w-full sm:w-auto',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign focus-visible:ring-offset-2',
            !file || busy
              ? 'bg-cenvora-surface border border-hairline text-cenvora-text-muted cursor-not-allowed'
              : 'bg-sovereign text-white hover:opacity-95',
          ].join(' ')}
        >
          {busy ? (
            <>
              <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
              <span>{selectedSource === 'marg_excel' ? 'Reading file...' : 'Running dry-run...'}</span>
            </>
          ) : (
            <>
              <span>{primaryActionLabel}</span>
              <ArrowRightIcon className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </Motion.button>
      </div>
    </div>
  );
};

export default SourcePicker;
