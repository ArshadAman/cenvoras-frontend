import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { toast } from 'react-toastify';
import {
  ArrowLeftIcon,
  ArrowPathIcon,
  BuildingOffice2Icon,
  CheckCircleIcon,
  KeyIcon,
  PencilSquareIcon,
  PlusIcon,
  ShieldCheckIcon,
  TrashIcon,
  UserGroupIcon,
  UserPlusIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { leadOpsApi } from '../../api/leadOps';
import { getTeamMembers } from '../../api/team';
import { getUserProfile } from '../../api/users';
import EmployeeFormModal from '../hr/EmployeeFormModal';
import ResetPasswordModal from '../../components/hr/ResetPasswordModal';
import { CardGridSkeleton } from '../../components/common/Skeletons';
import EmptyState from '../../components/common/EmptyState';
import { AppleModal, DoubleBezelCard, EyebrowTag, PillCtaButton } from './LeadOpsShared';
import { LEAD_OPS_SPRING } from '../../utils/motion';

const unwrapList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
};

export default function EmployeeGroups() {
  const queryClient = useQueryClient();
  const prefersReduced = useReducedMotion();
  const [togglingDeptId, setTogglingDeptId] = useState(null);
  const [loginEmailPromptFor, setLoginEmailPromptFor] = useState(null);
  const [loginEmailInput, setLoginEmailInput] = useState('');
  const [resetPwEmployee, setResetPwEmployee] = useState(null);

  const [showGroupModal, setShowGroupModal] = useState(false);
  const [editingGroup, setEditingGroup] = useState(null);
  const [groupForm, setGroupForm] = useState({
    name: '',
    department: '',
    manager: '',
    coordinator: '',
    members: [],
    description: '',
    is_active: true,
  });

  // Inline HRMS states
  const [showDeptForm, setShowDeptForm] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptLeadOps, setNewDeptLeadOps] = useState(true);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [creatingLoginFor, setCreatingLoginFor] = useState(null);

  const { data: groupsRaw, isLoading: groupsLoading } = useQuery({
    queryKey: ['lead-ops-groups'],
    queryFn: () => leadOpsApi.getGroups().then((r) => r.data),
  });

  const { data: departmentsRaw, isLoading: deptsLoading } = useQuery({
    queryKey: ['hr-departments'],
    queryFn: () => leadOpsApi.getDepartments().then((r) => r.data),
  });

  const { data: employeesRaw, isLoading: empsLoading } = useQuery({
    queryKey: ['hr-employees'],
    queryFn: () => leadOpsApi.getEmployees({ page_size: 200 }).then((r) => r.data),
  });

  const { data: teamRaw } = useQuery({
    queryKey: ['team-members'],
    queryFn: () => getTeamMembers().catch(() => []),
  });

  const { data: profileData } = useQuery({
    queryKey: ['profile'],
    queryFn: getUserProfile,
  });

  const groups = useMemo(() => unwrapList(groupsRaw), [groupsRaw]);
  const departments = useMemo(() => unwrapList(departmentsRaw), [departmentsRaw]);
  const employees = useMemo(() => unwrapList(employeesRaw), [employeesRaw]);

  const managerUsers = useMemo(() => {
    const team = unwrapList(teamRaw);
    const list = [...team];
    const currentUser = profileData?.user || profileData?.profile?.user;
    if (currentUser?.id && !list.some((u) => String(u.id) === String(currentUser.id))) {
      list.unshift({
        id: currentUser.id,
        email: currentUser.email,
        first_name: currentUser.first_name || currentUser.username || 'Current',
        last_name: currentUser.last_name || 'Admin',
        role: currentUser.role || 'admin',
      });
    }
    const rank = { admin: 0, manager: 1, hr: 2, employee: 3 };
    return list
      .filter((u) => !['salesman', 'accountant'].includes((u.role || '').toLowerCase()))
      .sort((a, b) => (rank[(a.role || '').toLowerCase()] ?? 9) - (rank[(b.role || '').toLowerCase()] ?? 9));
  }, [teamRaw, profileData]);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status === 'active'),
    [employees]
  );

  const eligibleEmployees = useMemo(
    () => activeEmployees.filter((e) => Boolean(e.user)),
    [activeEmployees]
  );

  const employeesMissingLogin = useMemo(
    () => activeEmployees.filter((e) => !e.user),
    [activeEmployees]
  );

  const saveGroupMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      id ? leadOpsApi.updateGroup(id, payload) : leadOpsApi.createGroup(payload),
    onSuccess: () => {
      toast.success(editingGroup ? 'Employee group updated' : 'Employee group created');
      queryClient.invalidateQueries({ queryKey: ['lead-ops-groups'] });
      setShowGroupModal(false);
      setEditingGroup(null);
    },
    onError: (err) => {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.coordinator?.[0] ||
        err?.response?.data?.members?.[0] ||
        'Could not save employee group';
      toast.error(msg);
    },
  });

  const deleteGroupMutation = useMutation({
    mutationFn: (id) => leadOpsApi.deleteGroup(id),
    onSuccess: () => {
      toast.success('Employee group deleted');
      queryClient.invalidateQueries({ queryKey: ['lead-ops-groups'] });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Delete failed'),
  });

  const createDeptMutation = useMutation({
    mutationFn: (payload) => leadOpsApi.createDepartment(payload).then((r) => r.data),
    onSuccess: (created) => {
      toast.success(`Department "${created.name}" created`);
      queryClient.invalidateQueries({ queryKey: ['hr-departments'] });
      setNewDeptName('');
      setShowDeptForm(false);
      if (showGroupModal && created?.id) {
        setGroupForm((p) => ({ ...p, department: created.id }));
      }
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Failed to create department'),
  });

  const toggleDeptLeadOpsMutation = useMutation({
    mutationFn: ({ id, lead_ops_enabled }) =>
      leadOpsApi.updateDepartment(id, { lead_ops_enabled }),
    onMutate: ({ id }) => {
      setTogglingDeptId(id);
    },
    onSuccess: () => {
      toast.success('Department Lead Operations access updated');
      queryClient.invalidateQueries({ queryKey: ['hr-departments'] });
    },
    onError: (err) => toast.error(err?.response?.data?.detail || 'Could not update department'),
    onSettled: () => {
      setTogglingDeptId(null);
    },
  });

  const createLoginMutation = useMutation({
    mutationFn: ({ employeeId, email }) =>
      leadOpsApi.createEmployeePortalLogin(employeeId, email ? { email } : {}),
    onSuccess: (res, { employeeId }) => {
      toast.success(
        res?.data?.message || 'Portal login created and credentials sent to employee.'
      );
      setCreatingLoginFor(null);
      setLoginEmailPromptFor(null);
      setLoginEmailInput('');
      queryClient.invalidateQueries({ queryKey: ['hr-employees'] });
      if (showGroupModal) {
        setGroupForm((p) => ({
          ...p,
          members: p.members.includes(employeeId) ? p.members : [...p.members, employeeId],
        }));
      }
    },
    onError: (err) => {
      setCreatingLoginFor(null);
      toast.error(
        err?.response?.data?.error ||
          err?.response?.data?.detail ||
          'Failed to create portal login'
      );
    },
  });

  const openCreateModal = () => {
    setEditingGroup(null);
    setGroupForm({
      name: '',
      department: departments[0]?.id || '',
      manager: managerUsers[0]?.id || '',
      coordinator: '',
      members: [],
      description: '',
      is_active: true,
    });
    setShowGroupModal(true);
  };

  const openEditModal = (group) => {
    setEditingGroup(group);
    const existingMemberIds = Array.isArray(group.members_detail)
      ? group.members_detail.map((m) => m.id)
      : Array.isArray(group.members)
        ? group.members
        : [];
    setGroupForm({
      name: group.name || '',
      department: group.department || '',
      manager: group.manager || '',
      coordinator: group.coordinator || '',
      members: existingMemberIds,
      description: group.description || '',
      is_active: group.is_active !== false,
    });
    setShowGroupModal(true);
  };

  const toggleMemberSelection = (empId) => {
    setGroupForm((prev) => {
      const exists = prev.members.includes(empId);
      const nextMembers = exists
        ? prev.members.filter((id) => id !== empId)
        : [...prev.members, empId];
      const nextCoord =
        !exists || prev.coordinator !== empId ? prev.coordinator : '';
      return { ...prev, members: nextMembers, coordinator: nextCoord };
    });
  };

  const handleSaveGroup = (e) => {
    e.preventDefault();
    if (!groupForm.name.trim() || !groupForm.department || !groupForm.manager) {
      toast.warning('Group name, department, and manager are required.');
      return;
    }
    const payload = {
      name: groupForm.name,
      department: groupForm.department,
      manager: groupForm.manager,
      coordinator: groupForm.coordinator || null,
      member_ids: groupForm.members,
      description: groupForm.description,
      is_active: groupForm.is_active,
    };
    saveGroupMutation.mutate({ id: editingGroup?.id, payload });
  };

  const isLoading = groupsLoading || deptsLoading || empsLoading;

  return (
    <div className="min-h-[100dvh] p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            to="/lead-ops/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-2 min-h-[32px]"
          >
            <ArrowLeftIcon className="w-3.5 h-3.5" />
            <span>Back to Lead Ops Dashboard</span>
          </Link>
          <div className="flex items-center gap-2">
            <EyebrowTag>
              <UserGroupIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Department Pods &amp; Inline HRMS</span>
            </EyebrowTag>
          </div>
          <h1
            className="font-['Outfit'] font-bold tracking-[-0.02em] text-[var(--text-primary)] mt-2"
            style={{ fontSize: 'clamp(1.35rem, 2.2vw, 2rem)' }}
          >
            Employee Groups
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Organize active employees by department, appoint a Coordinator, and provision logins inline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowEmployeeModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] rounded-full text-sm font-medium border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] cursor-pointer"
          >
            <UserPlusIcon className="w-4 h-4" />
            <span>+ Add Employee</span>
          </button>
          <PillCtaButton icon={PlusIcon} onClick={openCreateModal}>
            New Group
          </PillCtaButton>
        </div>
      </header>

      {isLoading ? (
        <CardGridSkeleton count={3} columns="grid-cols-1 md:grid-cols-2 lg:grid-cols-3" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Groups List (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            {groups.length === 0 ? (
              <EmptyState
                title="No employee groups yet"
                description="Create a department Employee Group, add active employees with portal logins, and appoint a Coordinator."
                action={{ label: 'Create Employee Group', icon: PlusIcon, onClick: openCreateModal }}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {groups.map((group) => (
                  <DoubleBezelCard key={group.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-[11px] uppercase tracking-wider font-semibold text-[var(--accent-primary)]">
                          {group.department_name || 'Department'}
                        </span>
                        <h2 className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)] truncate mt-0.5">
                          {group.name}
                        </h2>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditModal(group)}
                          aria-label={`Edit ${group.name}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                        >
                          <PencilSquareIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Delete group "${group.name}"?`)) {
                              deleteGroupMutation.mutate(group.id);
                            }
                          }}
                          aria-label={`Delete ${group.name}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--status-danger-text)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {group.description && (
                      <p className="text-xs text-[var(--text-secondary)] mt-2 line-clamp-2">
                        {group.description}
                      </p>
                    )}

                    <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">Group Manager</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {group.manager_name || 'Assigned'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">Coordinator</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)]">
                          <ShieldCheckIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{group.coordinator_name || 'Unassigned'}</span>
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">Active Members</span>
                        <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                          {group.member_count ?? group.members_detail?.length ?? group.members?.length ?? 0} employees
                        </span>
                      </div>
                    </div>
                  </DoubleBezelCard>
                ))}
              </div>
            )}
          </div>

          {/* Inline HRMS Setup Panel (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            {/* Departments & lead_ops_enabled */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BuildingOffice2Icon className="w-5 h-5 text-[var(--accent-primary)]" />
                  <h2 className="text-base font-bold font-['Outfit'] text-[var(--text-primary)]">
                    Departments
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDeptForm((v) => !v)}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/10 cursor-pointer"
                >
                  {showDeptForm ? 'Close' : '+ New Department'}
                </button>
              </div>

              {showDeptForm && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newDeptName.trim()) return;
                    createDeptMutation.mutate({
                      name: newDeptName.trim(),
                      lead_ops_enabled: newDeptLeadOps,
                    });
                  }}
                  className="p-3 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-default)] space-y-2.5"
                >
                  <input
                    type="text"
                    required
                    placeholder="Department name (e.g. Inside Sales)"
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] px-3 text-sm text-[var(--text-primary)]"
                  />
                  <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newDeptLeadOps}
                      onChange={(e) => setNewDeptLeadOps(e.target.checked)}
                      className="rounded"
                    />
                    <span>Enable Lead Operations tab for this department</span>
                  </label>
                  <button
                    type="submit"
                    disabled={createDeptMutation.isPending}
                    className="w-full min-h-[44px] rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {createDeptMutation.isPending ? 'Saving...' : 'Create Department'}
                  </button>
                </form>
              )}

              <ul className="divide-y divide-[var(--border-subtle)] max-h-64 overflow-y-auto">
                {departments.map((dept) => {
                  const isToggling = togglingDeptId === dept.id;
                  const isEnabled = Boolean(dept.lead_ops_enabled);
                  return (
                    <li key={dept.id} className="py-2 flex items-center justify-between gap-2">
                      <span className="text-sm text-[var(--text-primary)] truncate">{dept.name}</span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isEnabled}
                        aria-label={`Toggle Lead Operations for ${dept.name}`}
                        disabled={isToggling}
                        onClick={() =>
                          toggleDeptLeadOpsMutation.mutate({
                            id: dept.id,
                            lead_ops_enabled: !isEnabled,
                          })
                        }
                        className={`inline-flex items-center gap-2 min-h-[38px] pl-3 pr-2 rounded-full text-[11px] font-semibold border transition-[background-color,border-color,color,transform,opacity] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] cursor-pointer disabled:opacity-75 disabled:cursor-wait ${
                          isEnabled
                            ? 'bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:border-[var(--border-default)]'
                        }`}
                      >
                        <span className="tabular-nums">
                          {isToggling ? 'Updating...' : isEnabled ? 'Lead Ops On' : 'Lead Ops Off'}
                        </span>
                        <span
                          className={`relative w-8 h-4.5 rounded-full transition-colors duration-150 flex items-center px-0.5 ${
                            isEnabled ? 'bg-[var(--status-success)]' : 'bg-[var(--border-default)]'
                          }`}
                        >
                          {isToggling ? (
                            <ArrowPathIcon className="w-3.5 h-3.5 mx-auto animate-spin text-white" />
                          ) : (
                            <Motion.span
                              layout
                              transition={prefersReduced ? { duration: 0 } : LEAD_OPS_SPRING.responsive}
                              className={`w-3.5 h-3.5 rounded-full bg-white shadow-sm ${
                                isEnabled ? 'ml-auto' : 'mr-auto'
                              }`}
                            />
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Employees Missing Portal Login */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex items-center gap-2">
                <KeyIcon className="w-5 h-5 text-[var(--status-warning-text)]" />
                <h2 className="text-base font-bold font-['Outfit'] text-[var(--text-primary)]">
                  Portal Login Provisioning
                </h2>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Employees need an active portal login before receiving cold calls or stage tasks.
              </p>

              {employeesMissingLogin.length === 0 ? (
                <div className="flex items-center gap-2 text-xs text-[var(--status-success-text)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded-xl p-3">
                  <CheckCircleIcon className="w-4 h-4 shrink-0" />
                  <span>All active employees have portal logins!</span>
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)] max-h-64 overflow-y-auto">
                  {employeesMissingLogin.map((emp) => {
                    const isPromptOpen = loginEmailPromptFor === emp.id;
                    return (
                      <li key={emp.id} className="py-2.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {emp.full_name}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)] truncate">
                              {emp.personal_email || 'No email — enter email to provision'}
                            </p>
                          </div>
                          {!isPromptOpen && (
                            <button
                              type="button"
                              disabled={creatingLoginFor === emp.id}
                              onClick={() => {
                                if (!emp.personal_email) {
                                  setLoginEmailPromptFor(emp.id);
                                  setLoginEmailInput('');
                                  return;
                                }
                                setCreatingLoginFor(emp.id);
                                createLoginMutation.mutate({ employeeId: emp.id });
                              }}
                              className="shrink-0 min-h-[38px] px-3 rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border border-[var(--accent-primary)]/30 text-xs font-semibold hover:bg-[var(--accent-primary)]/25 cursor-pointer disabled:opacity-50"
                            >
                              {creatingLoginFor === emp.id ? 'Creating...' : 'Create Portal Login'}
                            </button>
                          )}
                        </div>
                        {isPromptOpen && (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!loginEmailInput.trim()) return;
                              setCreatingLoginFor(emp.id);
                              createLoginMutation.mutate({
                                employeeId: emp.id,
                                email: loginEmailInput.trim(),
                              });
                            }}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="email"
                              required
                              autoFocus
                              value={loginEmailInput}
                              onChange={(e) => setLoginEmailInput(e.target.value)}
                              placeholder="employee@company.com"
                              className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                            />
                            <button
                              type="submit"
                              disabled={creatingLoginFor === emp.id}
                              className="min-h-[38px] px-3 rounded-xl bg-[var(--action-primary)] text-[var(--action-primary-text)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {creatingLoginFor === emp.id ? 'Saving...' : 'Save & Create'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLoginEmailPromptFor(null);
                                setLoginEmailInput('');
                              }}
                              className="min-h-[38px] px-2.5 rounded-xl border border-[var(--border-default)] text-xs text-[var(--text-secondary)] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {eligibleEmployees.length > 0 && (
                <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Active Portal Accounts ({eligibleEmployees.length})
                  </p>
                  <div className="max-h-36 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                    {eligibleEmployees.map((emp) => (
                      <div key={emp.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {emp.full_name}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] truncate">
                            {emp.personal_email || emp.employee_code}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setResetPwEmployee(emp)}
                          className="shrink-0 min-h-[34px] px-2.5 rounded-lg border border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                        >
                          Reset Password
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Group Modal */}
      <AppleModal
        isOpen={showGroupModal}
        onClose={() => setShowGroupModal(false)}
        title={editingGroup ? 'Edit Employee Group' : 'Create Employee Group'}
        subtitle="Organize department callers, assign a Group Manager, and pick an optional Coordinator."
        eyebrow="Group Configuration"
        icon={UserGroupIcon}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveGroup} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Group Name *
              </label>
              <input
                type="text"
                required
                value={groupForm.name}
                onChange={(e) => setGroupForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g., Outbound Pod A"
                className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-[var(--accent-primary)] transition"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  Department *
                </label>
                <button
                  type="button"
                  onClick={() => setShowDeptForm(true)}
                  className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  + New Dept
                </button>
              </div>
              <select
                required
                value={groupForm.department}
                onChange={(e) => setGroupForm((p) => ({ ...p, department: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-[var(--accent-primary)] transition"
              >
                <option value="">Select department...</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Group Manager *
              </label>
              <select
                required
                value={groupForm.manager}
                onChange={(e) => setGroupForm((p) => ({ ...p, manager: e.target.value }))}
                className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-[var(--accent-primary)] transition"
              >
                <option value="">Select manager...</option>
                {managerUsers.map((u) => {
                  const displayName = [u.first_name, u.last_name].filter(Boolean).join(' ') || u.email;
                  const roleLabel = (u.role || '').toLowerCase() === 'hr'
                    ? 'HR'
                    : (u.role || '').replace(/^./, (c) => c.toUpperCase());
                  return (
                    <option key={u.id} value={u.id}>
                      {displayName}{roleLabel ? ` · ${roleLabel}` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Coordinator (Optional)
              </label>
              <select
                value={groupForm.coordinator || ''}
                onChange={(e) => {
                  const coordId = e.target.value;
                  setGroupForm((p) => ({
                    ...p,
                    coordinator: coordId,
                    members:
                      coordId && !p.members.includes(coordId)
                        ? [...p.members, coordId]
                        : p.members,
                  }));
                }}
                className="w-full min-h-[44px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3.5 text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)] focus:border-[var(--accent-primary)] transition"
              >
                <option value="">No coordinator yet</option>
                {eligibleEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.full_name}
                    {emp.department_name ? ` (${emp.department_name})` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Members Checklist */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">
                Active Employees ({groupForm.members.length} selected)
              </label>
              <button
                type="button"
                onClick={() => setShowEmployeeModal(true)}
                className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                + Add Employee
              </button>
            </div>
            <div className="max-h-52 overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-1.5 space-y-1">
              {eligibleEmployees.length === 0 ? (
                <p className="p-4 text-xs text-[var(--text-muted)] text-center">
                  No active employees with portal logins found. Add an employee or provision a portal login first.
                </p>
              ) : (
                eligibleEmployees.map((emp) => {
                  const checked = groupForm.members.includes(emp.id);
                  return (
                    <label
                      key={emp.id}
                      className={`flex items-center justify-between px-3 py-2 min-h-[44px] rounded-xl border transition-colors cursor-pointer ${
                        checked
                          ? 'bg-[var(--action-primary-bg)] border-[var(--action-primary-border)]'
                          : 'border-transparent hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMemberSelection(emp.id)}
                          className="w-4 h-4 rounded accent-[var(--action-primary)]"
                        />
                        <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                          {emp.full_name}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)] shrink-0">
                        {emp.department_name || emp.employee_code || 'Active'}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setShowGroupModal(false)}
              className="min-h-[44px] px-4 rounded-xl border border-[var(--border-default)] text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saveGroupMutation.isPending}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] text-sm font-semibold shadow-sm transition-[background-color,transform,opacity] duration-100 active:scale-[0.97] cursor-pointer disabled:opacity-50"
            >
              <CheckCircleIcon className="w-4 h-4" />
              <span>{saveGroupMutation.isPending ? 'Saving...' : editingGroup ? 'Save Changes' : 'Create Group'}</span>
            </button>
          </div>
        </form>
      </AppleModal>

      {/* Reused HRMS EmployeeFormModal */}
      <EmployeeFormModal
        isOpen={showEmployeeModal}
        onClose={() => setShowEmployeeModal(false)}
        employee={null}
        onSuccess={() => {
          setShowEmployeeModal(false);
          queryClient.invalidateQueries({ queryKey: ['hr-employees'] });
        }}
      />

      <ResetPasswordModal
        isOpen={Boolean(resetPwEmployee)}
        onClose={() => setResetPwEmployee(null)}
        employee={resetPwEmployee}
      />
    </div>
  );
}
