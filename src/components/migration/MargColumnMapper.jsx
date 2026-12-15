import React from 'react';
import { motion as Motion } from 'framer-motion';
import { ArrowLeftIcon, ArrowRightIcon, TableCellsIcon } from '@heroicons/react/24/outline';
import { migrationMotion } from './migrationMotion';

const SHEET_TYPES = [
  { value: 'products', label: 'Products / Item Master' },
  { value: 'parties', label: 'Parties / Ledger Master' },
  { value: 'batches', label: 'Batches / Stock Master' },
];

const CANONICAL_FIELD_OPTIONS = {
  products: [
    { value: '', label: '— Ignore column —' },
    { value: 'item_code', label: 'Item Code / SKU' },
    { value: 'name', label: 'Product Name' },
    { value: 'packing', label: 'Packing (e.g. 10*10)' },
    { value: 'unit', label: 'Base Unit' },
    { value: 'hsn_sac_code', label: 'HSN / SAC Code' },
    { value: 'manufacturer', label: 'Manufacturer / Brand' },
    { value: 'tax', label: 'GST %' },
    { value: 'mrp', label: 'MRP' },
    { value: 'price', label: 'Purchase Rate / Cost' },
    { value: 'sale_price', label: 'Sale Rate' },
    { value: 'rate_a', label: 'Rate A (Retailer)' },
    { value: 'rate_b', label: 'Rate B (Wholesale)' },
    { value: 'rate_c', label: 'Rate C (Institutional)' },
    { value: 'stock', label: 'Opening Stock Qty' },
  ],
  parties: [
    { value: '', label: '— Ignore column —' },
    { value: 'name', label: 'Party / Ledger Name' },
    { value: 'party_type', label: 'Party Type (Customer / Vendor)' },
    { value: 'gstin', label: 'GSTIN' },
    { value: 'phone', label: 'Phone' },
    { value: 'email', label: 'Email' },
    { value: 'address', label: 'Address' },
    { value: 'state', label: 'State' },
    { value: 'station', label: 'Station / City' },
    { value: 'dl_number_20b', label: 'Drug License 20B' },
    { value: 'dl_number_21b', label: 'Drug License 21B' },
    { value: 'fssai_number', label: 'FSSAI Number' },
    { value: 'opening_balance', label: 'Opening Balance' },
    { value: 'balance_type', label: 'Dr / Cr' },
  ],
  batches: [
    { value: '', label: '— Ignore column —' },
    { value: 'item_code', label: 'Item Code' },
    { value: 'product_name', label: 'Product Name' },
    { value: 'batch_number', label: 'Batch No' },
    { value: 'expiry_date', label: 'Expiry Date (MM/YY)' },
    { value: 'quantity', label: 'Quantity' },
    { value: 'mrp', label: 'MRP' },
    { value: 'cost_price', label: 'Cost / Purchase Rate' },
    { value: 'rate_a', label: 'Rate A' },
    { value: 'rate_b', label: 'Rate B' },
    { value: 'rate_c', label: 'Rate C' },
  ],
};

