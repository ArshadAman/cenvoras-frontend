import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { GST_STATUS_OPTIONS } from '../utils/gstStatus';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import Loader from '../components/Loader';
import { CardGridSkeleton, FormSkeleton } from '../components/common/Skeletons';
import ErrorState from '../components/common/ErrorState';
import { 
  UserIcon, 
  EnvelopeIcon, 
  PhoneIcon, 
  BuildingOfficeIcon, 
  MapPinIcon, 
  EyeIcon, 
  EyeSlashIcon, 
  DocumentTextIcon, 
  CalendarIcon, 
  ChartBarIcon,
  ShieldCheckIcon,
  SparklesIcon,
  XMarkIcon,
  KeyIcon,
  BuildingLibraryIcon,
  QrCodeIcon,
  ExclamationTriangleIcon,
  CheckIcon
} from '@heroicons/react/24/outline';
import Select from 'react-select';
import { State, City } from 'country-state-city';
import { getGSTStateCode } from '../utils/indiaData';
import { getUserProfile, patchUserProfile, changePassword } from '../api/users';
import {
  getSubscriptionEntitlements,
  getPlanCatalog,
  getPlanChangeQuote,
  schedulePlanChange,
  createPlanPaymentOrder,
  confirmPlanPayment,
  getLatestPaymentStatus,
} from '../api/subscription';
import { getUserRole } from '../utils/auth';
import { hrApi } from '../api/hr';
import OnboardingWizard from '../components/OnboardingWizard';

const loadCashfreeSdk = () => {
  if (window.Cashfree) {
    return Promise.resolve(window.Cashfree);
  }

  return new Promise((resolve, reject) => {
    const existingScript = document.querySelector('script[data-cashfree-sdk="true"]');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(window.Cashfree));
      existingScript.addEventListener('error', () => reject(new Error('Failed to load Cashfree SDK')));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.dataset.cashfreeSdk = 'true';
    script.onload = () => resolve(window.Cashfree);
    script.onerror = () => reject(new Error('Failed to load Cashfree SDK'));
    document.body.appendChild(script);
  });
};

const BILLING_CYCLE_OPTIONS = [
  { value: 'half_yearly', label: 'Growth (6 Months)' },
  { value: 'yearly', label: 'Pro Annual (12 Months)', discount: 'Save 20%' },
];

const CYCLE_MULTIPLIERS = {
  monthly: 1,
  half_yearly: 6,
  yearly: 12,
};

const CYCLE_DISCOUNTS = {
  monthly: 0,
  half_yearly: 0,
  yearly: 0.20,
};

const formatINR = (value) => {
  const amount = Number(value || 0);
  return amount.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  });
};

const cyclePriceForPlan = (plan, cycle) => {
  const camelKey = cycle === 'half_yearly' ? 'halfYearlyPrice' : `${cycle}Price`;
  const snakeKey = `${cycle}_price`;
  const rawPrice = Number(plan?.[camelKey] ?? plan?.[snakeKey] ?? 0);
  if (rawPrice > 0 || cycle === 'monthly') {
    return rawPrice;
  }

  const monthlyPrice = Number(plan?.monthlyPrice ?? plan?.monthly_price ?? 0);
  if (monthlyPrice > 0) {
    if (cycle === 'yearly') return Math.round(monthlyPrice * 12 * (1 - (CYCLE_DISCOUNTS.yearly || 0)));
    return monthlyPrice * (CYCLE_MULTIPLIERS[cycle] || 1);
  }
  return cycle === 'yearly' ? 23988 : 15000;
};

const originalCyclePriceForPlan = (plan, cycle) => {
  const camelKey = cycle === 'half_yearly'
    ? 'originalHalfYearlyPrice'
    : `original${cycle.charAt(0).toUpperCase()}${cycle.slice(1)}Price`;
  const snakeKey = `original_${cycle}_price`;
  const rawPrice = Number(plan?.[camelKey] ?? plan?.[snakeKey] ?? 0);
  if (rawPrice > 0 || cycle === 'monthly') {
    return rawPrice;
  }

  const originalMonthly = Number(plan?.originalMonthlyPrice ?? plan?.original_monthly_price ?? plan?.monthlyPrice ?? plan?.monthly_price ?? 2500);
  return originalMonthly * (CYCLE_MULTIPLIERS[cycle] || 1);
};

const customSelectStyles = {
    control: (provided, state) => ({
        ...provided,
        backgroundColor: 'var(--bg-surface)',
        borderColor: state.isFocused ? 'var(--accent-primary)' : 'var(--border-subtle)',
        borderRadius: '0.75rem',
        padding: '2px',
        color: 'var(--text-primary)',
        boxShadow: state.isFocused ? '0 0 0 1px var(--accent-primary)' : 'none',
        '&:hover': {
            borderColor: 'var(--accent-primary)'
        }
    }),
    menuPortal: (base) => ({
        ...base,
        zIndex: 9999,
    }),
    menu: (provided) => ({
        ...provided,
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: '0.75rem',
        zIndex: 9999,
        boxShadow: '0 12px 32px -8px rgba(0, 0, 0, 0.28)',
    }),
    option: (provided, state) => ({
        ...provided,
        backgroundColor: state.isSelected ? 'var(--accent-primary)' : state.isFocused ? 'var(--bg-primary)' : 'transparent',
        color: state.isSelected ? 'var(--text-on-accent)' : 'var(--text-primary)',
        '&:active': {
            backgroundColor: 'var(--accent-primary)'
        }
    }),
    singleValue: (provided) => ({
        ...provided,
        color: 'var(--text-primary)'
    }),
    input: (provided) => ({
        ...provided,
        color: 'var(--text-primary)'
    }),
    placeholder: (provided) => ({
        ...provided,
        color: 'var(--text-muted)'
    })
};

