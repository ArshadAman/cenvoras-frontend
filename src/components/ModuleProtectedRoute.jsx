import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getUserProfile } from '../api/users';
import { leadOpsApi } from '../api/leadOps';
import { getUserRole } from '../utils/auth';
import { canAccessModule } from '../utils/modulePermissions';
import AccessDeniedRedirect from './AccessDeniedRedirect';

export default function ModuleProtectedRoute({
  moduleKey,
  allowEmployeeCoordinator = false,
  children,
}) {
  const role = getUserRole();

  const { data: profileData, isLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: getUserProfile,
    enabled: !!role && role !== 'admin' && role !== 'employee',
    staleTime: 60_000,
  });

  const { data: myLeadOpsData, isLoading: leadOpsLoading } = useQuery({
    queryKey: ['my-lead-ops'],
    queryFn: () => leadOpsApi.getMyLeadOps().then((res) => res.data),
    enabled: role === 'employee' && allowEmployeeCoordinator,
    staleTime: 60_000,
    retry: false,
  });

  if (role === 'admin') {
    return children;
  }

  if (role === 'employee') {
    if (!allowEmployeeCoordinator) {
      return <AccessDeniedRedirect to="/employee/portal" />;
    }
    if (leadOpsLoading) {
      return null;
    }
    if (myLeadOpsData?.is_coordinator) {
      return children;
    }
    return <AccessDeniedRedirect to="/employee/portal" />;
  }

  if (isLoading) {
    return null;
  }

  if (!canAccessModule(role, profileData?.profile?.permissions, moduleKey)) {
    return <AccessDeniedRedirect />;
  }

  return children;
}
