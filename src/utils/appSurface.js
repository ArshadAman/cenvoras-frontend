/**
 * Hostname-driven multi-surface detector for Cenvora ERP (cenvora.co.in)
 * vs Cenvora CRM (crm.cenvora.co.in).
 */

export function getAppSurface() {
  if (typeof window !== 'undefined') {
    const host = (window.location.hostname || '').toLowerCase()
    if (host.startsWith('crm.')) {
      return 'crm'
    }
    const params = new URLSearchParams(window.location.search || '')
    const querySurface = params.get('surface')
    if (querySurface === 'crm' || querySurface === 'erp') {
      return querySurface
    }
    const stored =
      typeof window.localStorage?.getItem === 'function'
        ? window.localStorage.getItem('active_surface')
        : null
    if ((host === 'localhost' || host === '127.0.0.1') && (stored === 'crm' || stored === 'erp')) {
      return stored
    }
  }

  if (import.meta.env?.VITE_APP_SURFACE === 'crm') {
    return 'crm'
  }
  return 'erp'
}

export function isCrmSurface() {
  return getAppSurface() === 'crm'
}

export function getSurfaceBaseUrl(surface) {
  if (typeof window === 'undefined') return ''
  const host = (window.location.hostname || '').toLowerCase()
  if (host === 'localhost' || host === '127.0.0.1') {
    return ''
  }
  return surface === 'crm' ? 'https://crm.cenvora.co.in' : 'https://cenvora.co.in'
}
