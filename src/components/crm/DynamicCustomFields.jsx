import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { crmApi } from '../../api/crm';

export default function DynamicCustomFields({ entityType, values = {}, onChange }) {
  const { data: fields = [] } = useQuery({
    queryKey: ['crm', 'custom-fields', entityType],
    queryFn: () => crmApi.listCustomFields(entityType),
  });

  const activeFields = (fields?.results || fields || []).filter((f) => f.is_active);
  if (!activeFields.length) return null;

  const updateKey = (key, val) => {
    onChange({ ...values, [key]: val });
  };

  return (
    <div className="space-y-3 pt-3 border-t border-[var(--border-subtle)]">
      <div className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        Custom Fields
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {activeFields.map((field) => {
          const val = values[field.key] ?? '';
          const opts = (field.options || []).map((o) =>
            typeof o === 'object' ? o : { value: o, label: o }
          );

          if (field.field_type === 'checkbox') {
            return (
              <label key={field.id} className="flex items-center gap-2 min-h-[44px] text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={(e) => updateKey(field.key, e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span>{field.label}{field.is_required ? ' *' : ''}</span>
              </label>
            );
          }

          if (field.field_type === 'select') {
            return (
              <div key={field.id}>
                <label className="form-label">{field.label}{field.is_required ? ' *' : ''}</label>
                <select
                  required={field.is_required}
                  value={val}
                  onChange={(e) => updateKey(field.key, e.target.value)}
                  className="form-input min-h-[44px] text-xs"
                >
                  <option value="">Select...</option>
                  {opts.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
            );
          }

          const inputType =
            field.field_type === 'number' || field.field_type === 'currency'
              ? 'number'
              : field.field_type === 'date'
              ? 'date'
              : field.field_type === 'url'
              ? 'url'
              : field.field_type === 'phone'
              ? 'tel'
              : 'text';

          return (
            <div key={field.id}>
              <label className="form-label">{field.label}{field.is_required ? ' *' : ''}</label>
              <input
                type={inputType}
                required={field.is_required}
                value={val}
                onChange={(e) => updateKey(field.key, e.target.value)}
                className="form-input min-h-[44px] text-xs"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
