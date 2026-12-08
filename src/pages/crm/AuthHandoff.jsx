import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';
import { isCrmSurface } from '../../utils/appSurface';

export default function AuthHandoff({ onLogin }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    const code = searchParams.get('code');
    const requestedSurface = (searchParams.get('surface') || (isCrmSurface() ? 'crm' : 'erp')).toLowerCase();
    if (!code) {
      setError('Missing handoff code.');
      return;
    }

    let cancelled = false;
    crmApi
      .exchangeHandoff(code, requestedSurface)
      .then((data) => {
        if (cancelled) return;
        const resolvedSurface = data.target_surface || requestedSurface;
        localStorage.setItem('token', data.token);
        localStorage.setItem('refresh', data.refresh);
        localStorage.setItem('active_surface', resolvedSurface);
        try {
          const payload = JSON.parse(atob(data.token.split('.')[1]));
          localStorage.setItem('role', payload.role || 'admin');
        } catch {
          localStorage.setItem('role', 'admin');
        }
        if (onLogin) onLogin(false);
        navigate(resolvedSurface === 'crm' ? '/crm/dashboard' : '/dashboard', { replace: true });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err?.response?.data?.error ||
              'Session handoff expired or invalid. Please sign in again.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams, navigate, onLogin]);

  if (error) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg-primary)] text-[var(--text-primary)] flex items-center justify-center p-6">
        <div className="max-w-sm w-full p-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center space-y-4">
          <h1 className="font-display text-lg font-bold">Sign-In Required</h1>
          <p className="text-xs text-[var(--text-muted)]">{error}</p>
          <a
            href="https://cenvora.co.in/login"
            className="btn-primary !text-xs !py-3 w-full block"
          >
            Go to Cenvora Login
          </a>
        </div>
      </div>
    );
  }

  return <Loader />;
}
