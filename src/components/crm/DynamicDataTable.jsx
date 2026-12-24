import React, { useMemo, useState } from 'react';

function formatCustomValue(field, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (field.field_type === 'checkbox') return value ? 'Yes' : 'No';
  if (field.field_type === 'currency') {
    const num = Number(value);
    return Number.isFinite(num) ? `₹${num.toLocaleString('en-IN')}` : String(value);
  }
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
}

/**
 * Reusable data table merging core columns with active `show_in_list` CustomFieldDefinition columns.
 */
export default function DynamicDataTable({
  rows = [],
  coreColumns = [],
  customFields = [],
  searchPlaceholder = 'Search records & custom fields...',
  emptyText = 'No records found.',
  onRowClick,
  rowKey = 'id',
}) {
  const [search, setSearch] = useState('');

  const listCustomFields = useMemo(
    () =>
      [...customFields]
        .filter((f) => f && f.is_active !== false && f.show_in_list)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [customFields]
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const coreMatch = coreColumns.some((col) => {
        const v = col.accessor ? col.accessor(row) : row[col.key];
        return v !== null && v !== undefined && String(v).toLowerCase().includes(q);
      });
      if (coreMatch) return true;
      const custom = row.custom_data || {};
      return listCustomFields.some((f) => {
        const v = custom[f.key];
        return v !== null && v !== undefined && String(v).toLowerCase().includes(q);
      });
    });
  }, [rows, search, coreColumns, listCustomFields]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full sm:max-w-xs min-h-[38px] px-3 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)]"
        />
        <span className="text-[11px] font-mono text-[var(--text-muted)]">
          {filteredRows.length} {filteredRows.length === 1 ? 'record' : 'records'}
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/50">
              {coreColumns.map((col) => (
                <th
                  key={col.key}
                  className="px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap"
                >
                  {col.label}
                </th>
              ))}
              {listCustomFields.map((field) => (
                <th
                  key={field.id || field.key}
                  className="px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] whitespace-nowrap"
                >
                  {field.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {filteredRows.length === 0 ? (
              <tr>
                <td
                  colSpan={coreColumns.length + listCustomFields.length}
                  className="px-4 py-8 text-center text-xs text-[var(--text-muted)]"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              filteredRows.map((row) => (
                <tr
                  key={row[rowKey]}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={onRowClick ? 'hover:bg-[var(--bg-primary)]/60 cursor-pointer transition-colors' : ''}
                >
                  {coreColumns.map((col) => (
                    <td
                      key={col.key}
                      className="px-3.5 py-2.5 text-xs text-[var(--text-primary)] whitespace-nowrap"
                    >
                      {col.render ? col.render(row) : col.accessor ? col.accessor(row) : row[col.key] ?? '—'}
                    </td>
                  ))}
                  {listCustomFields.map((field) => (
                    <td
                      key={field.id || field.key}
                      className="px-3.5 py-2.5 text-xs text-[var(--text-primary)] whitespace-nowrap"
                    >
                      {formatCustomValue(field, (row.custom_data || {})[field.key])}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
