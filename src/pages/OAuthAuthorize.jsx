import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheckIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import api from '../api/api';

export default function OAuthAuthorize({ isAuthenticated }) {
  const location = useLocation();
  const params = new URLSearchParams(location.search);

  const [consent, setConsent] = useState(null);
  const [selectedScopes, setSelectedScopes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    api
      .get(`/oauth/authorize/${location.search}`)
      .then((res) => {
        if (cancelled) return;
        setConsent(res.data);
        setSelectedScopes((res.data.scopes || []).map((s) => s.scope));
      })
      .catch((err) => {
        if (cancelled) return;
        const detail = err?.response?.data?.error_description || err?.response?.data?.error || 'Could not load authorization request.';
        setError(detail);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, location.search]);

  const toggleScope = (scope) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleDecision = async (approved) => {
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        approved,
        client_id: params.get('client_id') || '',
        redirect_uri: params.get('redirect_uri') || '',
        code_challenge: params.get('code_challenge') || '',
        code_challenge_method: params.get('code_challenge_method') || '',
        resource: params.get('resource') || '',
        state: params.get('state') || '',
        scopes: selectedScopes,
      };
      const res = await api.post('/oauth/authorize/', payload);
      if (res.data?.redirect_url) {
        window.location.href = res.data.redirect_url;
      }
    } catch (err) {
      const detail = err?.response?.data?.error_description || err?.response?.data?.error || 'Authorization failed.';
      setError(detail);
      setSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    const nextUrl = encodeURIComponent(`${location.pathname}${location.search}`);
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 p-4">
        <div className="max-w-md w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-8 text-center space-y-5 shadow-sm">
          <ShieldCheckIcon className="w-12 h-12 text-emerald-600 mx-auto" />
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white">Sign in to connect Cenvora</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            An external AI assistant is requesting access to your Cenvora account. Sign in first to review and approve permissions.
          </p>
          <Link
            to={`/login?next=${nextUrl}`}
            className="inline-flex w-full justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Continue to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 p-4">
      <div className="max-w-lg w-full rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-7 space-y-6 shadow-sm">
        <div className="flex items-start gap-3">
          <ShieldCheckIcon className="w-9 h-9 text-emerald-600 shrink-0" />
          <div>
            <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
              Authorize {consent?.client_name || 'AI Client'}
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Choose which Cenvora permissions to grant. You can revoke access anytime in Settings → AI Connectors.
            </p>
          </div>
        </div>

        {loading && <p className="text-sm text-gray-500">Loading permission request…</p>}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <ExclamationTriangleIcon className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {!loading && consent && (
          <>
            {!consent.plan_eligible && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                AI Connectors (MCP) require an active <strong>Pro</strong> or <strong>Business</strong> plan.
              </div>
            )}

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {(consent.scopes || []).map(({ scope, description }) => (
                <label
                  key={scope}
                  className="flex items-start gap-2.5 rounded-lg border border-gray-200 dark:border-gray-700 p-3 text-xs cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <input
                    type="checkbox"
                    checked={selectedScopes.includes(scope)}
                    onChange={() => toggleScope(scope)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="font-mono font-medium text-gray-900 dark:text-white">{scope}</span>
                    <span className="block text-gray-500 dark:text-gray-400">{description}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className="text-xs text-gray-500 break-all">
              Redirecting to: <span className="font-mono">{consent.redirect_uri}</span>
            </div>

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDecision(false)}
                className="flex-1 rounded-lg border border-gray-300 dark:border-gray-700 px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-60"
              >
                Deny
              </button>
              <button
                type="button"
                disabled={submitting || !consent.plan_eligible || selectedScopes.length === 0}
                onClick={() => handleDecision(true)}
                className="flex-1 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {submitting ? 'Authorizing…' : 'Allow Access'}
              </button>
            </div>
          </>
        )}

        <div className="pt-3 border-t border-gray-200 dark:border-gray-800 flex items-center justify-center gap-3 text-xs text-gray-500 dark:text-gray-400">
          <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="hover:underline">
            Privacy Policy
          </Link>
          <span aria-hidden="true">&middot;</span>
          <Link to="/terms" target="_blank" rel="noopener noreferrer" className="hover:underline">
            Terms of Service
          </Link>
        </div>
      </div>
    </div>
  );
}
