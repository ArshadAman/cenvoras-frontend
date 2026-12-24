import React, { createContext, useContext, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { crmApi } from '../api/crm';

export const DEFAULT_TERMINOLOGY = {
  leads: 'Leads',
  contacts: 'Contacts',
  accounts: 'Companies',
  deals: 'Deals',
  quotes: 'Quotes',
  invoices: 'Invoices',
  tasks: 'Tasks',
};

const CrmTerminologyContext = createContext({
  labels: DEFAULT_TERMINOLOGY,
  t: (key, fallback) => fallback || DEFAULT_TERMINOLOGY[key] || key,
  isLoading: false,
});

export function CrmTerminologyProvider({ children }) {
  const settingsQuery = useQuery({
    queryKey: ['crm', 'settings'],
    queryFn: crmApi.getSettings,
    staleTime: 60_000,
    retry: false,
  });

  const value = useMemo(() => {
    const raw = settingsQuery.data?.terminology_labels || {};
    const labels = { ...DEFAULT_TERMINOLOGY, ...raw };
    return {
      labels,
      t: (key, fallback) => labels[key] || fallback || DEFAULT_TERMINOLOGY[key] || key,
      isLoading: settingsQuery.isLoading,
    };
  }, [settingsQuery.data?.terminology_labels, settingsQuery.isLoading]);

  return (
    <CrmTerminologyContext.Provider value={value}>
      {children}
    </CrmTerminologyContext.Provider>
  );
}

export function useCrmTerminology() {
  return useContext(CrmTerminologyContext);
}