const ChangePasswordModal = ({ isOpen, onClose }) => {
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordData, setPasswordData] = useState({
    current_password: '',
    new_password: '',
    confirm_new_password: ''
  });

  const changePasswordMutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      toast.success('Password changed successfully!');
      onClose();
      setPasswordData({
        current_password: '',
        new_password: '',
        confirm_new_password: ''
      });
    },
    onError: (error) => {
      if (error.response?.data) {
        const errorData = error.response.data;
        if (typeof errorData === 'object' && !errorData.detail && !errorData.message) {
          Object.entries(errorData).forEach(([field, messages]) => {
            if (Array.isArray(messages)) {
              messages.forEach(msg => toast.error(`${field}: ${msg}`));
            } else {
              toast.error(`${field}: ${messages}`);
            }
          });
        } else {
          const errorMessage = errorData.detail || errorData.message || 'Failed to change password';
          toast.error(errorMessage);
        }
      } else {
        toast.error('Network error. Please try again.');
      }
    }
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!passwordData.current_password) {
      toast.error('Current password is required');
      return;
    }
    if (passwordData.new_password !== passwordData.confirm_new_password) {
      toast.error('New passwords do not match');
      return;
    }
    if (passwordData.new_password.length < 8) {
      toast.error('New password must be at least 8 characters long');
      return;
    }

    changePasswordMutation.mutate(passwordData);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bento-card border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] w-full max-w-md p-8 relative animate-fade-up shadow-2xl">
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
        >
          <XMarkIcon className="w-6 h-6" />
        </button>
        
        <h3 className="text-xl font-bold text-[var(--text-primary)] mb-6 flex items-center">
          <KeyIcon className="w-6 h-6 mr-2 text-[var(--accent-primary)]" />
          Change Password
        </h3>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wide">Current Password</label>
            <div className="relative">
              <input
                type={showCurrentPassword ? "text" : "password"}
                name="current_password"
                value={passwordData.current_password}
                onChange={handleInputChange}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)] outline-none transition-all pr-12"
                placeholder="Enter current password"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                {showCurrentPassword ? <EyeSlashIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wide">New Password</label>
            <div className="relative">
              <input
                type={showNewPassword ? "text" : "password"}
                name="new_password"
                value={passwordData.new_password}
                onChange={handleInputChange}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)] outline-none transition-all pr-12"
                placeholder="Min 8 characters"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                {showNewPassword ? <EyeSlashIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wide">Confirm New Password</label>
            <div className="relative">
              <input
                type={showConfirmPassword ? "text" : "password"}
                name="confirm_new_password"
                value={passwordData.confirm_new_password}
                onChange={handleInputChange}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)] outline-none transition-all pr-12"
                placeholder="Re-enter new password"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                {showConfirmPassword ? <EyeSlashIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div className="pt-4">
            <button
              type="submit"
              disabled={changePasswordMutation.isPending}
              className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {changePasswordMutation.isPending ? 'Updating Password...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const normalizeAccounts = (accounts, p) => {
  if (Array.isArray(accounts) && accounts.length > 0) {
    return accounts.map((acc, idx) => ({
      id: acc.id || `bank_acc_${idx + 1}`,
      account_name: acc.account_name || `Account ${idx + 1}`,
      bank_name: acc.bank_name || '',
      account_number: acc.account_number || '',
      ifsc_code: acc.ifsc_code || '',
      account_holder: acc.account_holder || p?.business_name || '',
      branch: acc.branch || '',
      upi_id: acc.upi_id || '',
      qr_code: acc.qr_code || '',
      is_default: Boolean(acc.is_default),
    }));
  }
  if (p?.bank_name || p?.bank_account_number) {
    return [{
      id: 'bank_acc_1',
      account_name: 'Primary Account',
      bank_name: p.bank_name || '',
      account_number: p.bank_account_number || '',
      ifsc_code: p.bank_ifsc_code || '',
      account_holder: p.business_name || '',
      branch: p.bank_branch || '',
      upi_id: p.bank_upi_id || '',
      qr_code: p.bank_qr_code || '',
      is_default: true,
    }];
  }
  return [{
    id: 'bank_acc_1',
    account_name: 'Primary Account',
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    account_holder: p?.business_name || '',
    branch: '',
    upi_id: '',
    qr_code: '',
    is_default: true,
  }];
};

const Profile = ({ onLogout }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [activeProfileTab, setActiveProfileTab] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('order_id') ? 'billing' : 'account';
    } catch {
      return 'account';
    }
  });
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [activeBankIndex, setActiveBankIndex] = useState(0);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    current_password: '',
    phone: '',
    business_name: '',
    business_address: '',
    gstin: '',
    gst_status: '',
    auto_round_off: true,
    business_type: '',
    pan_number: '',
    trn: '',
    country: 'IN',
    gem_id: '',
    dl_number: '',
    state: '',
    city: '',
    bank_name: '',
    bank_account_number: '',
    bank_ifsc_code: '',
    bank_branch: '',
    bank_upi_id: '',
    bank_qr_code: '',
    bank_accounts: []
  });
  const [selectedTargetPlanCode, setSelectedTargetPlanCode] = useState('pro');
  const [selectedBillingCycle, setSelectedBillingCycle] = useState('yearly');
  const [selectedSubscriptionTier, setSelectedSubscriptionTier] = useState('pro_annual');
  const [isPlanActionLoading, setIsPlanActionLoading] = useState(false);
  const paymentWatchIntervalRef = useRef(null);
  const paymentWatchTimeoutRef = useRef(null);
  const [showWizard, setShowWizard] = useState(false);

  const queryClient = useQueryClient();
  const role = getUserRole();
  const isAdmin = role === 'admin';

  // Fetch user profile
  const { data: userProfile, isLoading, error } = useQuery({
    queryKey: ['userProfile'],
    queryFn: getUserProfile
  });

  const { data: subscriptionData } = useQuery({
    queryKey: ['subscription-entitlements'],
    queryFn: getSubscriptionEntitlements,
    staleTime: 60_000,
  });

  const { data: planCatalogData } = useQuery({
    queryKey: ['subscription-plans'],
    queryFn: getPlanCatalog,
    staleTime: 60_000,
  });

  const { data: latestPaymentStatusData } = useQuery({
    queryKey: ['subscription-latest-payment-status'],
    queryFn: getLatestPaymentStatus,
    staleTime: 30_000,
  });

  const { data: employeeData } = useQuery({
    queryKey: ['employeeProfile'],
    queryFn: () => hrApi.getEmployees().then(res => {
      const emps = res?.data?.results || res?.data || [];
      return emps[0] || null;
    }),
    enabled: role === 'employee'
  });

  const planRank = (code) => {
    const normalizedCode = String(code || '').toLowerCase();
    if (normalizedCode === 'business') return 2;
    if (normalizedCode === 'pro') return 1;
    return 0;
  };

  // Update form data when user profile is loaded
  useEffect(() => {
    if (userProfile && userProfile.profile) {
      const profile = userProfile.profile;
      const emp = employeeData;
      const isEmp = role === 'employee';
      const firstName = profile.first_name || (isEmp && emp?.full_name ? emp.full_name.split(' ')[0] : '');
      const lastName = profile.last_name || (isEmp && emp?.full_name ? emp.full_name.split(' ').slice(1).join(' ') : '');
      const phone = (isEmp ? (emp?.personal_phone || profile.phone) : profile.phone) || '';
      const address = (isEmp ? (emp?.address || profile.business_address) : profile.business_address) || '';
      const bankName = (isEmp ? (emp?.bank_name || profile.bank_name) : profile.bank_name) || '';
      const bankAcc = (isEmp ? (emp?.bank_account_number || profile.bank_account_number) : profile.bank_account_number) || '';
      const bankIfsc = (isEmp ? (emp?.bank_ifsc || profile.bank_ifsc_code) : profile.bank_ifsc_code) || '';
      const holderName = (isEmp ? (emp?.account_holder_name || emp?.full_name) : '') || '';
      const upiId = (isEmp ? (emp?.upi_id || profile.bank_upi_id) : profile.bank_upi_id) || '';

      setFormData(prev => ({
        ...prev,
        first_name: firstName,
        last_name: lastName,
        email: profile.email || '',
        current_password: '',
        phone: phone,
        business_name: profile.business_name || '',
        business_address: address,
        gstin: profile.gstin || '',
        gst_status: profile.gst_status || '',
        auto_round_off: profile.auto_round_off !== false,
        business_type: profile.business_type || '',
        pan_number: profile.pan_number || '',
        trn: profile.trn || '',
        country: profile.country || 'IN',
        gem_id: profile.gem_id || '',
        dl_number: profile.dl_number || '',
        state: profile.state || '',
        city: profile.city || '',
        bank_name: bankName,
        bank_account_number: bankAcc,
        bank_ifsc_code: bankIfsc,
        account_holder_name: holderName,
        bank_branch: profile.bank_branch || '',
        bank_upi_id: upiId,
        emergency_contact_name: emp?.emergency_contact_name || '',
        emergency_contact_phone: emp?.emergency_contact_phone || '',
        bank_qr_code: profile.bank_qr_code || '',
        bank_accounts: normalizeAccounts(profile.bank_accounts, profile)
      }));
    }
  }, [userProfile, employeeData, role]);

  useEffect(() => {
    const currentCode = String(subscriptionData?.data?.plan?.code || userProfile?.profile?.plan_code || 'free').toLowerCase();
    const isFreeOrTrial = currentCode === 'free' || currentCode === 'starter';
    setSelectedTargetPlanCode(isFreeOrTrial ? 'pro' : currentCode);
    const currentCycle = String(subscriptionData?.data?.plan?.current_billing_cycle || 'yearly').toLowerCase();
    const validCycle = BILLING_CYCLE_OPTIONS.some((cycle) => cycle.value === currentCycle) ? currentCycle : 'yearly';
    const resolvedCycle = isFreeOrTrial ? 'yearly' : validCycle;
    setSelectedBillingCycle(resolvedCycle);
    setSelectedSubscriptionTier(resolvedCycle === 'half_yearly' ? 'growth' : 'pro_annual');
  }, [subscriptionData?.data?.plan?.code, subscriptionData?.data?.plan?.current_billing_cycle, userProfile?.profile?.plan_code]);

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: patchUserProfile,
    onSuccess: async (data) => {
      // Refetch the profile data to ensure we have the latest
      await queryClient.invalidateQueries(['userProfile']);
      await queryClient.refetchQueries(['userProfile']);
      
      toast.success('Profile updated successfully!');
      setIsEditing(false);
    },
    onError: (error) => {
      // Handle different types of errors
      if (error.response?.data) {
        const errorData = error.response.data;
        const fieldErrors = errorData?.errors && typeof errorData.errors === 'object'
          ? errorData.errors
          : (typeof errorData === 'object' && !errorData.detail && !errorData.message ? errorData : null);
        
        // Check for field-specific errors
        if (fieldErrors) {
          // Display field-specific errors
          Object.entries(fieldErrors).forEach(([field, messages]) => {
            if (Array.isArray(messages)) {
              messages.forEach(msg => toast.error(`${field}: ${msg}`));
            } else {
              toast.error(`${field}: ${messages}`);
            }
          });
        } else {
          // Display general error message
          const errorMessage = errorData.detail || 
                              errorData.message || 
                              'Failed to update profile';
          toast.error(errorMessage);
        }
      } else {
        toast.error('Network error. Please check your connection and try again.');
      }
    }
  });

  const { data: planQuoteData, isFetching: quoteLoading } = useQuery({
    queryKey: ['plan-change-quote', selectedTargetPlanCode, selectedBillingCycle],
    queryFn: () => getPlanChangeQuote(selectedTargetPlanCode, selectedBillingCycle),
    enabled: isAdmin && !!selectedTargetPlanCode,
    staleTime: 30_000,
  });

  const clearPaymentWatcher = () => {
    if (paymentWatchIntervalRef.current) {
      clearInterval(paymentWatchIntervalRef.current);
      paymentWatchIntervalRef.current = null;
    }
    if (paymentWatchTimeoutRef.current) {
      clearTimeout(paymentWatchTimeoutRef.current);
      paymentWatchTimeoutRef.current = null;
    }
  };

  const startBackgroundPaymentWatcher = (orderId) => {
    clearPaymentWatcher();

    const poll = async () => {
      try {
        const latest = await getLatestPaymentStatus();
        const latestData = latest?.data;
        if (!latestData || latestData.order_id !== orderId) {
          return;
        }

        const state = String(latestData.status || '').toLowerCase();
        if (state === 'success') {
          clearPaymentWatcher();
          toast.success('Payment confirmed. Refreshing your profile...');
          await queryClient.invalidateQueries(['subscription-entitlements']);
          await queryClient.invalidateQueries(['profile']);
          await queryClient.invalidateQueries(['userProfile']);
          await queryClient.invalidateQueries(['subscription-latest-payment-status']);
          window.location.reload();
          return;
        }

        if (state === 'failed') {
          clearPaymentWatcher();
          toast.error('Payment failed. Please retry.');
        }
      } catch (_err) {
        // Keep polling; transient failures should not break watcher.
      }
    };

    paymentWatchIntervalRef.current = setInterval(poll, 5000);
    paymentWatchTimeoutRef.current = setTimeout(() => {
      clearPaymentWatcher();
    }, 10 * 60 * 1000);

    poll();
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get('order_id');
    if (!orderId) {
      return undefined;
    }

    startBackgroundPaymentWatcher(orderId);

    // Clean URL to avoid repeated watcher startup on future renders.
    params.delete('order_id');
    const nextQuery = params.toString();
    const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);

    return () => {
      clearPaymentWatcher();
    };
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    // Format GSTIN to uppercase
    if (name === 'gstin' || name === 'pan_number' || name === 'bank_ifsc_code') {
      setFormData(prev => ({
        ...prev,
        [name]: value.toUpperCase()
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const profile = userProfile?.profile || {};
  const originalAccounts = normalizeAccounts(profile.bank_accounts, profile);
  const currentAccounts = formData.bank_accounts || [];
  const bankFieldsChanged = JSON.stringify(originalAccounts) !== JSON.stringify(currentAccounts);

  const handleBankAccountChange = (field, value) => {
    setFormData(prev => {
      const accounts = [...(prev.bank_accounts || [])];
      if (!accounts[activeBankIndex]) return prev;
      accounts[activeBankIndex] = {
        ...accounts[activeBankIndex],
        [field]: value
      };
      const defaultAcc = accounts.find(a => a.is_default) || accounts[0] || {};
      return {
        ...prev,
        bank_accounts: accounts,
        bank_name: defaultAcc.bank_name || '',
        bank_account_number: defaultAcc.account_number || '',
        bank_ifsc_code: defaultAcc.ifsc_code || '',
        bank_branch: defaultAcc.branch || '',
        bank_upi_id: defaultAcc.upi_id || '',
        bank_qr_code: defaultAcc.qr_code || '',
      };
    });
  };

  const handleSetDefaultAccount = (index) => {
    setFormData(prev => {
      const accounts = (prev.bank_accounts || []).map((acc, i) => ({
        ...acc,
        is_default: i === index
      }));
      const defaultAcc = accounts[index] || {};
      return {
        ...prev,
        bank_accounts: accounts,
        bank_name: defaultAcc.bank_name || '',
        bank_account_number: defaultAcc.account_number || '',
        bank_ifsc_code: defaultAcc.ifsc_code || '',
        bank_branch: defaultAcc.branch || '',
        bank_upi_id: defaultAcc.upi_id || '',
        bank_qr_code: defaultAcc.qr_code || '',
      };
    });
  };

  const handleAddAccount = () => {
    setFormData(prev => {
      const current = prev.bank_accounts || [];
      if (current.length >= 3) {
        toast.info('Maximum 3 bank accounts allowed');
        return prev;
      }
      const newAcc = {
        id: `bank_acc_${Date.now()}`,
        account_name: `Account ${current.length + 1}`,
        bank_name: '',
        account_number: '',
        ifsc_code: '',
        account_holder: prev.business_name || '',
        branch: '',
        upi_id: '',
        qr_code: '',
        is_default: current.length === 0,
      };
      setActiveBankIndex(current.length);
      return {
        ...prev,
        bank_accounts: [...current, newAcc]
      };
    });
  };

  const handleRemoveAccount = (indexToRemove) => {
    setFormData(prev => {
      const current = prev.bank_accounts || [];
      if (current.length <= 1) {
        toast.error('At least one bank account must remain');
        return prev;
      }
      const filtered = current.filter((_, i) => i !== indexToRemove);
      if (!filtered.some(a => a.is_default)) {
        filtered[0].is_default = true;
      }
      const nextIndex = Math.min(activeBankIndex, filtered.length - 1);
      setActiveBankIndex(nextIndex);
      const defaultAcc = filtered.find(a => a.is_default) || filtered[0] || {};
      return {
        ...prev,
        bank_accounts: filtered,
        bank_name: defaultAcc.bank_name || '',
        bank_account_number: defaultAcc.account_number || '',
        bank_ifsc_code: defaultAcc.ifsc_code || '',
        bank_branch: defaultAcc.branch || '',
        bank_upi_id: defaultAcc.upi_id || '',
        bank_qr_code: defaultAcc.qr_code || '',
      };
    });
  };

  const handleQrUploadForAccount = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (PNG, JPG, etc.)');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('QR code image size must be less than 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      handleBankAccountChange('qr_code', reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveQrForAccount = () => {
    handleBankAccountChange('qr_code', '');
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (role === 'employee') {
      try {
        if (employeeData?.id) {
          await hrApi.updateEmployee(employeeData.id, {
            personal_phone: formData.phone,
            address: formData.business_address,
            bank_name: formData.bank_name,
            bank_account_number: formData.bank_account_number,
            bank_ifsc: formData.bank_ifsc_code,
            account_holder_name: formData.account_holder_name,
            upi_id: formData.bank_upi_id,
            emergency_contact_name: formData.emergency_contact_name,
            emergency_contact_phone: formData.emergency_contact_phone,
          });
        }
        await patchUserProfile({
          first_name: formData.first_name,
          last_name: formData.last_name,
          phone: formData.phone,
        });
        toast.success("Profile and bank details updated successfully");
        setIsEditing(false);
        queryClient.invalidateQueries(['userProfile']);
        queryClient.invalidateQueries(['employeeProfile']);
      } catch (err) {
        toast.error(err.response?.data?.detail || "Failed to update profile");
      }
      return;
    }

    console.log('Submitting profile update...', formData);
    const originalEmail = String(profile.email || '').trim().toLowerCase();
    const updatedEmail = String(formData.email || '').trim().toLowerCase();
    const isEmailChanged = !!updatedEmail && updatedEmail !== originalEmail;

    if (isEmailChanged && !String(formData.current_password || '').trim()) {
      toast.error('Current password is required to change email');
      return;
    }

    if (formData.country === 'IN' && formData.gstin && formData.state) {
      const gstinPrefix = formData.gstin.trim().slice(0, 2);
      const stateCode = getGSTStateCode(formData.state);
      if (/^\d{2}$/.test(gstinPrefix) && stateCode && gstinPrefix !== stateCode) {
        toast.error(`GSTIN state prefix '${gstinPrefix}' does not match selected state '${formData.state}' (code ${stateCode}). Please correct before saving.`);
        return;
      }
    }

    const defaultAcc = (formData.bank_accounts || []).find(a => a.is_default) || (formData.bank_accounts || [])[0] || {};

    // Prepare data for submission
    const updateData = {
      first_name: formData.first_name,
      last_name: formData.last_name,
      email: formData.email,
      phone: formData.phone,
      business_name: formData.business_name,
      business_address: formData.business_address,
      country: formData.country,
      gstin: formData.gstin,
      ...(formData.country === 'IN' && formData.gst_status ? { gst_status: formData.gst_status } : {}),
      auto_round_off: formData.auto_round_off !== false,
      business_type: formData.business_type || null,
      pan_number: formData.pan_number,
      trn: formData.trn,
      gem_id: formData.gem_id,
      dl_number: formData.dl_number,
      state: formData.state,
      city: formData.city,
      bank_accounts: formData.bank_accounts,
      bank_name: defaultAcc.bank_name || '',
      bank_account_number: defaultAcc.account_number || '',
      bank_ifsc_code: defaultAcc.ifsc_code || '',
      bank_branch: defaultAcc.branch || '',
      bank_upi_id: defaultAcc.upi_id || '',
      bank_qr_code: defaultAcc.qr_code || ''
    };

    if (isEmailChanged) {
      updateData.current_password = formData.current_password;
    }

    updateProfileMutation.mutate(updateData);
  };

  const handleCancel = () => {
    setIsEditing(false);
    // Reset form data
    if (userProfile && userProfile.profile) {
      const p = userProfile.profile;
      const emp = employeeData;
      const isEmp = role === 'employee';
      const firstName = p.first_name || (isEmp && emp?.full_name ? emp.full_name.split(' ')[0] : '');
      const lastName = p.last_name || (isEmp && emp?.full_name ? emp.full_name.split(' ').slice(1).join(' ') : '');
      const phone = (isEmp ? (emp?.personal_phone || p.phone) : p.phone) || '';
      const address = (isEmp ? (emp?.address || p.business_address) : p.business_address) || '';
      const bankName = (isEmp ? (emp?.bank_name || p.bank_name) : p.bank_name) || '';
      const bankAcc = (isEmp ? (emp?.bank_account_number || p.bank_account_number) : p.bank_account_number) || '';
      const bankIfsc = (isEmp ? (emp?.bank_ifsc || p.bank_ifsc_code) : p.bank_ifsc_code) || '';
      const holderName = (isEmp ? (emp?.account_holder_name || emp?.full_name) : '') || '';
      const upiId = (isEmp ? (emp?.upi_id || p.bank_upi_id) : p.bank_upi_id) || '';

      setActiveBankIndex(0);
      setFormData({
        first_name: firstName,
        last_name: lastName,
        email: p.email || '',
        current_password: '',
        phone: phone,
        business_name: p.business_name || '',
        business_address: address,
        country: p.country || 'IN',
        gstin: p.gstin || '',
        gst_status: p.gst_status || '',
        auto_round_off: p.auto_round_off !== false,
        pan_number: p.pan_number || '',
        trn: p.trn || '',
        gem_id: p.gem_id || '',
        dl_number: p.dl_number || '',
        state: p.state || '',
        city: p.city || '',
        bank_name: bankName,
        bank_account_number: bankAcc,
        bank_ifsc_code: bankIfsc,
        account_holder_name: holderName,
        bank_branch: p.bank_branch || '',
        bank_upi_id: upiId,
        emergency_contact_name: emp?.emergency_contact_name || '',
        emergency_contact_phone: emp?.emergency_contact_phone || '',
        bank_qr_code: p.bank_qr_code || '',
        bank_accounts: normalizeAccounts(p.bank_accounts, p)
      });
    }
  };

  const handlePlanAction = async () => {
    const quote = planQuoteData?.data;
    if (!quote) {
      toast.error('Unable to load plan quote right now.');
      return;
    }

    if (quote.action === 'unsupported_paid_schedule' || quote.action === 'downgrade_not_allowed') {
      toast.info('Downgrades are not available from profile. Renew the current plan or upgrade instead.');
      return;
    }

    try {
      setIsPlanActionLoading(true);

      if (quote.payment_required) {
        const openCashfreeCheckout = async (order, allowRetry = true) => {
          if (!order.payment_session_id || !order.order_id) {
            throw new Error('Missing payment session details from server.');
          }

          const CashfreeConstructor = await loadCashfreeSdk();
          if (!CashfreeConstructor) {
            throw new Error('Cashfree checkout unavailable.');
          }

          const mode = String(order.cashfree_env || import.meta.env.VITE_CASHFREE_ENV || 'sandbox').toLowerCase() === 'production'
            ? 'production'
            : 'sandbox';
          const cashfree = CashfreeConstructor({ mode });

          try {
            await cashfree.checkout({
              paymentSessionId: order.payment_session_id,
              redirectTarget: '_modal',
            });
          } catch (checkoutError) {
            const code = String(checkoutError?.code || '').toLowerCase();
            const message = String(checkoutError?.message || '').toLowerCase();
            const isInvalidSession = code === 'payment_session_id_invalid' || message.includes('payment_session_id');

            if (allowRetry && isInvalidSession) {
              const freshOrderRes = await createPlanPaymentOrder(selectedTargetPlanCode, {
                billingCycle: selectedBillingCycle,
                forceNewOrder: true,
              });
              const freshOrder = freshOrderRes?.data || {};
              return openCashfreeCheckout(freshOrder, false);
            }

            throw checkoutError;
          }

          return order;
        };

        const orderRes = await createPlanPaymentOrder(selectedTargetPlanCode, { billingCycle: selectedBillingCycle });
        const order = orderRes?.data || {};
        const activeOrder = order.skip_checkout ? order : await openCashfreeCheckout(order, true);

        let confirmed = false;
        let lastStatus = '';

        for (let attempt = 0; attempt < 8; attempt += 1) {
          const confirmRes = await confirmPlanPayment(activeOrder.order_id);
          if (confirmRes?.success) {
            confirmed = true;
            break;
          }

          lastStatus = String(confirmRes?.data?.status || '').toLowerCase();
          if (lastStatus === 'failed') {
            throw new Error(confirmRes?.data?.message || 'Payment failed.');
          }

          await new Promise((resolve) => setTimeout(resolve, 3000));
        }

        if (!confirmed) {
          toast.info('Payment is still processing. We will auto-refresh this page once it is confirmed.');
          startBackgroundPaymentWatcher(activeOrder.order_id);
          await queryClient.invalidateQueries(['subscription-latest-payment-status']);
        } else {
          toast.success('Plan updated successfully. Refreshing your profile...');
          await queryClient.invalidateQueries(['subscription-entitlements']);
          await queryClient.invalidateQueries(['profile']);
          await queryClient.invalidateQueries(['userProfile']);
          await queryClient.invalidateQueries(['subscription-latest-payment-status']);
          window.location.reload();
          return;
        }
      } else {
        const scheduleRes = await schedulePlanChange(selectedTargetPlanCode, selectedBillingCycle);
        if (!scheduleRes?.success) {
          throw new Error('Unable to schedule plan change.');
        }
        toast.success(scheduleRes?.data?.message || 'Next plan has been scheduled.');
      }

      await queryClient.invalidateQueries(['subscription-entitlements']);
      await queryClient.invalidateQueries(['profile']);
      await queryClient.invalidateQueries(['userProfile']);
      await queryClient.invalidateQueries(['subscription-latest-payment-status']);
    } catch (actionError) {
      const msg = actionError?.response?.data?.error || actionError?.message || 'Plan change failed.';
      toast.error(msg);
    } finally {
      setIsPlanActionLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="page-bg">
        <div className="container mx-auto px-4 py-8 max-w-5xl space-y-6">
          <CardGridSkeleton count={3} columns="grid-cols-1 md:grid-cols-3" />
          <FormSkeleton fields={6} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-bg">
        <div className="container mx-auto px-4 py-8 max-w-2xl">
          <ErrorState
            title="Error Loading Profile"
            description={error.response?.data?.detail || 'Failed to load profile data'}
            onRetry={() => window.location.reload()}
          />
        </div>
      </div>
    );
  }

  const fullName = `${formData.first_name || ''} ${formData.last_name || ''}`.trim() || employeeData?.full_name || 'Your Name';
  const initials = fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'U';
  const memberDays = userProfile?.account_stats?.days_since_signup || 0;
  const trialDays = userProfile?.account_stats?.trial_days_remaining ?? '-';
  const totalInvoices = userProfile?.account_stats?.total_invoices ?? 0;
  const entitlementPlan = subscriptionData?.data?.plan || {};
  const entitlementPlanName = entitlementPlan?.name || userProfile?.profile?.plan_name || 'Starter';
  const entitlementPlanCode = String(entitlementPlan?.code || userProfile?.profile?.plan_code || 'starter').toLowerCase();
  const entitlementExpiry = entitlementPlan?.current_period_end ? new Date(entitlementPlan.current_period_end) : null;
  const hasEntitlementExpiry = entitlementExpiry && !Number.isNaN(entitlementExpiry.getTime());
  const isVipAccess = subscriptionData?.data?.is_vip || false;
  const isFreeOrStarter = entitlementPlanCode === 'free' || entitlementPlanCode === 'starter';
  const shouldShowPaidExpiry = hasEntitlementExpiry && !isFreeOrStarter && !isVipAccess;
  const expiryDaysLeft = hasEntitlementExpiry
    ? Math.ceil((entitlementExpiry.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
    : null;
  const quote = planQuoteData?.data;
  const latestPayment = latestPaymentStatusData?.data || null;
  const planCatalog = planCatalogData?.data || [];
  const currentPlanRank = planRank(entitlementPlanCode);
  const availablePlanOptions = planCatalog
    .map((plan) => ({
      code: String(plan.code || '').toLowerCase(),
      name: plan.name,
      monthlyPrice: plan.monthly_price,
      halfYearlyPrice: plan.half_yearly_price,
      yearlyPrice: plan.yearly_price,
      originalMonthlyPrice: plan.original_monthly_price,
      originalHalfYearlyPrice: plan.original_half_yearly_price,
      originalYearlyPrice: plan.original_yearly_price,
    }))
    .filter((plan) => planRank(plan.code) >= currentPlanRank)
    .sort((left, right) => planRank(left.code) - planRank(right.code));
  const selectedPlanOption = availablePlanOptions.find((plan) => plan.code === selectedTargetPlanCode) || availablePlanOptions.find((plan) => plan.code === 'pro');
  const selectedPlanIsPaid = selectedTargetPlanCode !== 'free' && selectedTargetPlanCode !== 'starter';
  const selectedCyclePrice = cyclePriceForPlan(selectedPlanOption, selectedBillingCycle);
  const selectedCycleOriginalPrice = originalCyclePriceForPlan(selectedPlanOption, selectedBillingCycle);
  const selectedCycleHasDiscount = Number(selectedCycleOriginalPrice || 0) > Number(selectedCyclePrice || 0);

  let planActionLabel = `Pay ₹${formatINR(selectedCyclePrice)} & Activate`;
  if (quote?.payment_required) {
    planActionLabel = `Pay ₹${formatINR(quote.amount)} & Activate`;
  } else if (quote?.action === 'unsupported_paid_schedule') {
    planActionLabel = 'Downgrade Not Available';
  }

  let expiryLabel = 'Not applicable';
  let expirySubLabel = 'Upgrade to Pro or Business for renewable billing.';
  if (isVipAccess) {
    expiryLabel = 'Lifetime';
    expirySubLabel = 'VIP access does not expire.';
  } else if (shouldShowPaidExpiry) {
    if (expiryDaysLeft < 0) {
      expiryLabel = 'Expired';
      expirySubLabel = `Expired on ${entitlementExpiry.toLocaleDateString()}`;
    } else {
      expiryLabel = `${expiryDaysLeft} day${expiryDaysLeft === 1 ? '' : 's'} left`;
      expirySubLabel = `Renews/expires on ${entitlementExpiry.toLocaleDateString()}`;
    }
  } else if (!isFreeOrStarter) {
    expiryLabel = 'Unavailable';
    expirySubLabel = 'Expiry date will appear once billing cycle is active.';
  }

  let profileExpiryBadge = null;
  if (isVipAccess) {
    profileExpiryBadge = 'Lifetime';
  } else if (shouldShowPaidExpiry) {
    profileExpiryBadge = expiryDaysLeft < 0
      ? 'Expired'
      : `${expiryDaysLeft}d left`;
  }

  const paymentStatusLabel = String(latestPayment?.status || '').toLowerCase();
  const paymentStatusTone = paymentStatusLabel === 'success'
    ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
    : paymentStatusLabel === 'failed'
      ? 'text-rose-300 border-rose-500/40 bg-rose-500/10'
      : 'text-amber-200 border-amber-500/40 bg-amber-500/10';

  const roleLabel = isAdmin
    ? (userProfile?.profile?.business_name || 'Business Owner')
    : (role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Team Member');

  const originalEmail = String(userProfile?.profile?.email || '').trim().toLowerCase();
  const updatedEmail = String(formData.email || '').trim().toLowerCase();
  const emailChanged = !!updatedEmail && updatedEmail !== originalEmail;

  return (
    <>
      <div className="page-bg relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-40">
          <div className="absolute -left-24 top-8 h-72 w-72 rounded-full bg-[var(--accent-primary)]/10 blur-3xl" />
          <div className="absolute right-0 top-52 h-96 w-96 rounded-full bg-[var(--accent-primary)]/10 blur-3xl" />
        </div>

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="space-y-6">
            {/* Compact Hero Header */}
            <section className="bento-card p-5 sm:p-6 md:p-7">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/15 border border-[var(--border-subtle)]">
                    <span className="text-xl sm:text-2xl font-semibold tracking-wide text-[var(--accent-primary)]">{initials}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--accent-primary)] font-semibold font-mono">Profile Workspace</p>
                      {isAdmin && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                          <ShieldCheckIcon className={`h-3.5 w-3.5 ${(userProfile?.profile?.plan_name || '').includes('Starter') ? 'text-amber-500' : 'text-emerald-500'}`} />
                          {entitlementPlanName}
                          {profileExpiryBadge ? ` · ${profileExpiryBadge}` : ''}
                        </span>
                      )}
                    </div>
                    <h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] truncate">{fullName}</h1>
                    <p className="mt-0.5 text-sm text-[var(--text-secondary)] truncate">{roleLabel}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
                  {isAdmin && userProfile?.setup_progress && !userProfile.setup_progress.profile_completed && (
                    <button
                      type="button"
                      onClick={() => setShowWizard(true)}
                      className="inline-flex items-center gap-2 rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[var(--accent-primary)] transition hover:bg-[var(--accent-primary)]/15 cursor-pointer"
                    >
                      <SparklesIcon className="h-4 w-4 shrink-0" />
                      <span>Setup {userProfile.setup_progress.completion_percentage}%</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsPasswordModalOpen(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-primary)] cursor-pointer"
                  >
                    <KeyIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" />
                    <span>Change Password</span>
                  </button>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        if (activeProfileTab === 'billing') {
                          setActiveProfileTab('account');
                        }
                        setIsEditing(true);
                      }}
                      className="btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl cursor-pointer"
                    >
                      <SparklesIcon className="h-4 w-4 shrink-0" />
                      <span>Edit Profile</span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Compact 4-Column KPI Strip (Admin Only) */}
            {isAdmin && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bento-card px-4 py-3.5 sm:px-5 sm:py-4">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Member Since</p>
                  <p className="mt-1 text-lg sm:text-xl font-bold text-[var(--text-primary)] font-mono font-tabular">{memberDays} days</p>
                </div>
                <div className="bento-card px-4 py-3.5 sm:px-5 sm:py-4">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Trial Status</p>
                  <p className="mt-1 text-lg sm:text-xl font-bold text-[var(--text-primary)] font-mono font-tabular">
                    {isVipAccess ? 'Lifetime' : `${trialDays} days left`}
                  </p>
                </div>
                <div className="bento-card px-4 py-3.5 sm:px-5 sm:py-4">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Plan Validity</p>
                  <p className="mt-1 text-lg sm:text-xl font-bold text-[var(--text-primary)] truncate" title={expirySubLabel}>
                    {expiryLabel}
                  </p>
                </div>
                <div className="bento-card px-4 py-3.5 sm:px-5 sm:py-4">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Invoices Generated</p>
                  <p className="mt-1 text-lg sm:text-xl font-bold text-[var(--text-primary)] font-mono font-tabular">{totalInvoices}</p>
                </div>
              </div>
            )}

            {/* Segmented Tab Navigation (Admin Only) */}
            {isAdmin && (
              <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveProfileTab('account')}
                  className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    activeProfileTab === 'account'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Account &amp; Business
                </button>
                <button
                  type="button"
                  onClick={() => setActiveProfileTab('bank')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    activeProfileTab === 'bank'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>Bank &amp; Payments</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--bg-primary)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                    {(formData.bank_accounts || []).length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveProfileTab('billing')}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    activeProfileTab === 'billing'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>Subscription &amp; Billing</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                    isVipAccess
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : shouldShowPaidExpiry && expiryDaysLeft >= 0
                        ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'bg-amber-500/15 text-amber-500'
                  }`}>
                    {isVipAccess ? 'VIP' : (profileExpiryBadge || 'Trial')}
                  </span>
                </button>
              </div>
            )}

            {/* Tab Content: Full Width */}
            <div className="space-y-6">
              <section className="space-y-6">
                {isAdmin && activeProfileTab === 'billing' && (
                  <div className="bento-card p-6 md:p-8 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)] font-mono">Subscription &amp; Billing</p>
                        <h2 className="mt-1 text-2xl font-semibold text-[var(--text-primary)] font-display">
                          {isVipAccess ? 'Lifetime VIP Access' : `${entitlementPlanName} Plan`}
                        </h2>
                        <p className="mt-1 text-sm text-[var(--text-muted)]">
                          {isVipAccess
                            ? 'Your account has Lifetime VIP access with all Cenvora ERP modules unlocked.'
                            : shouldShowPaidExpiry
                              ? `${expiryLabel} · ${expirySubLabel}`
                              : `14-day free trial (${trialDays} days left). Choose a cloud plan below or customize modules for your trade.`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                          isVipAccess
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                            : shouldShowPaidExpiry && expiryDaysLeft >= 0
                              ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]'
                              : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                        }`}>
                          <ShieldCheckIcon className="h-4 w-4" />
                          {isVipAccess ? 'Lifetime VIP' : (profileExpiryBadge || 'Trial Active')}
                        </span>
                      </div>
                    </div>

                    {latestPayment && (
                      <div className={`rounded-xl border px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-2 ${paymentStatusTone}`}>
                        <div>
                          <span className="font-semibold uppercase text-xs tracking-wider mr-2">Latest Payment: {latestPayment.status}</span>
                          <span className="opacity-90">
                            {latestPayment.plan_name} · ₹{formatINR(latestPayment.amount)} ({latestPayment.order_id})
                          </span>
                          {!!latestPayment.failure_reason && (
                            <span className="ml-2 text-xs opacity-80">— {latestPayment.failure_reason}</span>
                          )}
                        </div>
                        {!!latestPayment.created_at && (
                          <span className="text-xs opacity-75">{new Date(latestPayment.created_at).toLocaleDateString()}</span>
                        )}
                      </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                      {/* Card 1: Growth (6-Month Cloud Plan) */}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSubscriptionTier('growth');
                          setSelectedTargetPlanCode('pro');
                          setSelectedBillingCycle('half_yearly');
                        }}
                        className={`rounded-2xl border p-6 text-left transition-all flex flex-col justify-between cursor-pointer ${
                          selectedSubscriptionTier === 'growth'
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 hover:border-[var(--accent-primary)]/50'
                        }`}
                      >
                        <div>
                          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">6-Month Cloud Plan</div>
                          <h3 className="mt-1.5 text-xl font-bold text-[var(--text-primary)] font-display">Growth</h3>
                          <div className="mt-3 flex items-baseline gap-1">
                            <span className="text-3xl font-extrabold text-[var(--text-primary)] font-mono">₹2,500</span>
                            <span className="text-xs text-[var(--text-muted)]">/mo</span>
                          </div>
                          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                            Billed ₹{formatINR(cyclePriceForPlan(selectedPlanOption, 'half_yearly'))} every 6 months
                          </p>
                          <ul className="mt-4 space-y-2 text-xs text-[var(--text-muted)]">
                            <li className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> All core ERP &amp; GST modules</li>
                            <li className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> Unlimited invoices &amp; Tally XML</li>
                          </ul>
                        </div>
                      </button>

                      {/* Card 2: Pro Annual (Best Value) */}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSubscriptionTier('pro_annual');
                          setSelectedTargetPlanCode('pro');
                          setSelectedBillingCycle('yearly');
                        }}
                        className={`relative rounded-2xl border p-6 text-left transition-all flex flex-col justify-between cursor-pointer ${
                          selectedSubscriptionTier === 'pro_annual'
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 hover:border-[var(--accent-primary)]/50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-primary)]">Annual Cloud Plan</span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-primary)] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[var(--text-on-accent)]">
                              <SparklesIcon className="h-3 w-3" />
                              Save 20%
                            </span>
                          </div>
                          <h3 className="mt-1.5 text-xl font-bold text-[var(--text-primary)] font-display">Pro Annual</h3>
                          <div className="mt-3 flex items-baseline gap-1">
                            <span className="text-3xl font-extrabold text-[var(--text-primary)] font-mono">₹1,999</span>
                            <span className="text-xs text-[var(--text-muted)]">/mo</span>
                          </div>
                          <p className="mt-1.5 text-xs text-[var(--accent-primary)] font-medium">
                            Billed ₹{formatINR(cyclePriceForPlan(selectedPlanOption, 'yearly'))}/year (Save ₹6,012)
                          </p>
                          <ul className="mt-4 space-y-2 text-xs text-[var(--text-muted)]">
                            <li className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> Everything in Growth + Priority support</li>
                            <li className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> Data import &amp; onboarding help</li>
                          </ul>
                        </div>
                      </button>

                      {/* Card 3: Custom ERP */}
                      <button
                        type="button"
                        onClick={() => setSelectedSubscriptionTier('custom_erp')}
                        className={`rounded-2xl border p-6 text-left transition-all flex flex-col justify-between cursor-pointer ${
                          selectedSubscriptionTier === 'custom_erp'
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 ring-1 ring-[var(--accent-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 hover:border-[var(--accent-primary)]/50'
                        }`}
                      >
                        <div>
                          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Modular &amp; Tailored</div>
                          <h3 className="mt-1.5 text-xl font-bold text-[var(--text-primary)] font-display">Custom ERP</h3>
                          <div className="mt-3 text-3xl font-extrabold text-[var(--text-primary)] font-mono">Custom Quote</div>
                          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                            Don&apos;t need all modules, or need extra features built specifically for your trade?
                          </p>
                          <ul className="mt-4 space-y-2 text-xs text-[var(--text-muted)]">
                            <li className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> Pick only the modules you need</li>
                            <li className="flex items-center gap-2"><CheckIcon className="h-4 w-4 text-[var(--accent-primary)] shrink-0" /> Custom workflows &amp; white-label PDFs</li>
                          </ul>
                        </div>
                      </button>
                    </div>

                    {selectedSubscriptionTier === 'custom_erp' ? (
                      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                          <h4 className="text-sm font-semibold text-[var(--text-primary)]">Customize Cenvora to your exact workflow</h4>
                          <p className="mt-1 text-xs text-[var(--text-muted)]">
                            Talk to our team on WhatsApp to remove unused modules or scope custom features for your business.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          <a
                            href="https://wa.me/918456966867?text=Hi%20Cenvora%20Team%2C%20I%20am%20interested%20in%20a%20Custom%20ERP%20plan%20and%20would%20like%20to%20discuss%20modules%20and%20pricing%20for%20my%20business."
                            target="_blank"
                            rel="noreferrer"
                            className="btn-primary px-5 py-2.5 text-sm font-semibold rounded-xl inline-flex items-center justify-center"
                          >
                            Contact Sales on WhatsApp
                          </a>
                          <Link
                            to="/contact"
                            className="rounded-xl border border-[var(--border-subtle)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] transition-colors"
                          >
                            Contact Form
                          </Link>
                        </div>
                      </div>
                    ) : isVipAccess ? (
                      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
                        Your Lifetime VIP license is active and never expires. No subscription payment is required.
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                              {selectedSubscriptionTier === 'growth' ? 'Growth · 6 Months' : 'Pro Annual · 12 Months'}
                            </span>
                            {selectedCycleHasDiscount && (
                              <span className="text-xs text-[var(--text-muted)] line-through">₹{formatINR(selectedCycleOriginalPrice)}</span>
                            )}
                          </div>
                          <div className="text-xl font-bold text-[var(--text-primary)] font-mono">
                            {quoteLoading
                              ? 'Calculating quote...'
                              : `Payable: ₹${formatINR(quote?.amount ?? selectedCyclePrice)}`}
                          </div>
                          {Number(quote?.proration_credit || 0) > 0 && (
                            <p className="text-xs text-emerald-400">
                              Includes ₹{formatINR(quote.proration_credit)} proration credit from your current cycle.
                            </p>
                          )}
                          <p className="text-xs text-[var(--text-muted)]">
                            Exact amount · No extra GST · Instant activation via Cashfree
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handlePlanAction}
                          disabled={isPlanActionLoading || quoteLoading || !quote}
                          className="btn-primary px-6 py-3 text-sm font-semibold rounded-xl disabled:cursor-not-allowed disabled:opacity-60 shrink-0 cursor-pointer"
                        >
                          {isPlanActionLoading ? 'Processing...' : planActionLabel}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {(!isAdmin || activeProfileTab === 'account' || activeProfileTab === 'bank') && (
                <div className="bento-card p-6 md:p-8">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
                        {activeProfileTab === 'bank' ? 'Bank & Payment Accounts' : 'Account & Business Identity'}
                      </h2>
                      <p className="mt-1 text-sm text-[var(--text-muted)]">
                        {activeProfileTab === 'bank'
                          ? 'Manage bank accounts and UPI QR codes printed on your invoices.'
                          : 'Your personal credentials, GST registration, and registered business address.'}
                      </p>
                    </div>
                    {!isEditing && role !== 'employee' && (
                      <button
                        type="button"
                        onClick={() => setIsEditing(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50 transition-colors cursor-pointer"
                      >
                        <SparklesIcon className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                        Edit Details
                      </button>
                    )}
                  </div>

                  <form
                    id="profile-form"
                    onSubmit={(e) => {
                      // Only persist when the Save button is clicked — not on Select Enter/change
                      e.preventDefault();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') {
                        const isSubmitControl =
                          e.target.type === 'submit' ||
                          e.target.closest?.('button[type="submit"]');
                        if (!isSubmitControl) {
                          e.preventDefault();
                        }
                      }
                    }}
                    className="space-y-7"
                  >
                    {role !== 'employee' ? (
                      (!isEditing && (!isAdmin || activeProfileTab === 'account')) ? (
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                          {/* Left: Owner & Contact Summary */}
                          <div className="lg:col-span-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-5 sm:p-6 space-y-5">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)] font-mono">
                              <UserIcon className="h-4 w-4" />
                              <span>Owner &amp; Contact</span>
                            </div>
                            <div className="space-y-3.5 text-sm">
                              <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-2.5">
                                <span className="text-[var(--text-muted)]">Full Name</span>
                                <span className="font-medium text-[var(--text-primary)] text-right">{fullName}</span>
                              </div>
                              <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-2.5">
                                <span className="text-[var(--text-muted)]">Email</span>
                                <span className="font-medium text-[var(--text-primary)] truncate text-right">{formData.email || '—'}</span>
                              </div>
                              <div className="flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-2.5">
                                <span className="text-[var(--text-muted)]">Phone</span>
                                <span className="font-medium text-[var(--text-primary)] font-mono text-right">{formData.phone || '—'}</span>
                              </div>
                              <div className="flex items-center justify-between gap-4">
                                <span className="text-[var(--text-muted)]">Role</span>
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
                                  {isAdmin ? 'Business Owner' : (role || 'Member')}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Right: Business & Tax Summary */}
                          {isAdmin && (
                            <div className="lg:col-span-7 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/60 p-5 sm:p-6 space-y-5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent-primary)] font-mono">
                                  <BuildingOfficeIcon className="h-4 w-4" />
                                  <span>Business &amp; Tax Identity</span>
                                </div>
                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                  formData.gst_registration_status === 'registered'
                                    ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                                    : formData.gst_registration_status === 'composition'
                                      ? 'bg-amber-500/10 text-amber-500 border-amber-500/30'
                                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)]'
                                }`}>
                                  {formData.gst_registration_status === 'registered'
                                    ? 'GST Registered'
                                    : formData.gst_registration_status === 'composition'
                                      ? 'Composition Scheme'
                                      : 'GST Not Registered'}
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 text-sm">
                                <div className="border-b border-[var(--border-subtle)] pb-2.5">
                                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Business Name</p>
                                  <p className="mt-0.5 font-semibold text-[var(--text-primary)]">{formData.business_name || '—'}</p>
                                </div>
                                <div className="border-b border-[var(--border-subtle)] pb-2.5">
                                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Location</p>
                                  <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                                    {[formData.city, State.getStateByCodeAndCountry(formData.state, formData.country)?.name || formData.state, formData.country === 'AE' ? 'UAE' : 'India'].filter(Boolean).join(', ') || '—'}
                                  </p>
                                </div>
                                <div className="border-b border-[var(--border-subtle)] pb-2.5">
                                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">GSTIN / PAN</p>
                                  <p className="mt-0.5 font-mono text-xs sm:text-sm text-[var(--text-primary)]">
                                    {[formData.gstin, formData.pan_number].filter(Boolean).join(' · ') || 'Not added'}
                                  </p>
                                </div>
                                <div className="border-b border-[var(--border-subtle)] pb-2.5">
                                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Invoice Round-Off</p>
                                  <p className="mt-0.5 font-medium text-[var(--text-primary)]">
                                    {formData.default_round_off ? 'Nearest Rupee (Enabled)' : 'Exact Paise (Disabled)'}
                                  </p>
                                </div>
                                {(formData.gem_id || formData.dl_number) && (
                                  <div className="sm:col-span-2 border-b border-[var(--border-subtle)] pb-2.5">
                                    <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Licenses &amp; IDs</p>
                                    <p className="mt-0.5 font-mono text-xs text-[var(--text-primary)]">
                                      {[formData.gem_id && `GEM: ${formData.gem_id}`, formData.dl_number && `DL: ${formData.dl_number}`].filter(Boolean).join(' · ')}
                                    </p>
                                  </div>
                                )}
                                <div className="sm:col-span-2">
                                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">Registered Address</p>
                                  <p className="mt-0.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                                    {formData.business_address || 'No business address added yet.'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (!isAdmin || activeProfileTab === 'account') ? (
                      <>
                        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-5 md:p-6">
                      <h4 className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                        <UserIcon className="h-4 w-4" />
                        Personal Information
                      </h4>
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <input
                          type="text"
                          name="first_name"
                          value={formData.first_name}
                          onChange={handleInputChange}
                          disabled={!isEditing || updateProfileMutation.isPending}
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                          placeholder="First name"
                        />
                        <input
                          type="text"
                          name="last_name"
                          value={formData.last_name}
                          onChange={handleInputChange}
                          disabled={!isEditing || updateProfileMutation.isPending}
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                          placeholder="Last name"
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-5 md:p-6">
                      <h4 className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                        <EnvelopeIcon className="h-4 w-4" />
                        Contact Details
                      </h4>
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <input
                          type="email"
                          name="email"
                          value={formData.email}
                          onChange={handleInputChange}
                          disabled={!isEditing || updateProfileMutation.isPending}
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                          placeholder="name@example.com"
                        />
                        <input
                          type="tel"
                          name="phone"
                          value={formData.phone}
                          onChange={handleInputChange}
                          disabled={!isEditing || updateProfileMutation.isPending}
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                          placeholder="Phone number"
                        />
                      </div>
                      {isEditing && emailChanged && (
                        <div className="mt-4">
                          <label className="mb-2 block text-xs uppercase tracking-[0.16em] text-amber-500 font-semibold">
                            Confirm Current Password (required for email change)
                          </label>
                          <input
                            type="password"
                            name="current_password"
                            value={formData.current_password}
                            onChange={handleInputChange}
                            disabled={updateProfileMutation.isPending}
                            className="w-full rounded-xl border border-amber-500/50 bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-amber-500 focus:outline-none disabled:opacity-60"
                            placeholder="Enter current password"
                          />
                        </div>
                      )}
                      </div>
                      </>
                      ) : null
                    ) : (
                      !isEditing ? (
                        <div className="space-y-6">
                          {/* Employee Organization Details */}
                          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-6">
                            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                              <BuildingOfficeIcon className="h-5 w-5 text-[var(--accent-primary)]" />
                              Employee Information
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2">
                                <span className="text-[var(--text-muted)]">Employee Code</span>
                                <span className="text-[var(--text-primary)] font-medium font-mono">{employeeData?.employee_code || "—"}</span>
                              </div>
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2">
                                <span className="text-[var(--text-muted)]">Date of Joining</span>
                                <span className="text-[var(--text-primary)] font-medium">{employeeData?.date_of_joining || "—"}</span>
                              </div>
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2">
                                <span className="text-[var(--text-muted)]">Department</span>
                                <span className="text-[var(--text-primary)] font-medium">{employeeData?.department_name || "—"}</span>
                              </div>
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2">
                                <span className="text-[var(--text-muted)]">Designation</span>
                                <span className="text-[var(--text-primary)] font-medium">{employeeData?.designation_name || "—"}</span>
                              </div>
                              <div className="flex justify-between pb-2">
                                <span className="text-[var(--text-muted)]">Employment Type</span>
                                <span className="text-[var(--text-primary)] font-medium capitalize">{(employeeData?.employment_type || "—").replace('_', ' ')}</span>
                              </div>
                              <div className="flex justify-between pb-2">
                                <span className="text-[var(--text-muted)]">Work State (PT)</span>
                                <span className="text-[var(--text-primary)] font-medium">{employeeData?.work_state || "—"}</span>
                              </div>
                            </div>
                          </div>

                          {/* Contact Information */}
                          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-6">
                            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                              <PhoneIcon className="h-5 w-5 text-[var(--accent-primary)]" />
                              Contact Information
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2">
                                <span className="text-[var(--text-muted)]">Personal Phone</span>
                                <span className="text-[var(--text-primary)] font-medium">{formData.phone || "—"}</span>
                              </div>
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2">
                                <span className="text-[var(--text-muted)]">Email</span>
                                <span className="text-[var(--text-primary)] font-medium">{formData.email || "—"}</span>
                              </div>
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2 md:col-span-2">
                                <span className="text-[var(--text-muted)]">Residential Address</span>
                                <span className="text-[var(--text-primary)] font-medium">{formData.business_address || "—"}</span>
                              </div>
                              <div className="flex justify-between pb-2">
                                <span className="text-[var(--text-muted)]">Emergency Contact</span>
                                <span className="text-[var(--text-primary)] font-medium">{formData.emergency_contact_name || employeeData?.emergency_contact_name || "—"}</span>
                              </div>
                              <div className="flex justify-between pb-2">
                                <span className="text-[var(--text-muted)]">Emergency Phone</span>
                                <span className="text-[var(--text-primary)] font-medium">{formData.emergency_contact_phone || employeeData?.emergency_contact_phone || "—"}</span>
                              </div>
                            </div>
                          </div>

                          {/* Bank Details */}
                          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-6">
                            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                              <BuildingLibraryIcon className="h-5 w-5 text-[var(--accent-primary)]" />
                              Bank & Salary Account Details
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2">
                                <span className="text-[var(--text-muted)]">Bank Name</span>
                                <span className="text-[var(--text-primary)] font-medium">{formData.bank_name || "—"}</span>
                              </div>
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2">
                                <span className="text-[var(--text-muted)]">Account Number</span>
                                <span className="text-[var(--text-primary)] font-mono font-medium">
                                  {formData.bank_account_number ? `•••• •••• ${formData.bank_account_number.slice(-4)}` : "—"}
                                </span>
                              </div>
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2">
                                <span className="text-[var(--text-muted)]">IFSC Code</span>
                                <span className="text-[var(--text-primary)] font-mono font-medium">{formData.bank_ifsc_code || "—"}</span>
                              </div>
                              <div className="flex justify-between border-b border-[var(--border-subtle)] pb-2">
                                <span className="text-[var(--text-muted)]">Account Holder</span>
                                <span className="text-[var(--text-primary)] font-medium">{formData.account_holder_name || fullName}</span>
                              </div>
                              <div className="flex justify-between pb-2">
                                <span className="text-[var(--text-muted)]">UPI ID</span>
                                <span className="text-[var(--text-primary)] font-medium">{formData.bank_upi_id || "—"}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-6">
                          {/* Contact Information Edit */}
                          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-6">
                            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                              <PhoneIcon className="h-5 w-5 text-[var(--accent-primary)]" />
                              Edit Contact Information
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Personal Phone</label>
                                <input
                                  type="tel"
                                  name="phone"
                                  value={formData.phone}
                                  onChange={handleInputChange}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none text-sm"
                                  placeholder="10-digit mobile number"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Email (Read Only)</label>
                                <input
                                  type="email"
                                  value={formData.email}
                                  disabled
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[var(--text-muted)] text-sm opacity-60 cursor-not-allowed"
                                />
                              </div>
                              <div className="md:col-span-2">
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Residential Address</label>
                                <textarea
                                  name="business_address"
                                  value={formData.business_address}
                                  onChange={handleInputChange}
                                  rows={2}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none text-sm resize-none"
                                  placeholder="Enter residential address"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Emergency Contact Name</label>
                                <input
                                  type="text"
                                  name="emergency_contact_name"
                                  value={formData.emergency_contact_name || ''}
                                  onChange={handleInputChange}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none text-sm"
                                  placeholder="e.g. Ramesh Kumar"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Emergency Contact Phone</label>
                                <input
                                  type="tel"
                                  name="emergency_contact_phone"
                                  value={formData.emergency_contact_phone || ''}
                                  onChange={handleInputChange}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none text-sm"
                                  placeholder="Emergency phone"
                                />
                              </div>
                            </div>
                          </div>

                          {/* Bank Details Edit */}
                          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-6">
                            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                              <BuildingLibraryIcon className="h-5 w-5 text-[var(--accent-primary)]" />
                              Edit Bank & Salary Account Details
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Bank Name</label>
                                <input
                                  type="text"
                                  name="bank_name"
                                  value={formData.bank_name || ''}
                                  onChange={handleInputChange}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none text-sm"
                                  placeholder="e.g. State Bank of India"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Account Number</label>
                                <input
                                  type="text"
                                  name="bank_account_number"
                                  value={formData.bank_account_number || ''}
                                  onChange={handleInputChange}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none text-sm font-mono"
                                  placeholder="Account number"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">IFSC Code</label>
                                <input
                                  type="text"
                                  name="bank_ifsc_code"
                                  value={formData.bank_ifsc_code || ''}
                                  onChange={(e) => setFormData(prev => ({ ...prev, bank_ifsc_code: e.target.value.toUpperCase() }))}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none text-sm font-mono uppercase"
                                  placeholder="e.g. SBIN0001234"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">Account Holder Name</label>
                                <input
                                  type="text"
                                  name="account_holder_name"
                                  value={formData.account_holder_name || ''}
                                  onChange={handleInputChange}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none text-sm"
                                  placeholder="Name as per bank passbook"
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">UPI ID (Optional)</label>
                                <input
                                  type="text"
                                  name="bank_upi_id"
                                  value={formData.bank_upi_id || ''}
                                  onChange={handleInputChange}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none text-sm"
                                  placeholder="username@bank"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    )}

                    {isAdmin && isEditing && activeProfileTab === 'account' && (
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-5 md:p-6">
                      <h4 className="mb-4 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                        <BuildingOfficeIcon className="h-4 w-4" />
                        Business Information
                      </h4>
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <input
                          type="text"
                          name="business_name"
                          value={formData.business_name}
                          onChange={handleInputChange}
                          disabled={!isEditing || updateProfileMutation.isPending}
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                          placeholder="Business name"
                        />
                        <div className="space-y-1.5">
                          <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1">Country</label>
                          <Select
                            options={[
                              { value: 'IN', label: 'India' },
                              { value: 'AE', label: 'United Arab Emirates' }
                            ]}
                            value={{ value: formData.country, label: formData.country === 'AE' ? 'United Arab Emirates' : 'India' }}
                            onChange={(option) => setFormData(prev => ({ ...prev, country: option.value, state: '', city: '' }))}
                            isDisabled={!isEditing || updateProfileMutation.isPending}
                            styles={customSelectStyles}
                            placeholder="Select Country"
                            menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                            menuPosition="fixed"
                          />
                        </div>

                        {/* Company-wide round-off (users.auto_round_off, #333/#335) */}
                        <label className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-primary)]">
                          <input
                            type="checkbox"
                            name="auto_round_off"
                            checked={formData.auto_round_off !== false}
                            onChange={(e) => setFormData((prev) => ({ ...prev, auto_round_off: e.target.checked }))}
                            disabled={!isEditing || updateProfileMutation.isPending}
                            className="mt-0.5 h-4 w-4"
                          />
                          <span>
                            <span className="font-medium">Round off invoice totals to the nearest rupee</span>
                            <span className="block text-xs text-[var(--text-muted)]">Applies to new invoices by default. You can still revert round off on a single invoice.</span>
                          </span>
                        </label>
                        {formData.country === 'IN' && (
                          <>
                            {/* UAT P1 #13 rework (Rudra CA): company GST status */}
                            <select
                              name="gst_status"
                              value={formData.gst_status || ''}
                              onChange={handleInputChange}
                              disabled={!isEditing || updateProfileMutation.isPending}
                              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                              aria-label="GST status"
                            >
                              <option value="" disabled>GST status</option>
                              {GST_STATUS_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>{`GST status: ${o.label}`}</option>
                              ))}
                            </select>
                            {formData.gst_status === 'unregistered' && (
                              <p className="text-xs text-[var(--text-muted)]">Not registered: no GSTIN, documents are titled "Invoice" and no GST is charged.</p>
                            )}
                            {formData.gst_status === 'composition' && (
                              <p className="text-xs text-[var(--text-muted)]">Composition: documents are a "Bill of Supply" and no GST is charged.</p>
                            )}
                            <input
                              type="text"
                              name="gstin"
                              value={formData.gstin}
                              onChange={handleInputChange}
                              disabled={!isEditing || updateProfileMutation.isPending}
                              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                              placeholder="GSTIN (optional)"
                              maxLength={15}
                            />
                            {formData.country === 'IN' && formData.gstin && formData.state && (() => {
                              const gstinPrefix = formData.gstin.trim().slice(0, 2);
                              const stateCode = getGSTStateCode(formData.state);
                              if (/^\d{2}$/.test(gstinPrefix) && stateCode && gstinPrefix !== stateCode) {
                                return (
                                  <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-500 text-xs flex items-start gap-2">
                                    <ExclamationTriangleIcon className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                                    <span>
                                      Warning: GSTIN starts with state code &apos;{gstinPrefix}&apos;, which does not match your selected state &apos;{formData.state}&apos; (code {stateCode}).
                                    </span>
                                  </div>
                                );
                              }
                              return null;
                            })()}
                            <input
                              type="text"
                              name="pan_number"
                              value={formData.pan_number}
                              onChange={handleInputChange}
                              disabled={!isEditing || updateProfileMutation.isPending}
                              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60 uppercase"
                              placeholder="Business PAN (e.g. ABCDE1234F)"
                              maxLength={10}
                            />
                            <label className="block">
                              <span className="block text-xs text-[var(--text-muted)] mb-1">Business type (sets the GST registration threshold)</span>
                              <select
                                name="business_type"
                                value={formData.business_type || ''}
                                onChange={handleInputChange}
                                disabled={!isEditing || updateProfileMutation.isPending}
                                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                              >
                                <option value="">Not set (conservative ₹20L threshold)</option>
                                <option value="goods_only">Goods only</option>
                                <option value="services">Services</option>
                                <option value="mixed">Goods and services</option>
                              </select>
                            </label>
                          </>
                        )}
                        {formData.country === 'AE' && (
                          <input
                            type="text"
                            name="trn"
                            value={formData.trn}
                            onChange={handleInputChange}
                            disabled={!isEditing || updateProfileMutation.isPending}
                            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                            placeholder="TRN (15-digit)"
                            maxLength={15}
                          />
                        )}

                        <input
                          type="text"
                          name="gem_id"
                          value={formData.gem_id}
                          onChange={handleInputChange}
                          disabled={!isEditing || updateProfileMutation.isPending}
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                          placeholder="GEM ID"
                        />
                        <input
                          type="text"
                          name="dl_number"
                          value={formData.dl_number}
                          onChange={handleInputChange}
                          disabled={!isEditing || updateProfileMutation.isPending}
                          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                          placeholder="DL Number"
                        />
                        
                        {formData.country && (
                          <div className="space-y-1.5">
                            <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1">State</label>
                            <Select
                              options={State.getStatesOfCountry(formData.country).map(state => ({ value: state.isoCode, label: state.name }))}
                              value={formData.state ? { value: formData.state, label: State.getStateByCodeAndCountry(formData.state, formData.country)?.name || formData.state } : null}
                              onChange={(option) => {
                                // Local form state only — persisted via Save Changes
                                setFormData(prev => ({ ...prev, state: option?.value || '', city: '' }));
                              }}
                              isDisabled={!isEditing || updateProfileMutation.isPending}
                              styles={customSelectStyles}
                              placeholder="Select State"
                              menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                              menuPosition="fixed"
                            />
                          </div>
                        )}
                        {formData.country && (
                          <div className="space-y-1.5">
                            <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1">City</label>
                            <Select
                              options={City.getCitiesOfState(formData.country, formData.state).map(c => ({ value: c.name, label: c.name }))}
                              value={formData.city ? { value: formData.city, label: formData.city } : null}
                              onChange={(option) => setFormData(prev => ({ ...prev, city: option.value }))}
                              isDisabled={!isEditing || !formData.state || updateProfileMutation.isPending}
                              styles={customSelectStyles}
                              placeholder="Select City"
                              menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                              menuPosition="fixed"
                            />
                          </div>
                        )}
                      </div>
                      <textarea
                        name="business_address"
                        value={formData.business_address}
                        onChange={handleInputChange}
                        disabled={!isEditing || updateProfileMutation.isPending}
                        rows={4}
                        className="mt-4 w-full resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                        placeholder="Business address"
                      />
                    </div>
                    )}

                    {isAdmin && activeProfileTab === 'bank' && (
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 p-5 md:p-6">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent-primary)]">
                            <BuildingLibraryIcon className="h-4 w-4" />
                            Bank & Payment Details
                          </h4>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            Manage up to 3 bank accounts. Choose which account to print per bill in the preview format.
                          </p>
                        </div>
                        {isEditing && (formData.bank_accounts || []).length < 3 && (
                          <button
                            type="button"
                            onClick={handleAddAccount}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 text-xs font-medium transition-colors"
                          >
                            <span>+ Add Bank Account ({(formData.bank_accounts || []).length}/3)</span>
                          </button>
                        )}
                      </div>

                      {/* Bank Account Selection Tabs */}
                      <div className="flex items-center gap-2 mb-5 overflow-x-auto pb-1 border-b border-[var(--border-subtle)]">
                        {(formData.bank_accounts || []).map((acc, idx) => (
                          <button
                            key={acc.id || idx}
                            type="button"
                            onClick={() => setActiveBankIndex(idx)}
                            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
                              activeBankIndex === idx
                                ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] border border-[var(--accent-primary)]/50 shadow-sm font-semibold'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                            }`}
                          >
                            <span>{acc.account_name || `Account ${idx + 1}`}</span>
                            {acc.is_default && (
                              <span className="px-1.5 py-0.5 rounded text-xs font-semibold bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] border border-[var(--accent-primary)]/30">
                                Default
                              </span>
                            )}
                          </button>
                        ))}
                      </div>

                      {/* Active Account Details */}
                      {(() => {
                        const currentAcc = (formData.bank_accounts || [])[activeBankIndex] || {};
                        return (
                          <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-surface)] p-3 rounded-xl border border-[var(--border-subtle)]">
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-[var(--text-muted)] uppercase tracking-wider font-semibold">Account #{activeBankIndex + 1}:</span>
                                <span className="text-sm font-bold text-[var(--text-primary)]">{currentAcc.account_name || `Account ${activeBankIndex + 1}`}</span>
                                {currentAcc.is_default ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                                    ✓ Primary Default
                                  </span>
                                ) : (
                                  isEditing && (
                                    <button
                                      type="button"
                                      onClick={() => handleSetDefaultAccount(activeBankIndex)}
                                      className="text-xs text-[var(--accent-primary)] hover:underline font-medium"
                                    >
                                      Make Default
                                    </button>
                                  )
                                )}
                              </div>
                              {isEditing && (formData.bank_accounts || []).length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveAccount(activeBankIndex)}
                                  className="text-xs text-rose-500 hover:text-rose-600 font-medium px-2.5 py-1 rounded-lg border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 transition-colors"
                                >
                                  Remove Account
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                              <div>
                                <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1 mb-1 block">Account Label / Nickname</label>
                                <input
                                  type="text"
                                  value={currentAcc.account_name || ''}
                                  onChange={(e) => handleBankAccountChange('account_name', e.target.value)}
                                  disabled={!isEditing || updateProfileMutation.isPending}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                                  placeholder="e.g. Primary Account, Current A/C, GST Account"
                                />
                              </div>

                              <div>
                                <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1 mb-1 block">Account Holder Name</label>
                                <input
                                  type="text"
                                  value={currentAcc.account_holder || ''}
                                  onChange={(e) => handleBankAccountChange('account_holder', e.target.value)}
                                  disabled={!isEditing || updateProfileMutation.isPending}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                                  placeholder="e.g. Acme Enterprises Pvt Ltd"
                                />
                              </div>

                              <div>
                                <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1 mb-1 block">Bank Name</label>
                                <input
                                  type="text"
                                  value={currentAcc.bank_name || ''}
                                  onChange={(e) => handleBankAccountChange('bank_name', e.target.value)}
                                  disabled={!isEditing || updateProfileMutation.isPending}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                                  placeholder="e.g. HDFC Bank, State Bank of India"
                                />
                              </div>

                              <div>
                                <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1 mb-1 block">Account Number</label>
                                <input
                                  type="text"
                                  value={currentAcc.account_number || ''}
                                  onChange={(e) => handleBankAccountChange('account_number', e.target.value)}
                                  disabled={!isEditing || updateProfileMutation.isPending}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60 font-mono"
                                  placeholder="e.g. 50100234567890"
                                />
                              </div>

                              <div>
                                <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1 mb-1 block">IFSC Code</label>
                                <input
                                  type="text"
                                  value={currentAcc.ifsc_code || ''}
                                  onChange={(e) => handleBankAccountChange('ifsc_code', e.target.value.toUpperCase())}
                                  disabled={!isEditing || updateProfileMutation.isPending}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60 uppercase font-mono"
                                  placeholder="e.g. HDFC0001234"
                                  maxLength={11}
                                />
                              </div>

                              <div>
                                <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1 mb-1 block">Branch Name</label>
                                <input
                                  type="text"
                                  value={currentAcc.branch || ''}
                                  onChange={(e) => handleBankAccountChange('branch', e.target.value)}
                                  disabled={!isEditing || updateProfileMutation.isPending}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                                  placeholder="e.g. Indiranagar, Bangalore"
                                />
                              </div>

                              <div>
                                <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1 mb-1 block">UPI ID / VPA (Optional)</label>
                                <input
                                  type="text"
                                  value={currentAcc.upi_id || ''}
                                  onChange={(e) => handleBankAccountChange('upi_id', e.target.value)}
                                  disabled={!isEditing || updateProfileMutation.isPending}
                                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none disabled:opacity-60"
                                  placeholder="e.g. business@okaxis"
                                />
                              </div>

                              {/* Payment QR Code Upload */}
                              <div>
                                <label className="text-xs uppercase tracking-wider text-[var(--text-muted)] ml-1 mb-1 block">Payment QR Code (Optional)</label>
                                <div className="flex items-center gap-3">
                                  {currentAcc.qr_code ? (
                                    <div className="relative group flex-shrink-0">
                                      <img
                                        src={currentAcc.qr_code}
                                        alt="Payment QR"
                                        className="w-16 h-16 rounded-xl border border-[var(--border-subtle)] object-contain bg-white p-1 shadow-md"
                                      />
                                      {isEditing && (
                                        <button
                                          type="button"
                                          onClick={handleRemoveQrForAccount}
                                          className="absolute -top-1.5 -right-1.5 bg-[var(--status-danger-fill)] text-[var(--status-danger-on-fill)] rounded-full p-1 hover:brightness-110 shadow-md transition-colors"
                                          title="Remove QR Code"
                                        >
                                          <XMarkIcon className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  ) : null}
                                  {isEditing && (
                                    <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)] hover:border-[var(--accent-primary)] hover:text-[var(--text-primary)] transition-all">
                                      <QrCodeIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                                      <span>{currentAcc.qr_code ? 'Change QR Image' : 'Upload QR Image (PNG/JPG)'}</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleQrUploadForAccount}
                                        className="hidden"
                                        disabled={updateProfileMutation.isPending}
                                      />
                                    </label>
                                  )}
                                  {!isEditing && !currentAcc.qr_code && (
                                    <span className="text-xs text-[var(--text-muted)] italic">No QR code uploaded</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                    </div>
                    )}

                    {isEditing && (
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-6">
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => setActiveProfileTab(activeProfileTab === 'bank' ? 'account' : 'bank')}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-2.5 text-xs sm:text-sm font-medium text-[var(--accent-primary)] hover:border-[var(--accent-primary)]/50 transition-colors cursor-pointer"
                          >
                            {activeProfileTab === 'bank' ? '← Edit Account & Business' : 'Edit Bank & Payments →'}
                          </button>
                        ) : <span />}
                        <div className="flex flex-wrap items-center gap-3 ml-auto">
                          <button
                            type="button"
                            onClick={handleCancel}
                            className="rounded-xl border border-[var(--border-subtle)] px-5 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-primary)] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleSubmit}
                            disabled={updateProfileMutation.isPending}
                            className="btn-primary px-5 py-2.5 text-sm font-semibold rounded-xl disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                          >
                            {updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
                          </button>
                        </div>
                      </div>
                    )}
                  </form>
                </div>
                )}
              </section>
            </div>
          </div>
        </div>
        
        {/* Password Modal */}
        <ChangePasswordModal 
          isOpen={isPasswordModalOpen} 
          onClose={() => setIsPasswordModalOpen(false)} 
        />

        {/* Onboarding Wizard Modal */}
        {showWizard && userProfile?.profile && (
          <OnboardingWizard 
            profile={userProfile.profile} 
            onClose={() => {
              setShowWizard(false);
              queryClient.invalidateQueries(['userProfile']);
            }} 
          />
        )}
      </div>
    </>
  );
};

export default Profile;
