import React, { useState, useRef } from 'react';
import { Formik, Form, Field, ErrorMessage } from 'formik';
import * as Yup from 'yup';
import api from '../api/api.js';
import Loader from '../components/Loader';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeftIcon, ArrowRightIcon, BuildingOffice2Icon, ShieldCheckIcon } from '@heroicons/react/24/outline';
import Seo from '../components/Seo';
import AuthPrismCanvas from '../components/3d/AuthPrismCanvas';
import BrandLogo from '../components/common/BrandLogo';
import CenvyMascot from '../components/motion/CenvyMascot';
import { clearAuthStorage } from '../utils/appSurface';

const LoginSchema = Yup.object().shape({
  username: Yup.string().required('Please enter your email address'),
  password: Yup.string().min(6, 'Password must be at least 6 characters').required('Please enter your password'),
});

export default function Login({ onLogin }) {
  const [searchParams] = useSearchParams();
  const initialSurface =
    searchParams.get('surface') === 'crm' ||
    (typeof window !== 'undefined' && window.location.hostname.startsWith('crm.'))
      ? 'crm'
      : 'erp';
  const [targetSurface, setTargetSurface] = useState(initialSurface);
  const targetSurfaceRef = useRef(initialSurface);
  targetSurfaceRef.current = targetSurface;

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const [entitlementError, setEntitlementError] = useState('');
  const [workspaceSelection, setWorkspaceSelection] = useState(null);
  const [workspaceError, setWorkspaceError] = useState('');

  const completeLogin = (data, rememberMe = false) => {
    const token = data?.token || data?.access;
    if (!token) return false;
    localStorage.setItem('token', token);
    localStorage.setItem('refresh', data.refresh);
    localStorage.setItem('active_surface', targetSurfaceRef.current);
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      localStorage.setItem('role', payload.role || 'admin');
    } catch (e) {
      console.error('Failed to parse token', e);
    }
    if (
      targetSurfaceRef.current === 'crm' &&
      data?.handoff_code &&
      typeof window !== 'undefined' &&
      !window.location.hostname.startsWith('crm.') &&
      !window.location.hostname.includes('localhost')
    ) {
      clearAuthStorage();
      window.location.href = `https://crm.cenvora.co.in/auth/handoff?code=${encodeURIComponent(data.handoff_code)}`;
      return true;
    }
    if (onLogin) onLogin(rememberMe);
    return true;
  };

  const handleSelectWorkspace = async (tenantId) => {
    if (!workspaceSelection) return;
    setLoading(true);
    setWorkspaceError('');
    try {
      const response = await api.post('/users/login/', {
        username: workspaceSelection.email,
        email: workspaceSelection.email,
        password: workspaceSelection.password,
        tenant_id: tenantId,
        target_surface: targetSurfaceRef.current,
      });
      if (!completeLogin(response.data, workspaceSelection.rememberMe)) {
        setWorkspaceError('No login token received for this workspace.');
      }
    } catch (err) {
      setWorkspaceError(err?.response?.data?.detail || 'Could not sign in to the selected workspace.');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    const initGoogleSignIn = () => {
      if (window.google) {
        window.google.accounts.id.initialize({
          client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
          callback: handleGoogleCredentialResponse,
        });
        window.google.accounts.id.renderButton(
          document.getElementById("googleSignInDiv"),
          { 
            theme: "outline", 
            size: "large", 
            width: "100%",
            text: "signin_with",
            shape: "rectangular"
          }
        );
      } else {
        setTimeout(initGoogleSignIn, 100);
      }
    };
    initGoogleSignIn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleCredentialResponse = async (response) => {
    setLoading(true);
    setGoogleError('');
    setEntitlementError('');
    try {
      const payload = {
        credential: response.credential,
        target_surface: targetSurfaceRef.current,
      };
      const res = await api.post('/users/google-login/', payload);
      if (!completeLogin(res.data, false)) {
        setGoogleError('Could not log in with Google. Please try again.');
      }
    } catch (err) {
      console.error(err);
      const code = err?.response?.data?.code;
      if (code === 'CRM_UPGRADE_REQUIRED' || code === 'ERP_UPGRADE_REQUIRED') {
        setEntitlementError(err?.response?.data?.error || 'Your account does not include access to this workspace.');
      } else {
        setGoogleError(err?.response?.data?.error || 'Google sign-in failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] font-body flex flex-col justify-between">
      <Seo
        title="Sign In | Cenvora"
        description="Sign in to your Cenvora account to manage invoices, stock, and customer ledgers."
        canonicalPath="/login"
        noindex
      />
      {loading && <Loader />}

      <div className="flex-1 flex w-full">
        {/* Left Side: 50% Interactive 3D Showcase Panel (Desktop Only) */}
        <div className="hidden lg:flex lg:w-1/2 relative bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] p-12 flex-col justify-between overflow-hidden">
          {/* Ambient Lighting */}
          <div className="absolute -top-32 -left-32 w-96 h-96 bg-[var(--accent-primary)]/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[var(--accent-primary)]/10 rounded-full blur-3xl pointer-events-none" />

          {/* Top Brand Tagline */}
          <div className="relative z-10">
            <Link to="/" className="inline-flex items-center gap-2 hover:opacity-90 transition-opacity">
              <BrandLogo className="h-12 sm:h-14 w-auto" />
            </Link>
            <div className="mt-8">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--accent-primary)] text-xs font-semibold mb-3">
                <ShieldCheckIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                GST-Ready Business Cloud
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight leading-snug font-display">
                Accelerate your daily billing, stock, and customer accounts.
              </h2>
            </div>
          </div>

          {/* Center 3D Interactive Canvas */}
          <div className="relative z-10 my-4 flex items-center justify-center">
            <AuthPrismCanvas />
          </div>

          {/* Bottom Trust Indicators */}
          <div className="relative z-10 border-t border-[var(--border-subtle)] pt-6">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="p-3 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-subtle)]">
                <div className="text-lg font-bold text-[var(--text-primary)] font-mono">₹1.2M+</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">Daily Invoiced</div>
              </div>
              <div className="p-3 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-subtle)]">
                <div className="text-lg font-bold text-[var(--status-success)] font-mono">99.98%</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">Uptime SLA</div>
              </div>
              <div className="p-3 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-subtle)]">
                <div className="text-lg font-bold text-[var(--accent-primary)] font-mono">100%</div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">GST Compliant</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Auth Form */}
        <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative">
          <div className="w-full max-w-md">
            {/* Mobile Header */}
            <div className="lg:hidden text-center mb-8">
              <Link to="/" className="inline-block hover:opacity-90 transition-opacity mb-4">
                <BrandLogo className="h-10 sm:h-11 w-auto mx-auto" />
              </Link>
              <h2 className="text-xl font-bold text-[var(--text-primary)] font-display">Sign in to Cenvora</h2>
            </div>

            {/* Auth Glass Card */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-[var(--text-primary)] tracking-tight font-display">Welcome back</h1>
                  <p className="text-xs text-[var(--text-muted)] mt-1.5">
                    Sign in to <span className="font-semibold text-[var(--text-primary)]">{targetSurface === 'crm' ? 'Cenvora CRM' : 'Cenvora ERP'}</span>
                  </p>
                </div>
                <CenvyMascot state={loading ? 'thinking' : (googleError || entitlementError) ? 'alert' : 'idle'} size="sm" />
              </div>

              {!workspaceSelection && (
                <div className="mb-5 p-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => { setTargetSurface('erp'); setEntitlementError(''); }}
                    className={`min-h-[44px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      targetSurface === 'erp'
                        ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Cenvora ERP
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTargetSurface('crm'); setEntitlementError(''); }}
                    className={`min-h-[44px] rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      targetSurface === 'crm'
                        ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Cenvora CRM
                  </button>
                </div>
              )}

              {entitlementError && (
                <div className="mb-4 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-3 text-xs text-[var(--status-danger-text)] space-y-2">
                  <p>{entitlementError}</p>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setTargetSurface(targetSurface === 'crm' ? 'erp' : 'crm');
                        setEntitlementError('');
                      }}
                      className="font-semibold underline cursor-pointer"
                    >
                      Switch to {targetSurface === 'crm' ? 'Cenvora ERP' : 'Cenvora CRM'}
                    </button>
                  </div>
                </div>
              )}

              {workspaceSelection ? (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)] font-display">
                      Choose Workspace
                    </h2>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      Multiple workspaces match <span className="font-semibold text-[var(--text-primary)]">{workspaceSelection.email}</span>. Select one to continue.
                    </p>
                  </div>

                  {workspaceError && (
                    <div className="rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-3.5 py-2.5 text-xs text-[var(--status-danger-text)]">
                      {workspaceError}
                    </div>
                  )}

                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
                    {workspaceSelection.workspaces.map((ws) => (
                      <button
                        key={ws.tenant_id}
                        type="button"
                        disabled={loading}
                        onClick={() => handleSelectWorkspace(ws.tenant_id)}
                        className="w-full min-h-[56px] flex items-center justify-between gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--bg-surface-hover)] px-4 py-3 text-left transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] flex items-center justify-center shrink-0">
                            <BuildingOffice2Icon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                              {ws.business_name || 'Workspace'}
                            </p>
                            <p className="text-[11px] uppercase tracking-wider font-medium text-[var(--text-muted)]">
                              Role: {ws.role}
                            </p>
                          </div>
                        </div>
                        <ArrowRightIcon className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setWorkspaceSelection(null);
                      setWorkspaceError('');
                    }}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)] transition-colors cursor-pointer"
                  >
                    <ArrowLeftIcon className="w-4 h-4" />
                    <span>Back to sign in</span>
                  </button>
                </div>
              ) : (
              <Formik
                initialValues={{ username: '', password: '', rememberMe: false }}
                validationSchema={LoginSchema}
                onSubmit={async (values, { setSubmitting, setFieldError }) => {
                  setLoading(true);
                  setEntitlementError('');
                  try {
                    const payload = {
                      username: values.username,
                      password: values.password,
                      target_surface: targetSurfaceRef.current,
                    };
                    const response = await api.post('/users/login/', payload);
                    if (
                      response.data?.requires_workspace_selection &&
                      Array.isArray(response.data?.workspaces)
                    ) {
                      setWorkspaceSelection({
                        email: values.username,
                        password: values.password,
                        rememberMe: values.rememberMe,
                        workspaces: response.data.workspaces,
                      });
                      setWorkspaceError('');
                    } else if (!completeLogin(response.data, values.rememberMe)) {
                      setFieldError('username', 'No login token received.');
                    }
                  } catch (err) {
                    const code = err?.response?.data?.code;
                    if (code === 'CRM_UPGRADE_REQUIRED' || code === 'ERP_UPGRADE_REQUIRED') {
                      setEntitlementError(err?.response?.data?.error || 'Your account does not include access to this workspace.');
                    } else {
                      setFieldError('username', 'Invalid email or password. Please try again.');
                    }
                  }
                  setLoading(false);
                  setSubmitting(false);
                }}
              >
                {({ isSubmitting }) => (
                  <Form className="space-y-4">
                    <div>
                      <label className="form-label">
                        Email Address
                      </label>
                      <Field
                        type="email"
                        name="username"
                        className="form-input"
                        placeholder="name@company.com"
                      />
                      <ErrorMessage name="username" component="div" className="form-error" />
                    </div>

                    <div>
                      <div className="flex justify-between items-center mb-1.5">
                        <label className="form-label !mb-0">
                          Password
                        </label>
                        <Link to="/forgot-password" className="text-xs text-[var(--accent-primary)] hover:underline transition-colors font-medium">
                          Forgot password?
                        </Link>
                      </div>
                      <div className="relative">
                        <Field
                          type={showPassword ? "text" : "password"}
                          name="password"
                          className="form-input pr-16"
                          placeholder="••••••••"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-1"
                        >
                          {showPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      <ErrorMessage name="password" component="div" className="form-error" />
                    </div>

                    <div className="flex items-center text-xs text-[var(--text-muted)] pt-1">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <Field 
                          type="checkbox" 
                          name="rememberMe" 
                          className="w-4 h-4 rounded border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--accent-primary)] focus:ring-0" 
                        />
                        <span>Remember me on this device</span>
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full mt-2 py-3 btn-primary font-bold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <>
                          <svg className="animate-spin h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="m4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          <span>Signing in...</span>
                        </>
                      ) : (
                        <>
                          <span>Sign In</span>
                          <ArrowRightIcon className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>

                    <div className="relative my-5">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-[var(--border-subtle)]"></div>
                      </div>
                      <div className="relative flex justify-center text-xs text-[var(--text-muted)] font-medium">
                        <span className="bg-[var(--bg-surface)] px-3">or continue with</span>
                      </div>
                    </div>

                    {googleError && (
                      <div className="text-[var(--status-danger)] text-xs text-center">{googleError}</div>
                    )}

                    <div id="googleSignInDiv" className="w-full flex justify-center min-h-[40px]"></div>
                  </Form>
                )}
              </Formik>
              )}

              <div className="mt-8 pt-6 border-t border-[var(--border-subtle)] text-center text-xs text-[var(--text-muted)]">
                Don't have an account?{' '}
                <Link
                  to={targetSurface === 'crm' ? '/signup?product=crm' : '/signup?product=erp'}
                  className="text-[var(--text-primary)] font-semibold hover:text-[var(--accent-primary)] transition-colors"
                >
                  Start 14-day free trial
                </Link>
              </div>
            </div>

            <div className="mt-8 text-center text-xs text-[var(--text-muted)] space-y-2">
              <div>
                <Link to="/" className="hover:text-[var(--text-primary)] transition-colors">
                  &larr; Back to Cenvora homepage
                </Link>
              </div>
              <div className="flex items-center justify-center gap-3">
                <Link to="/privacy" className="hover:text-[var(--text-primary)] transition-colors">
                  Privacy Policy
                </Link>
                <span aria-hidden="true">&middot;</span>
                <Link to="/terms" className="hover:text-[var(--text-primary)] transition-colors">
                  Terms of Service
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}