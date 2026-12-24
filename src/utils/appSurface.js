import api from '../api/api';

/**
 * Hostname-driven multi-surface detector for Cenvora ERP (cenvora.co.in)
 * vs Cenvora CRM (crm.cenvora.co.in).
 */

export function getAppSurface() {
  if (typeof window !== 'undefined') {
    const host = (window.location.hostname || '').toLowerCase();
    if (host.startsWith('crm.')) {
      return 'crm';
    }
    const params = new URLSearchParams(window.location.search || '');
    const querySurface = params.get('surface');
    if (querySurface === 'crm' || querySurface === 'erp') {
      return querySurface;
    }
    const stored =
      typeof window.localStorage?.getItem === 'function'
        ? window.localStorage.getItem('active_surface')
        : null;
    if ((host === 'localhost' || host === '127.0.0.1') && (stored === 'crm' || stored === 'erp')) {
      return stored;
    }
  }

  if (import.meta.env?.VITE_APP_SURFACE === 'crm') {
    return 'crm';
  }
  return 'erp';
}

export function isCrmSurface() {
  return getAppSurface() === 'crm';
}

export function getSurfaceBaseUrl(surface) {
  if (typeof window === 'undefined') return '';
  const host = (window.location.hostname || '').toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1') {
    return '';
  }
  return surface === 'crm' ? 'https://crm.cenvora.co.in' : 'https://cenvora.co.in';
}

export function clearAuthStorage() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const keys = [
    'token',
    'refresh',
    'role',
    'active_surface',
    'activeSession',
    'crm_entitlements',
    'subscription_entitlements',
  ];
  keys.forEach((k) => window.localStorage.removeItem(k));
}

export async function performFullLogout() {
  const refresh = typeof window !== 'undefined' ? window.localStorage?.getItem('refresh') : null;
  try {
    await api.post('/users/logout/', { refresh: refresh || '' }, { timeout: 2500 });
  } catch {
    // Best-effort server revocation; always clear local session and exit cleanly.
  }

  clearAuthStorage();

  if (typeof window !== 'undefined') {
    const host = (window.location.hostname || '').toLowerCase();
    if (host.startsWith('crm.')) {
      window.location.replace('https://cenvora.co.in/?logged_out=1');
      return;
    }
    window.location.replace('/?logged_out=1');
  }
}

export async function switchPortalSurface(targetSurface, navigate) {
  const res = await api.post('/users/create-handoff/', { target_surface: targetSurface });
  const { handoff_code: handoffCode } = res.data || {};
  const targetPath = targetSurface === 'crm' ? '/crm/dashboard' : '/dashboard';

  if (typeof window !== 'undefined') {
    const host = (window.location.hostname || '').toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1') {
      window.localStorage.setItem('active_surface', targetSurface);
      if (navigate) {
        navigate(targetPath);
      } else {
        window.location.href = targetPath;
      }
      return res.data;
    }
    const baseUrl = getSurfaceBaseUrl(targetSurface);
    clearAuthStorage();
    window.location.href = `${baseUrl}/auth/handoff?code=${encodeURIComponent(handoffCode)}&surface=${encodeURIComponent(targetSurface)}`;
  }
  return res.data;
}
