import React, { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircleIcon, ExclamationCircleIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

const BG_STYLES = {
  light: 'bg-slate-50 text-slate-900',
  dark: 'bg-slate-950 text-slate-100',
  gradient: 'bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-slate-100',
};

const CARD_STYLES = {
  light: 'bg-white border-slate-200 text-slate-900',
  dark: 'bg-slate-900 border-slate-800 text-slate-100',
  gradient: 'bg-slate-900/85 backdrop-blur border-white/10 text-slate-100',
};

const INPUT_STYLES = {
  light: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400',
  dark: 'bg-slate-950 border-slate-700 text-slate-100 placeholder:text-slate-500',
  gradient: 'bg-slate-950/70 border-white/15 text-slate-100 placeholder:text-slate-400',
};

export default function PublicWebFormPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const [values, setValues] = useState({});
  const [hp, setHp] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const schemaQuery = useQuery({
    queryKey: ['crm', 'public-form', slug],
    queryFn: () => crmApi.getPublicFormSchema(slug),
  });

  if (schemaQuery.isLoading) return <Loader />;
  if (schemaQuery.isError || !schemaQuery.data) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm">
          This inquiry form is unavailable or inactive.
        </div>
      </div>
    );
  }

  const schema = schemaQuery.data;
  const fields = schema.fields_config || [];
  const theme = schema.theme_config || {};
  const bgKey = BG_STYLES[theme.background] ? theme.background : 'light';
  const primaryColor = theme.primary_color || '#2563EB';
  const buttonText = theme.button_text || 'Submit Inquiry';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await crmApi.submitPublicForm(slug, {
        data: values,
        utm: {
          source: searchParams.get('utm_source') || '',
          medium: searchParams.get('utm_medium') || '',
          campaign: searchParams.get('utm_campaign') || '',
        },
        _hp: hp,
      });
      if (res.redirect_url) {
        window.location.href = res.redirect_url;
        return;
      }
      setSubmittedMsg(res.thank_you_message || schema.thank_you_message);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.detail ||
          'Something went wrong while submitting your inquiry. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={`min-h-[100dvh] flex items-center justify-center p-4 sm:p-6 ${BG_STYLES[bgKey]}`}>
      <div className={`w-full max-w-lg p-6 sm:p-8 rounded-3xl border shadow-2xl space-y-6 ${CARD_STYLES[bgKey]}`}>
        <div className="space-y-2 text-center">
          {theme.logo_url && (
            <img
              src={theme.logo_url}
              alt={schema.name}
              className="h-10 mx-auto object-contain rounded-md"
            />
          )}
          <div
            className="h-1 w-12 rounded-full mx-auto"
            style={{ backgroundColor: primaryColor }}
          />
          <h1 className="font-display text-2xl font-extrabold tracking-tight">{schema.name}</h1>
          {theme.subtitle && (
            <p className={`text-xs sm:text-sm ${bgKey === 'light' ? 'text-slate-500' : 'text-slate-300'}`}>
              {theme.subtitle}
            </p>
          )}
        </div>

        {submittedMsg ? (
          <div className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-sm flex items-start gap-2.5">
            <CheckCircleIcon className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{submittedMsg}</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="text"
              value={hp}
              onChange={(e) => setHp(e.target.value)}
              className="hidden"
              tabIndex={-1}
              autoComplete="off"
            />
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs flex items-center gap-2">
                <ExclamationCircleIcon className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {fields.map((f) => {
              const labelCls = `block text-xs font-semibold mb-1.5 ${
                bgKey === 'light' ? 'text-slate-700' : 'text-slate-200'
              }`;
              const fieldCls = `w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:ring-2 transition ${INPUT_STYLES[bgKey]}`;

              return (
                <div key={f.key}>
                  <label className={labelCls}>
                    {f.label}
                    {f.required ? <span className="text-red-500 ml-0.5">*</span> : null}
                  </label>
                  {f.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      required={Boolean(f.required)}
                      placeholder={f.placeholder || ''}
                      value={values[f.key] || ''}
                      onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                      className={fieldCls}
                    />
                  ) : f.type === 'select' ? (
                    <select
                      required={Boolean(f.required)}
                      value={values[f.key] || ''}
                      onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                      className={`${fieldCls} min-h-[44px]`}
                    >
                      <option value="">Select...</option>
                      {(f.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={f.type || 'text'}
                      required={Boolean(f.required)}
                      placeholder={f.placeholder || ''}
                      value={values[f.key] || ''}
                      onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                      className={`${fieldCls} min-h-[44px]`}
                    />
                  )}
                </div>
              );
            })}
            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primaryColor }}
              className="w-full rounded-xl text-white font-bold text-sm py-3.5 min-h-[46px] shadow-lg hover:opacity-95 transition disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : buttonText}
            </button>
          </form>
        )}

        {schema.show_branding && (
          <div className={`pt-4 border-t text-center text-[11px] ${bgKey === 'light' ? 'border-slate-200 text-slate-400' : 'border-white/10 text-slate-400'}`}>
            Powered by{' '}
            <a
              href="https://crm.cenvora.co.in"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline"
              style={{ color: primaryColor }}
            >
              Cenvora CRM
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
