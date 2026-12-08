import React, { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircleIcon } from '@heroicons/react/24/outline';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function PublicWebFormPage() {
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  const [values, setValues] = useState({});
  const [hp, setHp] = useState('');
  const [submittedMsg, setSubmittedMsg] = useState('');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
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
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md p-6 sm:p-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl space-y-5">
        <h1 className="font-display text-xl font-extrabold">{schema.name}</h1>

        {submittedMsg ? (
          <div className="p-4 rounded-2xl bg-[var(--status-success-bg)] text-[var(--status-success)] text-sm flex items-start gap-2.5">
            <CheckCircleIcon className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{submittedMsg}</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input type="text" value={hp} onChange={(e) => setHp(e.target.value)} className="hidden" tabIndex={-1} autoComplete="off" />
            {fields.map((f) => (
              <div key={f.key}>
                <label className="form-label">{f.label}{f.required ? ' *' : ''}</label>
                <input
                  type={f.type || 'text'}
                  required={Boolean(f.required)}
                  value={values[f.key] || ''}
                  onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                  className="form-input min-h-[44px]"
                />
              </div>
            ))}
            <button type="submit" disabled={submitting} className="btn-primary !text-xs !py-3 w-full min-h-[44px]">
              {submitting ? 'Submitting...' : 'Submit Inquiry'}
            </button>
          </form>
        )}

        {schema.show_branding && (
          <div className="pt-3 border-t border-[var(--border-subtle)] text-center text-[11px] text-[var(--text-muted)]">
            Powered by{' '}
            <a href="https://crm.cenvora.co.in" target="_blank" rel="noreferrer" className="font-semibold text-[var(--accent-primary)]">
              Cenvora CRM
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
