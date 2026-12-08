import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  ArrowDownTrayIcon,
  ArrowUturnLeftIcon,
  CloudArrowUpIcon,
  DocumentCheckIcon,
  ExclamationTriangleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { leadOpsApi } from '../../api/leadOps';
import { PillCtaButton } from './LeadOpsShared';

const TARGET_FIELDS = [
  { key: 'name', label: 'Lead Name *' },
  { key: 'phone', label: 'Phone Number *' },
  { key: 'email', label: 'Email' },
  { key: 'company', label: 'Company' },
  { key: 'source', label: 'Source' },
  { key: 'notes', label: 'Notes' },
];

export default function UploadLeadsModal({ isOpen, onClose, campaignId, onSuccess }) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('import');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [columnMap, setColumnMap] = useState({});
  const [duplicatePolicy, setDuplicatePolicy] = useState('skip');
  const [commitResult, setCommitResult] = useState(null);

  const batchesQuery = useQuery({
    queryKey: ['lead-ops', 'import-batches', campaignId],
    queryFn: () => leadOpsApi.getImportBatches(campaignId).then((r) => r.data),
    enabled: Boolean(isOpen && campaignId),
  });

  const previewMutation = useMutation({
    mutationFn: ({ file, policy = duplicatePolicy, mapping = null }) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('duplicate_policy', policy);
      if (mapping && Object.keys(mapping).length > 0) {
        formData.append('mapping', JSON.stringify(mapping));
      }
      return leadOpsApi.previewLeadImport(campaignId, formData).then((r) => r.data);
    },
    onSuccess: (data) => {
      setPreviewData(data);
      setColumnMap(data?.mapping || data?.suggested_mapping || {});
      setCommitResult(null);
    },
    onError: (err) => {
      toast.error(err?.response?.data?.error || err?.response?.data?.detail || 'Could not parse file. Check format (.csv/.xlsx/.xls).');
    },
  });

  const commitMutation = useMutation({
    mutationFn: () => {
      const formData = new FormData();
      if (selectedFile) formData.append('file', selectedFile);
      formData.append('mapping', JSON.stringify(columnMap));
      formData.append('duplicate_policy', duplicatePolicy);
      return leadOpsApi.commitLeadImport(campaignId, formData).then((r) => r.data);
    },
    onSuccess: (res) => {
      setCommitResult(res);
      const imported = res?.imported_count ?? res?.created_count ?? 0;
      const updated = res?.updated_count ?? 0;
      const skipped = res?.skipped_duplicates ?? 0;
      toast.success(`${imported} created, ${updated} updated (${skipped} duplicates skipped)`);
      queryClient.invalidateQueries({ queryKey: ['lead-ops', 'import-batches', campaignId] });
      if (onSuccess) onSuccess();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.error || err?.response?.data?.detail || 'Failed to import leads');
    },
  });

  const rollbackMutation = useMutation({
    mutationFn: (batchId) => leadOpsApi.rollbackImportBatch(campaignId, batchId).then((r) => r.data),
    onSuccess: (res) => {
      toast.success(`Rolled back batch: ${res.deleted_count} uncalled leads removed.`);
      queryClient.invalidateQueries({ queryKey: ['lead-ops', 'import-batches', campaignId] });
      if (onSuccess) onSuccess();
    },
    onError: (err) => {
      toast.error(err?.response?.data?.error || 'Rollback failed');
    },
  });

  const onDrop = useCallback(
    (accepted) => {
      const file = accepted?.[0];
      if (!file) return;
      setSelectedFile(file);
      previewMutation.mutate({ file, policy: duplicatePolicy });
    },
    [previewMutation, duplicatePolicy]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: false,
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
    },
  });

  const handleDownloadTemplate = async () => {
    try {
      const res = await leadOpsApi.downloadImportTemplate(campaignId);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'lead_import_template.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error('Could not download sample template');
    }
  };

  const handleDownloadErrors = () => {
    const errors = commitResult?.errors || [];
    if (errors.length === 0) return;
    const csv = ['Row,Error']
      .concat(errors.map((e) => `${e.row || ''},"${String(e.error || e.message || '').replace(/"/g, '""')}"`))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lead_import_errors.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleClose = () => {
    if (previewData && !commitResult && !window.confirm('Discard staged lead import?')) {
      return;
    }
    setSelectedFile(null);
    setPreviewData(null);
    setColumnMap({});
    setCommitResult(null);
    onClose();
  };

  if (!isOpen) return null;

  const headers = previewData?.columns || previewData?.headers || [];
  const sampleRows = previewData?.preview_rows || previewData?.sample_rows || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-leads-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-elevated)] p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 id="upload-leads-title" className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)]">
              Upload Leads (CSV / Excel)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Auto-maps Name, Phone, Email, Company, Source, and saves extra columns in metadata.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close upload modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-[var(--border-subtle)] pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('import')}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === 'import'
                ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
            }`}
          >
            Upload &amp; Preview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer ${
              activeTab === 'history'
                ? 'bg-[var(--text-primary)] text-[var(--bg-primary)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
            }`}
          >
            Import Batches &amp; Rollback ({(batchesQuery.data || []).length})
          </button>
        </div>

        {activeTab === 'history' ? (
          <div className="space-y-3">
            {(batchesQuery.data || []).length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6 text-center">No import batches recorded for this campaign yet.</p>
            ) : (
              (batchesQuery.data || []).map((b) => (
                <div
                  key={b.id}
                  className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <span>{b.file_name || 'CSV Upload'}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
                        {b.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {b.created_count} created · {b.updated_count} updated · {b.skipped_duplicates} dupes · {b.error_count} errors · Policy: {b.duplicate_policy}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {b.error_count > 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          const resp = await leadOpsApi.downloadImportBatchErrorsCsv(campaignId, b.id);
                          const url = window.URL.createObjectURL(new Blob([resp.data]));
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `import_errors_${b.id}.csv`;
                          document.body.appendChild(a);
                          a.click();
                          a.remove();
                          window.URL.revokeObjectURL(url);
                        }}
                        className="min-h-[36px] px-3 rounded-lg border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
                      >
                        Errors CSV
                      </button>
                    )}
                    {b.status !== 'rolled_back' && (
                      <button
                        type="button"
                        disabled={rollbackMutation.isPending}
                        onClick={() => {
                          if (window.confirm('Roll back uncalled leads from this import batch?')) {
                            rollbackMutation.mutate(b.id);
                          }
                        }}
                        className="min-h-[36px] px-3 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowUturnLeftIcon className="w-3.5 h-3.5" />
                        <span>Rollback</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <>
        {/* Sample Template Link */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3.5">
          <span className="text-xs text-[var(--text-secondary)]">
            Need a clean starting sheet? Download our formatted Excel template.
          </span>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
          >
            <ArrowDownTrayIcon className="w-4 h-4" />
            <span>Download Sample Template</span>
          </button>
        </div>

        {/* Dropzone */}
        <div
          {...getRootProps()}
          className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
            isDragActive
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
              : 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]/60'
          }`}
        >
          <input {...getInputProps()} />
          <CloudArrowUpIcon className="w-10 h-10 mx-auto text-[var(--accent-primary)] mb-2" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            {selectedFile ? selectedFile.name : 'Drag & drop .csv, .xlsx, or .xls here'}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {previewMutation.isPending ? 'Analyzing columns...' : 'or click to browse from your device'}
          </p>
        </div>

        {/* Column Mapping Preview */}
        {previewData && !commitResult && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold font-['Outfit'] text-[var(--text-primary)]">
                Column Mapping ({previewData.total_rows ?? sampleRows.length} rows detected)
              </h3>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Duplicate Policy:</label>
                <select
                  value={duplicatePolicy}
                  onChange={(e) => {
                    const nextPolicy = e.target.value;
                    setDuplicatePolicy(nextPolicy);
                    if (selectedFile) {
                      previewMutation.mutate({ file: selectedFile, policy: nextPolicy, mapping: columnMap });
                    }
                  }}
                  className="min-h-[36px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-2.5 text-xs text-[var(--text-primary)]"
                >
                  <option value="skip">Skip Duplicates</option>
                  <option value="update">Update Existing Leads</option>
                  <option value="allow">Allow Duplicates</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
                <div className="text-base font-mono font-bold text-emerald-400">{previewData.valid_new_count ?? 0}</div>
                <div className="text-[10px] text-[var(--text-muted)]">Valid New</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
                <div className="text-base font-mono font-bold text-sky-400">{previewData.update_count ?? 0}</div>
                <div className="text-[10px] text-[var(--text-muted)]">Will Update</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
                <div className="text-base font-mono font-bold text-amber-400">{previewData.duplicate_count ?? 0}</div>
                <div className="text-[10px] text-[var(--text-muted)]">Duplicates</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-center">
                <div className="text-base font-mono font-bold text-rose-400">{previewData.error_count ?? 0}</div>
                <div className="text-[10px] text-[var(--text-muted)]">Row Errors</div>
              </div>
            </div>

            {(previewData.assignment_preview || []).length > 0 && (
              <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <div className="text-[11px] font-bold text-[var(--text-secondary)] mb-1.5">
                  Projected Round-Robin Assignment
                </div>
                <div className="flex flex-wrap gap-2">
                  {previewData.assignment_preview.map((a) => (
                    <span key={a.employee_id} className="px-2.5 py-1 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px]">
                      {a.full_name}: <strong className="font-mono">{a.projected_leads}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {TARGET_FIELDS.map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {field.label}
                  </label>
                  <select
                    value={columnMap[field.key] || ''}
                    onChange={(e) =>
                      setColumnMap((prev) => ({ ...prev, [field.key]: e.target.value }))
                    }
                    className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3 text-xs text-[var(--text-primary)]"
                  >
                    <option value="">-- Skip / Unmapped --</option>
                    {headers.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            {sampleRows.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                <table className="min-w-full text-xs text-left">
                  <thead className="bg-[var(--bg-surface)] text-[var(--text-muted)]">
                    <tr>
                      {headers.slice(0, 5).map((h) => (
                        <th key={h} scope="col" className="px-3 py-2 font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-secondary)]">
                    {sampleRows.slice(0, 3).map((row, idx) => (
                      <tr key={idx}>
                        {headers.slice(0, 5).map((h) => (
                          <td key={h} className="px-3 py-2 truncate max-w-[160px]">
                            {String(row[h] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--border-default)] text-sm font-medium text-[var(--text-secondary)] cursor-pointer"
              >
                Cancel
              </button>
              <PillCtaButton
                onClick={() => commitMutation.mutate()}
                disabled={commitMutation.isPending || !columnMap.name || !columnMap.phone}
              >
                {commitMutation.isPending ? 'Importing...' : 'Commit Import'}
              </PillCtaButton>
            </div>
          </div>
        )}

        {/* Commit Summary & Row Errors */}
        {commitResult && (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex items-center gap-2 text-[var(--status-success-text)]">
              <DocumentCheckIcon className="w-5 h-5" />
              <h3 className="text-sm font-bold">
                Import Complete: {commitResult.imported_count ?? 0} added,{' '}
                {commitResult.skipped_duplicates ?? 0} duplicates skipped
              </h3>
            </div>

            {Array.isArray(commitResult.errors) && commitResult.errors.length > 0 && (
              <div className="rounded-xl bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--status-warning-text)]">
                    <ExclamationTriangleIcon className="w-4 h-4" />
                    {commitResult.errors.length} rows had validation errors
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadErrors}
                    className="text-xs font-semibold underline text-[var(--status-warning-text)] cursor-pointer"
                  >
                    Download Error CSV
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <PillCtaButton onClick={handleClose}>Done</PillCtaButton>
            </div>
          </div>
        )}
          </>
        )}
      </div>
    </div>
  );
}
