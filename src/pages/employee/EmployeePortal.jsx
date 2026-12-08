import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion as Motion, useReducedMotion } from "framer-motion";
import { hrApi } from "../../api/hr";
import { leadOpsApi } from "../../api/leadOps";
import { LEAD_OPS_SPRING } from "../../utils/motion";
import LeadDetailDrawer from "../leadOps/LeadDetailDrawer";
import {
  AppleModal,
  CallOutcomeBadge,
  DoubleBezelCard,
  LeadStatusBadge,
  ProgressRing,
} from "../leadOps/LeadOpsShared";
import EmptyState from "../../components/common/EmptyState";
import { CardGridSkeleton, ListRowSkeleton } from "../../components/common/Skeletons";
import { toast } from "react-toastify";
import {
  UserIcon, ClockIcon, CalendarDaysIcon, BriefcaseIcon, 
  ChatBubbleLeftRightIcon, CheckCircleIcon, ArrowPathIcon, PlusIcon,
  XMarkIcon, BellIcon, ArrowDownTrayIcon, BanknotesIcon, BuildingLibraryIcon,
  CalendarIcon, PhoneArrowUpRightIcon, PhoneIcon, ShieldCheckIcon, ArrowRightIcon
} from '@heroicons/react/24/outline';
import DateInputField from "../../components/common/DateInputField";

function StatCard({ icon, iconBg, iconColor, label, value, valueColor = "text-[var(--text-primary)]", sub }) {
  return (
    <div className="h-full rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-[var(--border-strong)] transition-colors shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-muted)] font-medium">{label}</p>
        <div className={`p-2 rounded-xl shrink-0 ${iconBg}`}>
          {React.createElement(icon, { className: `w-4 h-4 ${iconColor}` })}
        </div>
      </div>
      <div>
        <p className={`text-2xl sm:text-3xl font-bold font-['Outfit'] tabular-nums tracking-tight ${valueColor}`}>{value}</p>
        {sub && <p className="text-xs text-[var(--text-muted)] mt-1">{sub}</p>}
      </div>
    </div>
  );
}

function formatShortTime(val) {
  if (!val) return '';
  const match = String(val).match(/^(\d{2}):(\d{2})/);
  if (!match) return String(val).split('.')[0];
  const h = Number(match[1]);
  const m = match[2];
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${period}`;
}

// ─── Task Details Modal ─────────────────────────────────────────────────────
function TaskDetailsModal({ isOpen, onClose, task, onStatusChange = null }) {
  const isOverdue = Boolean(
    task && task.status !== "completed" && task.deadline && new Date(task.deadline) < new Date(new Date().setHours(0,0,0,0))
  );

  return (
    <AppleModal
      isOpen={Boolean(isOpen && task)}
      onClose={onClose}
      title={task?.title || 'Task Details'}
      subtitle={task?.assigned_by_name ? `Assigned by ${task.assigned_by_name}` : 'Assigned by HR System'}
      eyebrow="Task Details"
      icon={BriefcaseIcon}
      maxWidth="max-w-lg"
    >
      {task && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
              task.status === "completed" 
                ? "bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]" 
                : task.status === "in_progress"
                ? "bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]"
                : "bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]"
            }`}>
              {task.status.replace("_", " ")}
            </span>
            {isOverdue && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] uppercase tracking-wider">
                Overdue
              </span>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4 space-y-4">
            {task.description ? (
              <div>
                <span className="text-xs uppercase font-semibold tracking-wider text-[var(--text-muted)] block mb-1">Description</span>
                <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">{task.description}</p>
              </div>
            ) : (
              <p className="text-sm text-[var(--text-muted)] italic">No description provided for this task.</p>
            )}

            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[var(--border-subtle)] text-sm">
              <div>
                <span className="text-xs uppercase font-semibold tracking-wider text-[var(--text-muted)] block mb-0.5">Deadline</span>
                <span className={`font-mono font-semibold ${isOverdue ? "text-[var(--status-danger)] font-bold" : "text-[var(--accent-primary)]"}`}>
                  {task.deadline || "No deadline"}
                </span>
              </div>
              <div>
                <span className="text-xs uppercase font-semibold tracking-wider text-[var(--text-muted)] block mb-0.5">Created At</span>
                <span className="text-[var(--text-secondary)]">{new Date(task.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex justify-end gap-3">
            {onStatusChange && task.status !== "completed" && (
              <>
                {task.status === "pending" && (
                  <button onClick={() => onStatusChange(task.id, "in_progress")} className="btn-warning min-h-[44px] text-xs px-4 py-2 rounded-xl cursor-pointer">
                    Start Task
                  </button>
                )}
                <button onClick={() => onStatusChange(task.id, "completed")} className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] rounded-xl transition cursor-pointer">
                  Complete Task
                </button>
              </>
            )}
            <button type="button" onClick={onClose} className="min-h-[44px] px-4 py-2 text-xs font-semibold rounded-xl border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer">
              Close
            </button>
          </div>
        </div>
      )}
    </AppleModal>
  );
}