const MargColumnMapper = ({
  previewData,
  sheetType,
  onSheetTypeChange,
  mapping,
  onMappingChange,
  busy,
  onBack,
  onRunDryRun,
}) => {
  const headers = previewData?.headers || [];
  const sampleRows = previewData?.sample_rows || [];
  const fieldOptions = CANONICAL_FIELD_OPTIONS[sheetType] || CANONICAL_FIELD_OPTIONS.products;

  const mappedCount = Object.values(mapping || {}).filter(Boolean).length;

  const handleHeaderMapChange = (header, targetField) => {
    onMappingChange((prev) => ({
      ...prev,
      [header]: targetField,
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-cenvora-text">2. Confirm column mapping</h2>
          <p className="text-sm text-cenvora-text-secondary">
            <span className="font-medium text-cenvora-text">{previewData?.filename}</span> ·{' '}
            <span className="tabular-nums">{previewData?.total_rows ?? 0}</span> rows detected ·{' '}
            <span className="tabular-nums">{mappedCount}</span> of{' '}
            <span className="tabular-nums">{headers.length}</span> columns mapped
          </p>
        </div>

        <div className="w-full sm:w-64">
          <label htmlFor="marg-sheet-type" className="block text-xs font-medium text-cenvora-text-muted mb-1">
            Detected Sheet Type
          </label>
          <select
            id="marg-sheet-type"
            value={sheetType}
            onChange={(e) => onSheetTypeChange(e.target.value)}
            disabled={busy}
            className="w-full min-h-[44px] rounded-lg border border-cenvora-border bg-obsidian-elevated px-3 text-base sm:text-sm text-cenvora-text focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
          >
            {SHEET_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-hairline bg-cenvora-surface p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-cenvora-text">
          <TableCellsIcon className="w-4 h-4 text-sovereign" aria-hidden="true" />
          <span>Source Column → Cenvora Field</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {headers.map((header) => {
            const currentValue = mapping?.[header] || '';
            const selectId = `map-col-${header.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
            return (
              <div
                key={header}
                className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg bg-obsidian-elevated border border-hairline px-3 py-2.5"
              >
                <label
                  htmlFor={selectId}
                  className="text-xs font-mono font-medium text-cenvora-text sm:w-2/5 truncate"
                  title={header}
                >
                  {header}
                </label>
                <select
                  id={selectId}
                  value={currentValue}
                  disabled={busy}
                  onChange={(e) => handleHeaderMapChange(header, e.target.value)}
                  className="w-full sm:w-3/5 min-h-[44px] sm:min-h-[38px] rounded-md border border-cenvora-border bg-cenvora-canvas px-2.5 text-base sm:text-sm text-cenvora-text focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign"
                >
                  {fieldOptions.map((opt) => (
                    <option key={`${header}-${opt.value}`} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      </div>

      {sampleRows.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-cenvora-text-muted">
            Sample Preview (first {sampleRows.length} rows)
          </h3>
          <div className="rounded-xl border border-hairline bg-obsidian-elevated overflow-x-auto">
            <table className="min-w-full text-left text-xs border-collapse">
              <thead className="bg-cenvora-surface border-b border-hairline">
                <tr>
                  {headers.map((h) => (
                    <th key={h} className="px-3 py-2.5 font-semibold text-cenvora-text whitespace-nowrap">
                      <div>{h}</div>
                      {mapping?.[h] ? (
                        <div className="text-[11px] font-mono text-sovereign mt-0.5">→ {mapping[h]}</div>
                      ) : (
                        <div className="text-[11px] font-normal text-cenvora-text-muted mt-0.5">ignored</div>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {sampleRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-cenvora-surface/50">
                    {headers.map((h) => (
                      <td
                        key={`${idx}-${h}`}
                        className="px-3 py-2 text-cenvora-text-secondary whitespace-nowrap tabular-nums max-w-[200px] truncate"
                        title={row[h] || ''}
                      >
                        {row[h] || <span className="text-cenvora-text-muted">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-hairline">
        <button
          type="button"
          disabled={busy}
          onClick={onBack}
          className="inline-flex items-center justify-center gap-2 rounded-lg px-4 min-h-[44px] text-sm font-medium border border-hairline bg-obsidian-elevated text-cenvora-text hover:bg-cenvora-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign w-full sm:w-auto"
        >
          <ArrowLeftIcon className="w-4 h-4" aria-hidden="true" />
          <span>Change File</span>
        </button>

        <Motion.button
          type="button"
          whileTap={{ scale: migrationMotion.scale.pressed }}
          transition={{ duration: migrationMotion.duration.instant }}
          disabled={busy || mappedCount === 0}
          onClick={onRunDryRun}
          className={[
            'inline-flex items-center justify-center gap-2 rounded-lg px-5 min-h-[44px] text-sm font-semibold w-full sm:w-auto',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-sovereign',
            busy || mappedCount === 0
              ? 'bg-cenvora-surface border border-hairline text-cenvora-text-muted cursor-not-allowed'
              : 'bg-sovereign text-white hover:opacity-95',
          ].join(' ')}
        >
          {busy ? (
            <>
              <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
              <span>Running dry-run...</span>
            </>
          ) : (
            <>
              <span>Run Validation Dry-Run</span>
              <ArrowRightIcon className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </Motion.button>
      </div>
    </div>
  );
};

export default MargColumnMapper;
