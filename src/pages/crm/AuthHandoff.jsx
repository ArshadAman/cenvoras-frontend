import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { crmApi } from '../../api/crm';
import Loader from '../../components/Loader';

export default function AuthHandoff({ onLogin }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    const code = searchParams.get('code');
    if (!code) {
      setError('Missing handoff code.');
      return;
    }

    let cancelled = false;
    crmApi
      .exchangeHandoff(code)
      .then((data) => {
        if (cancelled) return;
        localStorage.setItem('token', data.token);
        localStorage.setItem('refresh', data.refresh);
        localStorage.setItem('active_surface', 'crm');
        try {
          const payload = JSON.parse(atob(data.token.split('.')[1]));
          localStorage.setItem('role', payload.role || 'admin');
        } catch {
          localStorage.setItem('role', 'admin');
        }
        if (onLogin) onLogin(false);
        navigate('/crm/dashboard', { replace: true });
      })
      .catch(() => {
        if (!cancelled) {
          setError('Session handoff expired or invalid. Please sign in again.');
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
          <Link to="/login?surface=crm" className="btn-primary !text-xs !py-3 w-full block">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return <Loader />;
}
