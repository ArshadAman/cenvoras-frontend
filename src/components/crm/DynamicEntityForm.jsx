import React, { useMemo } from 'react';

const inputBaseClass =
  'w-full min-h-[40px] px-3 py-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] transition-colors';

function normalizeOptions(options = []) {
  return options.map((opt) =>
    typeof opt === 'object' && opt !== null
      ? { value: String(opt.value ?? opt.label ?? ''), label: String(opt.label ?? opt.value ?? '') }
      : { value: String(opt), label: String(opt) }
  );
}

function renderCustomInput(field, value, onChange, disabled) {
  const type = field.field_type || 'text';
  const id = `cf-${field.entity_type}-${field.key}`;

  if (type === 'checkbox') {
    return (
      <label
        htmlFor={id}
        className="inline-flex items-center gap-2 min-h-[40px] text-sm text-[var(--text-primary)] cursor-pointer select-none"
      >
        <input
          id={id}
          type="checkbox"
          checked={Boolean(value)}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 rounded border-[var(--border-subtle)] accent-[var(--accent-primary)]"
        />
        <span>{field.label}</span>
      </label>
    );
  }

  if (type === 'select' || type === 'dropdown') {
    const opts = normalizeOptions(field.options);
    return (
      <select
        id={id}
        value={value ?? ''}
        disabled={disabled}
        required={Boolean(field.is_required)}
        onChange={(e) => onChange(e.target.value)}
        className={inputBaseClass}
      >
        <option value="">Select {field.label}</option>
        {opts.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    );
  }

  if (type === 'multiselect') {
    const opts = normalizeOptions(field.options);
    const selected = Array.isArray(value) ? value.map(String) : [];
    const toggle = (val) => {
      if (selected.includes(val)) {
        onChange(selected.filter((item) => item !== val));
      } else {
        onChange([...selected, val]);
      }
    };
    return (
      <div className="flex flex-wrap gap-1.5 pt-1">
        {opts.map((opt) => {
          const active = selected.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              disabled={disabled}
              onClick={() => toggle(opt.value)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-primary)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    );
  }

  const htmlType =
    type === 'number' || type === 'currency'
      ? 'number'
      : type === 'date'
      ? 'date'
      : type === 'datetime'
      ? 'datetime-local'
      : type === 'phone'
      ? 'tel'
      : type === 'url'
      ? 'url'
      : 'text';

  return (
    <input
      id={id}
      type={htmlType}
      step={type === 'currency' ? '0.01' : type === 'number' ? 'any' : undefined}
      value={value ?? ''}
      disabled={disabled}
      required={Boolean(field.is_required)}
      placeholder={field.placeholder || field.label}
      onChange={(e) => onChange(e.target.value)}
      className={inputBaseClass}
    />
  );
}

/**
 * Reusable form merging core entity fields with active CustomFieldDefinition rows.
 * Values are stored in `values` for core fields and `values.custom_data` for JSONB custom fields.
 */
export default function DynamicEntityForm({
  coreFields = [],
  customFields = [],
  values = {},
  onChange,
  onSubmit,
  submitLabel = 'Save',
  isSubmitting = false,
  disabled = false,
  className = '',
}) {
  const activeCustomFields = useMemo(
    () =>
      [...customFields]
        .filter((f) => f && f.is_active !== false)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [customFields]
  );

  const customData = values.custom_data || {};

  const setCoreValue = (name, val) => {
    onChange?.({ ...values, [name]: val });
  };

  const setCustomValue = (key, val) => {
    onChange?.({
      ...values,
      custom_data: {
        ...customData,
        [key]: val,
      },
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit?.(values);
  };

  return (
    <form onSubmit={handleSubmit} className={`space-y-5 ${className}`}>
      {coreFields.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {coreFields.map((field) => (
            <div key={field.name} className={field.colSpan === 2 ? 'sm:col-span-2' : ''}>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                {field.label}
                {field.required && <span className="text-red-500 ml-0.5">*</span>}
              </label>
              {field.render ? (
                field.render(values[field.name], (val) => setCoreValue(field.name, val))
              ) : (
                <input
                  type={field.type || 'text'}
                  value={values[field.name] ?? ''}
                  disabled={disabled || field.disabled}
                  required={Boolean(field.required)}
                  placeholder={field.placeholder || field.label}
                  onChange={(e) => setCoreValue(field.name, e.target.value)}
                  className={inputBaseClass}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {activeCustomFields.length > 0 && (
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Custom Fields
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {activeCustomFields.map((field) => (
              <div key={field.id || field.key}>
                {field.field_type !== 'checkbox' && (
                  <label
                    htmlFor={`cf-${field.entity_type}-${field.key}`}
                    className="block text-xs font-semibold text-[var(--text-muted)] mb-1"
                  >
                    {field.label}
                    {field.is_required && <span className="text-red-500 ml-0.5">*</span>}
                  </label>
                )}
                {renderCustomInput(
                  field,
                  customData[field.key],
                  (val) => setCustomValue(field.key, val),
                  disabled
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {onSubmit && (
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={disabled || isSubmitting}
            className="min-h-[40px] px-5 rounded-lg text-xs font-bold bg-[var(--text-primary)] text-[var(--bg-primary)] disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? 'Saving...' : submitLabel}
          </button>
        </div>
      )}
    </form>
  );
}