const formatINR = (val) => {
  const num = Number(val || 0);
  return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export default function EmployeePortal() {
  const [loading, setLoading] = useState(true);

  const [profile, setProfile] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [leaveBalances, setLeaveBalances] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [queries, setQueries] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [clockActionLoading, setClockActionLoading] = useState(false);

  // Forms
  const [leaveForm, setLeaveForm] = useState({ leave_type: "", start_date: "", end_date: "", reason: "" });
  const [queryForm, setQueryForm] = useState({ subject: "", message: "" });
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showQueryModal, setShowQueryModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [leadDrawerId, setLeadDrawerId] = useState(null);
  const [leadQueueSort, setLeadQueueSort] = useState("callbacks_first");
  const [leadCallbackOnly, setLeadCallbackOnly] = useState(false);
  const queryClient = useQueryClient();
  const shouldReduceMotion = useReducedMotion();

  const { data: myLeadOps } = useQuery({
    queryKey: ['my-lead-ops'],
    queryFn: () => leadOpsApi.getMyLeadOps().then((r) => r.data),
    staleTime: 60_000,
    retry: false,
  });

  const { data: coordCampaignsRaw } = useQuery({
    queryKey: ['lead-ops-coord-campaigns'],
    queryFn: () => leadOpsApi.getCampaigns().then((r) => r.data),
    enabled: Boolean(myLeadOps?.is_coordinator),
    staleTime: 60_000,
    retry: false,
  });

  const coordCampaigns = Array.isArray(coordCampaignsRaw)
    ? coordCampaignsRaw
    : Array.isArray(coordCampaignsRaw?.results)
      ? coordCampaignsRaw.results
      : [];

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, attRes, lvRes, ltRes, lbRes, psRes, holRes, todayAttRes, tskRes, qryRes, nRes] = await Promise.allSettled([
        hrApi.getEmployees(),
        hrApi.getAttendance(),
        hrApi.getLeaveApplications(),
        hrApi.getLeaveTypes(),
        hrApi.getLeaveBalances(),
        hrApi.getPayslips(),
        hrApi.getHolidays(),
        hrApi.getTodayAttendanceStatus(),
        hrApi.getTasks(),
        hrApi.getQueries(),
        hrApi.getNotifications()
      ]);
      
      if (empRes.status === "fulfilled") {
        const emps = empRes.value.data?.results || empRes.value.data || [];
        setProfile(emps[0]);
      }
      if (attRes.status === "fulfilled") {
        const attList = attRes.value.data?.results || attRes.value.data || [];
        const todayStr = new Date().toISOString().split('T')[0];
        setAttendance(attList.filter(a => a.date <= todayStr));
      }
      if (lvRes.status === "fulfilled") setLeaves(lvRes.value.data?.results || lvRes.value.data || []);
      if (ltRes.status === "fulfilled") setLeaveTypes(ltRes.value.data?.results || ltRes.value.data || []);
      if (lbRes.status === "fulfilled") setLeaveBalances(lbRes.value.data?.results || lbRes.value.data || []);
      if (psRes.status === "fulfilled") setPayslips(psRes.value.data?.results || psRes.value.data || []);
      if (holRes.status === "fulfilled") setHolidays(holRes.value.data?.results || holRes.value.data || []);
      if (todayAttRes.status === "fulfilled") setTodayAttendance(todayAttRes.value.data);
      if (tskRes.status === "fulfilled") setTasks(tskRes.value.data?.results || tskRes.value.data || []);
      if (qryRes.status === "fulfilled") setQueries(qryRes.value.data?.results || qryRes.value.data || []);
      if (nRes.status === "fulfilled") setNotifications(nRes.value.data?.results || nRes.value.data || []);
      
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleCheckIn = async () => {
    setClockActionLoading(true);
    try {
      await hrApi.checkIn();
      toast.success("Checked in successfully");
      const [todayRes, attRes] = await Promise.all([
        hrApi.getTodayAttendanceStatus(),
        hrApi.getAttendance()
      ]);
      setTodayAttendance(todayRes.data);
      const todayStr = new Date().toISOString().split('T')[0];
      setAttendance((attRes.data?.results || attRes.data || []).filter(a => a.date <= todayStr));
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.detail || "Check-in failed");
    } finally {
      setClockActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setClockActionLoading(true);
    try {
      await hrApi.checkOut();
      toast.success("Checked out successfully");
      const [todayRes, attRes] = await Promise.all([
        hrApi.getTodayAttendanceStatus(),
        hrApi.getAttendance()
      ]);
      setTodayAttendance(todayRes.data);
      const todayStr = new Date().toISOString().split('T')[0];
      setAttendance((attRes.data?.results || attRes.data || []).filter(a => a.date <= todayStr));
    } catch (err) {
      toast.error(err.response?.data?.error || err.response?.data?.detail || "Check-out failed");
    } finally {
      setClockActionLoading(false);
    }
  };

  const handleDownloadPayslip = async (ps) => {
    try {
      const res = await hrApi.downloadPayslipPdf(ps.id);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Payslip_${ps.employee_code || profile?.employee_code || 'Employee'}_${ps.month || ''}_${ps.year || ''}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to download payslip PDF");
    }
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    if (!leaveForm.reason || !leaveForm.reason.trim()) {
      toast.error("Please provide a reason for the leave application.");
      return;
    }
    if (profile?.date_of_joining && leaveForm.start_date && leaveForm.start_date < profile.date_of_joining) {
      toast.error(`Leave cannot be applied before your joining date (${profile.date_of_joining})`);
      return;
    }
    if (leaveForm.end_date < leaveForm.start_date) {
      toast.error("End date cannot be earlier than start date.");
      return;
    }

    // Overlap validation
    const hasOverlap = leaves.some(l => 
      (l.status === 'approved' || l.status === 'pending') &&
      !(leaveForm.end_date < l.start_date || leaveForm.start_date > l.end_date)
    );
    if (hasOverlap) {
      toast.error("The requested dates overlap with an existing pending or approved leave application.");
      return;
    }

    setSaving(true);
    try {
      await hrApi.createLeaveApplication({ ...leaveForm, employee: profile?.id });
      toast.success("Leave applied successfully");
      setShowLeaveModal(false);
      setLeaveForm({ leave_type: "", start_date: "", end_date: "", reason: "" });
      fetchAll();
    } catch (err) {
      const data = err.response?.data;
      const msg = data?.start_date?.[0] || data?.end_date?.[0] || data?.reason?.[0] || data?.non_field_errors?.[0] || data?.detail || "Failed to apply leave";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleRaiseQuerySubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await hrApi.createQuery({ ...queryForm, employee: profile?.id });
      toast.success("Query submitted successfully");
      setShowQueryModal(false);
      setQueryForm({ subject: "", message: "" });
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to submit query");
    } finally {
      setSaving(false);
    }
  };
  
  const handleUpdateTaskStatus = async (taskId, status) => {
    try {
      const task = tasks.find(t => t.id === taskId);
      const cleanedTask = {
        ...task,
        status,
        deadline: task.deadline ? task.deadline : null
      };
      await hrApi.updateTask(taskId, cleanedTask);
      toast.success(`Task marked as ${status.replace('_', ' ')}`);
      setSelectedTask(null);
      fetchAll();
    } catch (err) {
      console.error("Task status update error:", err);
      const errMsg = err.response?.data ? JSON.stringify(err.response.data) : "Failed to update task status";
      toast.error(errMsg);
    }
  };

  if (loading && !profile) {
    return (
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <CardGridSkeleton count={3} columns="grid-cols-1 md:grid-cols-3" />
        <ListRowSkeleton rows={4} />
      </div>
    );
  }

  const ic = "w-full px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] text-sm";
  const portalTabs = [
    { id: "dashboard", label: "My Dashboard" },
    { id: "payslips", label: "My Payslips", icon: BanknotesIcon, badge: payslips.length > 0 ? payslips.length : null },
    { id: "holidays", label: "Holiday Calendar", icon: CalendarIcon },
    { id: "announcements", label: "Announcements", icon: BellIcon, dot: notifications.length > 0 },
    ...(myLeadOps?.has_access === true
      ? [{ id: "lead-ops", label: "Lead Operations", icon: PhoneArrowUpRightIcon }]
      : []),
  ];

  return (
    <>
    <div className="relative max-w-7xl mx-auto p-4 sm:p-6 md:p-8 space-y-6 animate-fade-up">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-[var(--accent-primary)] font-semibold mb-1">Welcome Back</p>
          <h1 className="text-2xl sm:text-3xl font-bold font-['Outfit'] tracking-tight text-[var(--text-primary)] flex items-center gap-3">
            {profile?.full_name || "Employee"} Portal
          </h1>
        </div>
        <button
          onClick={fetchAll}
          className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-default)] transition cursor-pointer"
        >
          <ArrowPathIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {/* Tabs with layoutId spring indicator */}
      <div className="overflow-x-auto pb-1 no-scrollbar">
        <div className="inline-flex gap-1 p-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl whitespace-nowrap shadow-sm">
          {portalTabs.map((item) => {
            const isActive = tab === item.id;
            const TabIcon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative px-4 py-2 min-h-[44px] text-sm font-semibold rounded-xl transition-colors flex items-center gap-2 cursor-pointer ${
                  isActive
                    ? "text-[var(--action-primary-text)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {isActive && (
                  <Motion.span
                    layoutId="employee-portal-active-tab"
                    transition={shouldReduceMotion ? { duration: 0 } : LEAD_OPS_SPRING.smooth}
                    className="absolute inset-0 rounded-xl bg-[var(--action-primary)] shadow-sm"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  {TabIcon && <TabIcon className="w-4 h-4" />}
                  <span>{item.label}</span>
                  {item.badge != null && (
                    <span className={`px-1.5 py-0.5 text-xs rounded-full font-mono ${isActive ? "bg-white/20 text-white" : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"}`}>
                      {item.badge}
                    </span>
                  )}
                  {item.dot && (
                    <span className="flex h-2 w-2 rounded-full bg-[var(--status-danger)] animate-pulse" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {tab === "dashboard" && (
        <>
          {/* Top Row: Attendance Clock-in Widget + Stats */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Check-In / Check-Out Widget */}
            <div className="lg:col-span-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs uppercase font-semibold tracking-wider text-[var(--text-muted)]">Today's Attendance</span>
                  <span className="text-xs font-mono text-[var(--text-secondary)]">
                    {new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <div className="mt-1">
                  {(todayAttendance?.checked_in || (todayAttendance?.is_marked && ['present', 'half_day'].includes(todayAttendance?.status))) ? (
                    todayAttendance.checked_out ? (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-emerald-500 font-semibold text-sm">
                          <CheckCircleIcon className="w-5 h-5" /> Completed for Today
                        </div>
                        <p className="text-xs text-[var(--text-muted)] font-mono">
                          In: {formatShortTime(todayAttendance.check_in_time) || 'Recorded'} · Out: {formatShortTime(todayAttendance.check_out_time) || 'Recorded'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                          Checked In at {formatShortTime(todayAttendance.check_in_time) || 'Today'}
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">Working actively</p>
                      </div>
                    )
                  ) : (
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">Not Checked In Today</p>
                      <p className="text-xs text-[var(--text-muted)]">Record your arrival for today</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex items-center gap-3">
                {!(todayAttendance?.checked_in || (todayAttendance?.is_marked && ['present', 'half_day'].includes(todayAttendance?.status))) && (
                  <button
                    onClick={handleCheckIn}
                    disabled={clockActionLoading}
                    className="btn-primary w-full min-h-[44px] text-xs py-2 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <ClockIcon className="w-4 h-4" />
                    {clockActionLoading ? "Recording..." : "Check In Now"}
                  </button>
                )}
                {(todayAttendance?.checked_in || (todayAttendance?.is_marked && ['present', 'half_day'].includes(todayAttendance?.status))) && !todayAttendance?.checked_out && (
                  <button
                    onClick={handleCheckOut}
                    disabled={clockActionLoading}
                    className="btn-warning w-full min-h-[44px] text-xs py-2 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <ClockIcon className="w-4 h-4" />
                    {clockActionLoading ? "Recording..." : "Check Out"}
                  </button>
                )}
                {(todayAttendance?.checked_in || (todayAttendance?.is_marked && ['present', 'half_day'].includes(todayAttendance?.status))) && todayAttendance?.checked_out && (
                  <span className="text-xs text-[var(--text-muted)] italic text-center w-full py-2">Shift finished for today</span>
                )}
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard icon={BriefcaseIcon} iconBg="bg-[var(--status-info-bg)]" iconColor="text-[var(--status-info-text)]" label="Total Tasks" value={tasks.length} />
              <StatCard icon={CheckCircleIcon} iconBg="bg-[var(--status-success-bg)]" iconColor="text-[var(--status-success-text)]" label="Tasks Done" value={tasks.filter(t => t.status === 'completed').length} />
              <StatCard icon={CalendarDaysIcon} iconBg="bg-[var(--action-primary-bg)]" iconColor="text-[var(--accent-primary)]" label="Leave Requests" value={leaves.length} />
              <StatCard icon={ClockIcon} iconBg="bg-[var(--status-warning-bg)]" iconColor="text-[var(--status-warning-text)]" label="Pending Leaves" value={leaves.filter(l => l.status === 'pending').length} />
            </div>
          </div>

          {/* Leave Balances Section */}
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-2">
                <CalendarDaysIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                My Leave Balances
              </h3>
              <span className="text-xs text-[var(--text-muted)] font-mono">{leaveBalances.length} {leaveBalances.length === 1 ? 'category' : 'categories'}</span>
            </div>
            {leaveBalances.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-2">No leave balances allocated yet.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-1">
                {leaveBalances.map(b => {
                  const allocated = b.allocated ?? b.annual_entitlement ?? 0;
                  const used = b.used ?? (b.allocated != null && b.balance != null ? Math.max(0, b.allocated - b.balance) : 0);
                  const pct = allocated > 0 ? Math.min(100, Math.round((Number(b.balance) / Number(allocated)) * 100)) : 0;
                  return (
                    <div key={b.id} className="p-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 flex flex-col justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{b.leave_type_name || b.leave_type}</span>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-2xl font-bold font-['Outfit'] text-[var(--accent-primary)] tabular-nums">{b.balance}</span>
                        <span className="text-[11px] text-[var(--text-muted)]">days left</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                        <div className="h-full rounded-full bg-[var(--accent-primary)]" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="flex justify-between text-[11px] text-[var(--text-muted)] font-mono">
                        <span>Alloc {allocated}</span>
                        <span>Used {used}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
            {/* LEAVES */}
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm overflow-hidden flex flex-col h-full min-h-[280px]">
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold font-['Outfit'] text-[var(--text-primary)]">Leave Applications</h2>
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--bg-elevated)] text-[var(--text-muted)]">{leaves.length}</span>
                </div>
                <button onClick={() => setShowLeaveModal(true)} className="btn-primary inline-flex items-center gap-1.5 text-xs py-1.5 px-3 min-h-[36px] cursor-pointer">
                  <PlusIcon className="w-3.5 h-3.5" /> Apply Leave
                </button>
              </div>
              {leaves.length === 0 ? (
                <EmptyState
                  useMascot={false}
                  icon={CalendarDaysIcon}
                  title="No leave applications yet"
                  description="When you apply for time off, your requests and approval status will appear here."
                  className="!my-0 !border-0 !rounded-none flex-1 flex flex-col justify-center"
                />
              ) : (
                <div className="overflow-x-auto flex-1">
                  <table className="min-w-full divide-y divide-[var(--border-subtle)] text-sm text-left text-[var(--text-secondary)]">
                    <thead className="text-xs uppercase bg-[var(--bg-primary)] text-[var(--text-muted)] font-semibold border-b border-[var(--border-subtle)]">
                      <tr><th className="px-5 py-3">Type</th><th className="px-5 py-3">Duration</th><th className="px-5 py-3">Status</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {leaves.map(l => (
                        <tr key={l.id} className="hover:bg-[var(--bg-primary)] transition-colors">
                          <td className="px-5 py-3">
                            <div className="font-semibold text-[var(--text-primary)]">{l.leave_type_name || l.leave_type}</div>
                            {l.reason && <div className="text-xs text-[var(--text-muted)] mt-1 max-w-xs break-words" title={l.reason}>{l.reason}</div>}
                          </td>
                          <td className="px-5 py-3 text-[var(--text-secondary)] font-mono text-xs">{l.start_date} to {l.end_date}</td>
                          <td className="px-5 py-3 capitalize">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              l.status === 'approved' ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]' : 
                              l.status === 'rejected' ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]' : 
                              'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]'
                            }`}>
                              {l.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* TASKS */}
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm overflow-hidden flex flex-col h-full min-h-[280px]">
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold font-['Outfit'] text-[var(--text-primary)]">My Assigned Tasks</h2>
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--bg-elevated)] text-[var(--text-muted)]">{tasks.length}</span>
                </div>
                <span className="text-xs text-[var(--text-muted)]">Click a task for full details</span>
              </div>
              {tasks.length === 0 ? (
                <EmptyState
                  useMascot={false}
                  icon={BriefcaseIcon}
                  title="No tasks assigned yet"
                  description="Tasks assigned to you by HR or your manager will appear here."
                  className="!my-0 !border-0 !rounded-none flex-1 flex flex-col justify-center"
                />
              ) : (
                <div className="flex-1 overflow-x-auto">
                  <div className="md:hidden divide-y divide-[var(--border-subtle)]">
                    {tasks.map((t) => {
                      const isOverdue = t.status !== 'completed' && t.deadline && new Date(t.deadline) < new Date(new Date().setHours(0,0,0,0));
                      return (
                        <div
                          key={t.id}
                          onClick={() => setSelectedTask(t)}
                          className="p-4 space-y-2 hover:bg-[var(--bg-primary)] cursor-pointer transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-[var(--text-primary)] text-sm">{t.title}</p>
                            <span className={`px-2 py-0.5 rounded text-[11px] font-semibold capitalize shrink-0 ${
                              t.status === 'completed' ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]' :
                              t.status === 'in_progress' ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]' :
                              'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                            }`}>
                              {t.status.replace('_', ' ')}
                            </span>
                          </div>
                          {t.description && (
                            <p className="text-xs text-[var(--text-muted)] line-clamp-2">{t.description}</p>
                          )}
                          <div className="flex items-center justify-between text-xs pt-1">
                            <span className={`font-mono ${isOverdue ? 'text-[var(--status-danger)] font-bold' : 'text-[var(--text-muted)]'}`}>
                              {t.deadline || 'No deadline'}
                            </span>
                            <span className="font-semibold text-[var(--accent-primary)]">View details →</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <table className="hidden md:table min-w-full divide-y divide-[var(--border-subtle)] text-sm text-left text-[var(--text-secondary)]">
                    <thead className="text-xs uppercase bg-[var(--bg-primary)] text-[var(--text-muted)] font-semibold border-b border-[var(--border-subtle)]">
                      <tr><th className="px-5 py-3">Title</th><th className="px-5 py-3">Deadline</th><th className="px-5 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {tasks.map(t => {
                        const isOverdue = t.status !== 'completed' && t.deadline && new Date(t.deadline) < new Date(new Date().setHours(0,0,0,0));
                        return (
                          <tr key={t.id} onClick={() => setSelectedTask(t)} className={`hover:bg-[var(--bg-primary)] cursor-pointer transition-colors ${isOverdue ? 'bg-[var(--status-danger-bg)]/30' : ''}`}>
                            <td className="px-5 py-3">
                              <div className="font-semibold text-[var(--text-primary)]">{t.title}</div>
                              {t.description && <div className="text-xs text-[var(--text-muted)] max-w-xs truncate mt-0.5">{t.description}</div>}
                            </td>
                            <td className="px-5 py-3 font-mono text-xs">
                              {t.deadline ? (
                                <span className={`px-2 py-0.5 rounded-full font-semibold ${isOverdue ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]' : 'text-[var(--accent-primary)] bg-[var(--border-subtle)]/20 border border-[var(--border-subtle)]'}`}>
                                  {t.deadline} {isOverdue && "(OVERDUE)"}
                                </span>
                              ) : (
                                <span className="text-[var(--text-muted)] font-normal">No deadline</span>
                              )}
                            </td>
                            <td className="px-5 py-3 capitalize">
                              <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                                t.status === 'completed' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 
                                t.status === 'in_progress' ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]' : 
                                'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                              }`}>
                                {t.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-right">
                              {t.status === 'pending' && (
                                <button onClick={(e) => { e.stopPropagation(); handleUpdateTaskStatus(t.id, 'in_progress'); }} className="btn-warning text-xs px-3 py-1.5 rounded-lg cursor-pointer">
                                  Start Task
                                </button>
                              )}
                              {t.status === 'in_progress' && (
                                <button onClick={(e) => { e.stopPropagation(); handleUpdateTaskStatus(t.id, 'completed'); }} className="text-xs bg-green-500/20 text-green-400 border border-green-500/30 px-3 py-1.5 rounded-lg hover:bg-green-500/30 transition font-medium cursor-pointer">
                                  Mark Done
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* QUERIES */}
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm overflow-hidden flex flex-col h-full min-h-[280px]">
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold font-['Outfit'] text-[var(--text-primary)]">HR Queries</h2>
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--bg-elevated)] text-[var(--text-muted)]">{queries.length}</span>
                </div>
                <button onClick={() => setShowQueryModal(true)} className="btn-primary inline-flex items-center gap-1.5 text-xs py-1.5 px-3 min-h-[36px] cursor-pointer">
                  <PlusIcon className="w-3.5 h-3.5" /> Raise Query
                </button>
              </div>
              {queries.length === 0 ? (
                <EmptyState
                  useMascot={false}
                  icon={ChatBubbleLeftRightIcon}
                  title="No HR queries raised"
                  description="Have a question about payroll, leave, or policies? Raise a query anytime."
                  className="!my-0 !border-0 !rounded-none flex-1 flex flex-col justify-center"
                />
              ) : (
                <div className="overflow-x-auto flex-1">
                  <table className="min-w-full divide-y divide-[var(--border-subtle)] text-sm text-left text-[var(--text-secondary)]">
                    <thead className="text-xs uppercase bg-[var(--bg-primary)] text-[var(--text-muted)] font-semibold border-b border-[var(--border-subtle)]">
                      <tr><th className="px-5 py-3">Subject</th><th className="px-5 py-3">Message</th><th className="px-5 py-3">Status</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {queries.map(q => (
                        <tr key={q.id} className="hover:bg-[var(--bg-primary)] transition-colors">
                          <td className="px-5 py-3 font-semibold text-[var(--text-primary)]">{q.subject}</td>
                          <td className="px-5 py-3 max-w-sm truncate text-[var(--text-secondary)]">{q.message}</td>
                          <td className="px-5 py-3 capitalize">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              q.status === 'resolved' ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]' : 
                              q.status === 'rejected' ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]' : 
                              'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]'
                            }`}>
                              {q.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ATTENDANCE HISTORY (Excludes future dates) */}
            <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm overflow-hidden flex flex-col h-full min-h-[280px]">
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold font-['Outfit'] text-[var(--text-primary)]">Attendance History</h2>
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--bg-elevated)] text-[var(--text-muted)]">{attendance.length}</span>
                </div>
              </div>
              {attendance.length === 0 ? (
                <EmptyState
                  useMascot={false}
                  icon={ClockIcon}
                  title="No attendance history yet"
                  description="Your daily check-in and check-out logs will appear here once recorded."
                  className="!my-0 !border-0 !rounded-none flex-1 flex flex-col justify-center"
                />
              ) : (
                <div className="overflow-x-auto flex-1">
                  <table className="min-w-full divide-y divide-[var(--border-subtle)] text-sm text-left text-[var(--text-secondary)]">
                    <thead className="text-xs uppercase bg-[var(--bg-primary)] text-[var(--text-muted)] font-semibold border-b border-[var(--border-subtle)]">
                      <tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Timings</th><th className="px-5 py-3">Status</th></tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {attendance.map(a => (
                        <tr key={a.id} className="hover:bg-[var(--bg-primary)] transition-colors">
                          <td className="px-5 py-3 text-[var(--text-primary)] font-medium font-mono text-xs">{a.date}</td>
                          <td className="px-5 py-3 text-xs text-[var(--text-muted)] font-mono">
                            {a.check_in_time
                              ? `${formatShortTime(a.check_in_time)} – ${a.check_out_time ? formatShortTime(a.check_out_time) : 'In Progress'}`
                              : '—'}
                          </td>
                          <td className="px-5 py-3 capitalize">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              a.status === 'present' ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]' : 
                              a.status === 'holiday' ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' :
                              'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]'
                            }`}>
                              {a.status.replace('_', ' ')}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* PAYSLIPS TAB */}
      {tab === "payslips" && (
        <div className="space-y-6 animate-fade-up">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                <BanknotesIcon className="w-6 h-6 text-[var(--accent-primary)]" />
                My Payslips & Compensation
              </h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                View your monthly salary breakdown and download your signed monthly payslip PDFs.
              </p>
            </div>
            <div className="text-xs text-[var(--text-muted)] font-mono">
              Total {payslips.length} record{payslips.length !== 1 ? 's' : ''}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm overflow-hidden">
            {payslips.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <BanknotesIcon className="w-12 h-12 text-[var(--text-muted)] mx-auto opacity-50" />
                <h3 className="text-base font-semibold text-[var(--text-primary)]">No Payslips Generated Yet</h3>
                <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
                  Your monthly payslips will appear here as soon as HR runs and finalises the payroll for your cycle.
                </p>
              </div>
            ) : (
              <table className="min-w-full divide-y divide-[var(--border-subtle)] text-sm text-left text-[var(--text-secondary)]">
                <thead className="text-xs uppercase bg-[var(--bg-primary)] text-[var(--text-muted)] font-semibold border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="px-5 py-3">Pay Period</th>
                    <th className="px-5 py-3">Gross Earnings</th>
                    <th className="px-5 py-3">Deductions</th>
                    <th className="px-5 py-3">Net Pay</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Download</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {payslips.map(ps => (
                    <tr key={ps.id} className="hover:bg-[var(--bg-primary)] transition-colors">
                      <td className="px-5 py-3.5 font-semibold text-[var(--text-primary)]">
                        {ps.month_display || `${ps.month}/${ps.year}`}
                      </td>
                      <td className="px-5 py-3.5 text-[var(--text-primary)] font-mono font-medium">
                        {formatINR(ps.gross_salary)}
                      </td>
                      <td className="px-5 py-3.5 text-rose-400 font-mono">
                        {formatINR(ps.total_deductions)}
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-emerald-400">
                        {formatINR(ps.net_salary)}
                      </td>
                      <td className="px-5 py-3.5 capitalize">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          ps.status === 'paid' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 
                          'bg-[var(--status-info-bg)] text-[var(--status-info-text)] border border-[var(--border-subtle)]'
                        }`}>
                          {ps.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => handleDownloadPayslip(ps)}
                          className="btn-secondary !text-xs !py-1.5 !px-3 inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--accent-primary)]"
                          title="Download Payslip PDF"
                        >
                          <ArrowDownTrayIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                          <span>PDF</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* HOLIDAYS TAB */}
      {tab === "holidays" && (
        <div className="space-y-6 animate-fade-up">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                <CalendarIcon className="w-6 h-6 text-[var(--accent-primary)]" />
                Company Holiday Calendar
              </h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                Official company-wide declared holidays and festive non-working days.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm overflow-hidden">
            {holidays.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <CalendarIcon className="w-12 h-12 text-[var(--text-muted)] mx-auto opacity-50" />
                <h3 className="text-base font-semibold text-[var(--text-primary)]">No Holidays Listed</h3>
                <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">
                  Company holidays configured by your HR department will be displayed here.
                </p>
              </div>
            ) : (
              <table className="min-w-full divide-y divide-[var(--border-subtle)] text-sm text-left text-[var(--text-secondary)]">
                <thead className="text-xs uppercase bg-[var(--bg-primary)] text-[var(--text-muted)] font-semibold border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Holiday Name</th>
                    <th className="px-5 py-3">Day</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {holidays.map(h => {
                    const d = new Date(h.date + 'T00:00:00');
                    const dayName = !Number.isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { weekday: 'long' }) : '—';
                    return (
                      <tr key={h.id} className="hover:bg-[var(--bg-primary)] transition-colors">
                        <td className="px-5 py-3.5 font-mono font-medium text-[var(--text-primary)]">{h.date}</td>
                        <td className="px-5 py-3.5 font-semibold text-[var(--text-primary)]">{h.name}</td>
                        <td className="px-5 py-3.5 text-[var(--text-secondary)]">{dayName}</td>
                        <td className="px-5 py-3.5">
                          <span className={`px-2.5 py-0.5 rounded text-xs font-semibold ${
                            h.is_optional ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          }`}>
                            {h.is_optional ? 'Optional' : 'Mandatory'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-[var(--text-muted)]">{h.description || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ANNOUNCEMENTS TAB */}
      {tab === "announcements" && (
        <div className="space-y-6 animate-fade-up">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                <BellIcon className="w-6 h-6 text-[var(--accent-primary)] animate-pulse" /> HR Announcements & Broadcasts
              </h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">Stay updated with the latest news, updates, and instructions from the HR department.</p>
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              Showing {notifications.length} message{notifications.length !== 1 ? 's' : ''}
            </div>
          </div>

          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center space-y-4 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-8">
              <div className="p-4 bg-[var(--border-subtle)]/20 rounded-full text-[var(--accent-primary)]">
                <BellIcon className="w-12 h-12" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[var(--text-primary)]">All Caught Up</h3>
                <p className="text-sm text-[var(--text-muted)] mt-1 max-w-sm">There are no announcements or broadcasts from the HR department at this time.</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelectedAnnouncement(n)}
                  className="text-left relative group overflow-hidden rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 hover:border-[var(--accent-primary)] transition-all duration-200 shadow-sm flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                >
                  <div className="w-full">
                    <div className="flex justify-between items-start gap-4 mb-4">
                      <span className="px-3 py-1 rounded-full text-xs uppercase font-bold tracking-wider bg-[var(--action-primary-bg)] text-[var(--accent-primary)] border border-[var(--action-primary-border)]">
                        Broadcast
                      </span>
                      <span className="text-xs font-mono text-[var(--text-muted)]">
                        {new Date(n.created_at).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        })}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold font-['Outfit'] text-[var(--text-primary)] group-hover:text-[var(--accent-primary)] transition-colors mb-2 leading-snug">{n.title}</h3>
                    <p className="text-sm text-[var(--text-secondary)] line-clamp-3 leading-relaxed">{n.message}</p>
                  </div>
                  <div className="w-full mt-5 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span>Sender: <strong className="text-[var(--text-primary)] font-semibold">HR Team</strong></span>
                    <span className="font-semibold text-[var(--accent-primary)]">Read full message →</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>

      {/* TASK DETAILS MODAL */}
      <TaskDetailsModal
        isOpen={!!selectedTask}
        onClose={() => setSelectedTask(null)}
        task={selectedTask}
        onStatusChange={handleUpdateTaskStatus}
      />

      {/* LEAD OPERATIONS TAB (Conditional: has_access === true) */}
      {tab === "lead-ops" && myLeadOps?.has_access === true && (
        <div className="space-y-6 animate-fade-up">
          {/* Coordinator Banner */}
          {myLeadOps.is_coordinator && coordCampaigns.length > 0 && (
            <div className="rounded-2xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ShieldCheckIcon className="w-6 h-6 text-[var(--accent-primary)] shrink-0" />
                <div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    Group Coordinator Access Active
                  </p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Manage lead uploads, round-robin distribution, and approvals on your Campaign Board.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {coordCampaigns.map((camp) => (
                  <Link
                    key={camp.id}
                    to={`/lead-ops/campaigns/${camp.id}`}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[var(--accent-primary)] text-[var(--text-on-accent)] text-xs font-semibold"
                  >
                    <span>Open {camp.name}</span>
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Personal Mastery Ring & Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <DoubleBezelCard className="lg:col-span-5">
              <ProgressRing
                value={myLeadOps.personal_progress?.calls_completed ?? 0}
                target={Math.max(
                  (myLeadOps.personal_progress?.calls_completed ?? 0) +
                    (myLeadOps.personal_progress?.total_assigned_calls ?? 0),
                  1
                )}
                label="My Cold Call Mastery"
                sublabel={`${myLeadOps.personal_progress?.qualified_leads ?? 0} qualified • ${myLeadOps.personal_progress?.stages_completed ?? 0} stages done`}
                tone="accent"
              />
            </DoubleBezelCard>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <StatCard
                icon={PhoneIcon}
                iconBg="bg-[var(--action-primary-bg)]"
                iconColor="text-[var(--accent-primary)]"
                label="Calls Completed"
                value={myLeadOps.personal_progress?.calls_completed ?? 0}
                sub={`${myLeadOps.personal_progress?.total_assigned_calls ?? (myLeadOps.assigned_calls || []).length} in queue`}
              />
              <StatCard
                icon={CheckCircleIcon}
                iconBg="bg-[var(--status-success-bg)]"
                iconColor="text-[var(--status-success-text)]"
                label="Qualified Leads"
                valueColor="text-[var(--status-success-text)]"
                value={myLeadOps.personal_progress?.qualified_leads ?? 0}
                sub="Approved for pipeline"
              />
              <StatCard
                icon={BriefcaseIcon}
                iconBg="bg-[var(--status-warning-bg)]"
                iconColor="text-[var(--status-warning-text)]"
                label="Active Stages"
                value={myLeadOps.personal_progress?.total_assigned_stages ?? (myLeadOps.assigned_stages || []).length}
                sub={`${myLeadOps.personal_progress?.stages_completed ?? 0} completed`}
              />
            </div>
          </div>

          {/* Lead Operations 7/5 Workspace */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Today's Cold Calls */}
            <section className="xl:col-span-7 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold font-['Outfit'] text-[var(--text-primary)]">
                    Today&apos;s Cold Calls
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                    {(myLeadOps.assigned_calls || []).length}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLeadCallbackOnly((v) => !v)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      leadCallbackOnly
                        ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning-text)] border-[var(--status-warning-border)]'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    Callbacks Only
                  </button>
                  <select
                    value={leadQueueSort}
                    onChange={(e) => setLeadQueueSort(e.target.value)}
                    aria-label="Sort call queue"
                    className="min-h-[38px] rounded-xl bg-[var(--input-bg)] border border-[var(--input-border)] px-3 text-xs text-[var(--text-primary)]"
                  >
                    <option value="callbacks_first">Callbacks Due First</option>
                    <option value="new_first">New Leads First</option>
                  </select>
                </div>
              </div>

              {(!myLeadOps.assigned_calls || myLeadOps.assigned_calls.length === 0) ? (
                <EmptyState
                  useMascot={false}
                  icon={PhoneIcon}
                  title="No cold calls assigned right now"
                  description="Your coordinator or manager will assign leads to your queue."
                  className="!my-0 !border-0 !rounded-none"
                />
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {[...myLeadOps.assigned_calls]
                    .filter((l) => !leadCallbackOnly || l.latest_call_outcome === "callback")
                    .sort((a, b) => {
                      if (leadQueueSort === "callbacks_first") {
                        return (b.latest_call_outcome === "callback" ? 1 : 0) - (a.latest_call_outcome === "callback" ? 1 : 0);
                      }
                      return (b.status === "cold_call_assigned" ? 1 : 0) - (a.status === "cold_call_assigned" ? 1 : 0);
                    })
                    .map((lead) => (
                      <div
                        key={lead.id}
                        className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-[var(--bg-primary)]/50 transition-colors"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-[var(--text-primary)] truncate">{lead.name}</p>
                            <CallOutcomeBadge outcome={lead.latest_call_outcome} />
                          </div>
                          <p className="text-xs text-[var(--text-muted)] truncate">
                            {lead.company ? `${lead.company} · ` : ''}{lead.phone || 'No phone'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={`tel:${lead.phone}`}
                            aria-label={`Call ${lead.name}`}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)] transition-colors"
                          >
                            <PhoneIcon className="w-4 h-4" />
                          </a>
                          <button
                            type="button"
                            onClick={() => setLeadDrawerId(lead.id)}
                            className="min-h-[44px] px-4 rounded-xl bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] text-xs font-semibold cursor-pointer transition-colors"
                          >
                            Log Call
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>

            {/* My Approved Leads / Stages */}
            <section className="xl:col-span-5 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 flex items-center justify-between gap-3">
                <h2 className="text-base font-bold font-['Outfit'] text-[var(--text-primary)]">
                  My Approved Leads &amp; Stages
                </h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                  {(myLeadOps.assigned_stages || []).length}
                </span>
              </div>
              {(!myLeadOps.assigned_stages || myLeadOps.assigned_stages.length === 0) ? (
                <EmptyState
                  useMascot={false}
                  icon={ShieldCheckIcon}
                  title="No approved leads yet"
                  description="Once a qualified lead is approved for stage execution, its milestones will appear here."
                  className="!my-0 !border-0 !rounded-none"
                />
              ) : (
                <div className="p-4 space-y-3">
                  {myLeadOps.assigned_stages.map((lead) => (
                    <div
                      key={lead.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/40 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-bold font-['Outfit'] text-[var(--text-primary)] truncate">{lead.name}</p>
                          <p className="text-xs text-[var(--text-muted)] font-mono">{lead.phone}</p>
                        </div>
                        <LeadStatusBadge status={lead.status} />
                      </div>
                      <ul className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                        {(lead.stages || []).map((st) => {
                          const done = st.status === "completed";
                          return (
                            <li key={st.id} className="flex items-center justify-between gap-2 text-xs">
                              <span className={done ? "line-through text-[var(--text-muted)]" : "text-[var(--text-primary)]"}>
                                {st.stage_name}
                              </span>
                              <button
                                type="button"
                                disabled={lead.locked_by_manager || st.locked_by_manager}
                                onClick={async () => {
                                  try {
                                    await leadOpsApi.updateLeadStage(lead.id, st.id, {
                                      status: done ? "in_progress" : "completed",
                                    });
                                    toast.success("Stage updated");
                                    queryClient.invalidateQueries({ queryKey: ["my-lead-ops"] });
                                  } catch (err) {
                                    toast.error(err?.response?.data?.detail || "Could not update stage");
                                  }
                                }}
                                className={`min-h-[36px] px-2.5 rounded-lg border font-semibold cursor-pointer disabled:opacity-50 ${
                                  done
                                    ? "bg-[var(--status-success-bg)] text-[var(--status-success-text)] border-[var(--status-success-border)]"
                                    : "bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-default)]"
                                }`}
                              >
                                {done ? "Completed" : "Mark Done"}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* LEAVE MODAL */}
      <AppleModal
        isOpen={showLeaveModal}
        onClose={() => setShowLeaveModal(false)}
        title="Apply for Leave"
        subtitle="Submit a leave request for manager approval."
        eyebrow="Time Off"
        icon={CalendarDaysIcon}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleApplyLeave} className="space-y-4">
          <div>
            <label className="block text-sm text-[var(--text-secondary)] mb-1">Leave Type *</label>
            <select required value={leaveForm.leave_type} onChange={(e) => setLeaveForm({...leaveForm, leave_type: e.target.value})} className={ic}>
              <option value="">Select Leave Type</option>
              {leaveTypes.map(lt => <option key={lt.id} value={lt.id}>{lt.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-[var(--text-secondary)] mb-1">Start Date *</label>
              <DateInputField
                required
                name="start_date"
                min={profile?.date_of_joining || ''}
                value={leaveForm.start_date}
                onChange={(e) => setLeaveForm({...leaveForm, start_date: e.target.value})}
              />
              {profile?.date_of_joining && (
                <p className="text-xs text-[var(--accent-primary)] mt-1 font-medium">
                  Joined: {profile.date_of_joining}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm text-[var(--text-secondary)] mb-1">End Date *</label>
              <DateInputField
                required
                name="end_date"
                min={leaveForm.start_date || profile?.date_of_joining || ''}
                value={leaveForm.end_date}
                onChange={(e) => setLeaveForm({...leaveForm, end_date: e.target.value})}
              />
            </div>
          </div>
          <div>
            <label className="block text-sm text-[var(--text-secondary)] mb-1">Reason *</label>
            <textarea
              required
              placeholder="Reason for leave is required"
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({...leaveForm, reason: e.target.value})}
              rows={2}
              className={ic + " resize-none"}
            />
          </div>
          <div className="pt-4 flex justify-end gap-3 border-t border-[var(--border-default)]">
            <button type="button" onClick={() => setShowLeaveModal(false)} className="btn-secondary min-h-[44px] !text-sm cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary min-h-[44px] !text-sm cursor-pointer">{saving ? "Submitting..." : "Apply"}</button>
          </div>
        </form>
      </AppleModal>

      {/* QUERY MODAL */}
      <AppleModal
        isOpen={showQueryModal}
        onClose={() => setShowQueryModal(false)}
        title="Raise HR Query"
        subtitle="Send a confidential question to your HR team."
        eyebrow="HR Support"
        icon={ChatBubbleLeftRightIcon}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRaiseQuerySubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-[var(--text-secondary)] mb-1">Subject *</label>
            <input required type="text" value={queryForm.subject} onChange={(e) => setQueryForm({...queryForm, subject: e.target.value})} className={ic} placeholder="e.g. Salary Discrepancy" />
          </div>
          <div>
            <label className="block text-sm text-[var(--text-secondary)] mb-1">Message *</label>
            <textarea required value={queryForm.message} onChange={(e) => setQueryForm({...queryForm, message: e.target.value})} rows={4} className={ic + " resize-none"} placeholder="Describe your query..." />
          </div>
          <div className="pt-4 flex justify-end gap-3 border-t border-[var(--border-default)]">
            <button type="button" onClick={() => setShowQueryModal(false)} className="btn-secondary min-h-[44px] !text-sm cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary min-h-[44px] !text-sm cursor-pointer">{saving ? "Submitting..." : "Submit"}</button>
          </div>
        </form>
      </AppleModal>
      <AppleModal
        isOpen={Boolean(selectedAnnouncement)}
        onClose={() => setSelectedAnnouncement(null)}
        title={selectedAnnouncement?.title || 'Announcement'}
        subtitle={
          selectedAnnouncement?.created_at
            ? `HR Team · ${new Date(selectedAnnouncement.created_at).toLocaleString()}`
            : 'HR Team'
        }
        eyebrow="HR Broadcast"
        icon={BellIcon}
        maxWidth="max-w-lg"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
            {selectedAnnouncement?.message}
          </p>
          <div className="pt-3 border-t border-[var(--border-subtle)] flex justify-end">
            <button
              type="button"
              onClick={() => setSelectedAnnouncement(null)}
              className="min-h-[44px] px-5 rounded-xl bg-[var(--action-primary)] hover:bg-[var(--action-primary-hover)] text-[var(--action-primary-text)] text-sm font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </AppleModal>

      <LeadDetailDrawer
        leadId={leadDrawerId}
        onClose={() => setLeadDrawerId(null)}
        canManageLocks={false}
        hasNextLead={(() => {
          const list = myLeadOps?.assigned_calls || [];
          const idx = list.findIndex((l) => l.id === leadDrawerId);
          return idx >= 0 && idx < list.length - 1;
        })()}
        onNextLead={() => {
          const list = myLeadOps?.assigned_calls || [];
          const idx = list.findIndex((l) => l.id === leadDrawerId);
          if (idx >= 0 && idx < list.length - 1) {
            setLeadDrawerId(list[idx + 1].id);
          }
        }}
      />
    </>
  );
}
