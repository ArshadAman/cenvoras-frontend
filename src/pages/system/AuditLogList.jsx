import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  MagnifyingGlassIcon,
  UserIcon,
  ChevronRightIcon,
  AdjustmentsHorizontalIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { TableRowSkeleton } from "../../components/common/TableSkeleton";
import Pagination from "../../components/common/Pagination";
import AuditDetailDrawer from "../../components/system/AuditDetailDrawer";
import { getAuditLogs, getAuditLogFacets } from "../../api/audit";
import { formatCurrency } from "../../utils/currency";
import { formatAuditTimestamp } from "../../utils/dateFormat";

const CATEGORIES = [
  { id: "", label: "All Events" },
  { id: "sales_purchase", label: "Sales & Purchase" },
  { id: "inventory", label: "Inventory & Transfers" },
  { id: "accounting", label: "Accounting" },
  { id: "hr", label: "HR & Payroll" },
  { id: "security", label: "Team & Security" },
];

const MODEL_LABELS = {
  SalesInvoice: "Sales Bill",
  SalesInvoiceItem: "Sales Bill Line",
  SalesOrder: "Sales Order",
  Quotation: "Quotation",
  DeliveryChallan: "Delivery Challan",
  PurchaseBill: "Purchase Bill",
  PurchaseBillItem: "Purchase Bill Line",
  PurchaseOrder: "Purchase Order",
  Product: "Inventory Item",
  StockTransfer: "Stock Transfer",
  StockJournal: "Stock Journal",
  StockPoint: "Stock Point",
  BillOfMaterial: "Bill of Material",
  Customer: "Customer",
  Vendor: "Vendor",
  Payment: "Payment",
  GeneralLedgerEntry: "Accounting Entry",
  CreditNote: "Sales Return",
  DebitNote: "Purchase Return",
  User: "Team / Profile",
  Warehouse: "Warehouse",
  ProductBatch: "Batch",
  PayrollRun: "Payroll Run",
  Payslip: "Payslip",
  AttendanceRecord: "Attendance",
  Employee: "Employee",
};

const FIELD_LABELS = {
  invoice_number: "Bill No",
  bill_number: "Bill No",
  challan_number: "Challan No",
  total_amount: "Total Value",
  total_value: "Total Value",
  amount: "Amount",
  price: "Price",
  stock: "Stock Qty",
  name: "Name",
  customer_name: "Customer",
  vendor_name: "Vendor",
  invoice_date: "Bill Date",
  bill_date: "Bill Date",
  payment_status: "Payment Status",
  status: "Status",
  phone: "Phone No",
  email: "Email",
  address: "Address",
  role: "User Role",
  is_active: "Active",
  classification: "Transfer Type",
  reason: "Reason",
  reference_no: "Reference No",
  source_batch: "Source Batch",
  new_batch: "New Batch",
  split_quantity: "Split Qty",
  quality_status: "Quality Status",
};

const ACTION_META = {
  CREATE: {
    label: "ADDED",
    badge: "bg-[var(--status-success)]/15 text-[var(--status-success)] border border-[var(--status-success)]/30",
  },
  UPDATE: {
    label: "CHANGED",
    badge: "bg-[var(--status-info)]/15 text-[var(--status-info)] border border-[var(--status-info)]/30",
  },
  DELETE: {
    label: "REMOVED",
    badge: "bg-[var(--status-danger)]/15 text-[var(--status-danger)] border border-[var(--status-danger)]/30",
  },
  SPLIT: {
    label: "SPLIT",
    badge: "bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] border border-[var(--accent-primary)]/30",
  },
  ARCHIVE: {
    label: "ARCHIVED",
    badge: "bg-[var(--status-warning)]/15 text-[var(--status-warning)] border border-[var(--status-warning)]/30",
  },
  LOGIN: {
    label: "LOGIN",
    badge: "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]",
  },
  EMAIL: {
    label: "EMAIL",
    badge: "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]",
  },
  DOWNLOAD: {
    label: "EXPORT",
    badge: "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]",
  },
};

export default function AuditLogList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedLog, setSelectedLog] = useState(null);

  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const pageSize = Number(searchParams.get("page_size") || 15);
  const category = searchParams.get("category") || "";
  const action = searchParams.get("action") || "";
  const modelName = searchParams.get("model_name") || "";
  const userEmail = searchParams.get("user_email") || "";
  const dateFrom = searchParams.get("date_from") || "";
  const dateTo = searchParams.get("date_to") || "";
  const includeTechnical = searchParams.get("include_technical") === "true";
  const urlSearch = searchParams.get("search") || "";

  const [searchInput, setSearchInput] = useState(urlSearch);

  useEffect(() => {
    setSearchInput(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== urlSearch) {
        updateParams({ search: searchInput, page: 1 });
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === "" || v === null || v === undefined || v === false) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    if (next.get("page") === "1") next.delete("page");
    if (next.get("page_size") === "15") next.delete("page_size");
    setSearchParams(next, { replace: true });
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearchParams({}, { replace: true });
  };

  const queryParams = {
    page,
    page_size: pageSize,
    category,
    action,
    model_name: modelName,
    user_email: userEmail,
    date_from: dateFrom,
    date_to: dateTo,
    search: urlSearch,
    include_technical: includeTechnical ? "true" : undefined,
  };

  const { data, isLoading } = useQuery({
    queryKey: ["auditLogs", queryParams],
    queryFn: () => getAuditLogs(queryParams),
    keepPreviousData: true,
  });

  const { data: facets } = useQuery({
    queryKey: ["auditLogFacets"],
    queryFn: getAuditLogFacets,
    staleTime: 60_000,
  });

  const logs = Array.isArray(data) ? data : data?.results || data?.data || [];
  const totalCount = data?.count ?? logs.length;
  const totalPages = data?.total_pages || 1;
  const currentPage = data?.current_page || page;

  const hasActiveFilters = Boolean(
    category || action || modelName || userEmail || dateFrom || dateTo || urlSearch || includeTechnical
  );

  const formatTimestamp = (value) => formatAuditTimestamp(value);

  const formatValue = (field, val) => {
    if (val === null || val === undefined || val === "") return "—";
    if (typeof val === "boolean") return val ? "Yes" : "No";
    if (typeof val === "object") {
      if (val.name) return String(val.name);
      if (val.bill_number) return String(val.bill_number);
      if (val.invoice_number) return String(val.invoice_number);
      if (val.email) return String(val.email);
      if (val.old !== undefined || val.new !== undefined) {
        return `${formatValue(field, val.old)} → ${formatValue(field, val.new)}`;
      }
      const keys = Object.keys(val);
      if (keys.length <= 3) {
        return keys.map((k) => `${FIELD_LABELS[k] || k}: ${formatValue(k, val[k])}`).join("; ");
      }
      return `${keys.length} fields`;
    }
    if (field.includes("amount") || field.includes("price") || field.includes("total_value") || field === "total_revenue") {
      const num = Number(val);
      if (!Number.isNaN(num)) return formatCurrency(num);
    }
    const s = String(val);
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) {
      return `${s.slice(0, 8)}…`;
    }
    return s;
  };

  const renderChangesPreview = (log) => {
    const entries = Object.entries(log.changes || {}).filter(
      ([k, v]) => !String(k).startsWith("_") && k !== "before" && k !== "after" && v !== "" && v !== null && v !== undefined
    );
    if (entries.length === 0) {
      return <span className="text-[var(--text-muted)] italic text-xs">View event details</span>;
    }

    const visible = entries.slice(0, 2);
    const remaining = entries.length - visible.length;

    return (
      <div className="space-y-1 text-xs">
        {visible.map(([field, val]) => {
          const label = FIELD_LABELS[field] || field;
          const isDiff = typeof val === "object" && val !== null && ("old" in val || "new" in val);
          const setOnly = isDiff && (val.set_only || val.old === null || val.old === undefined);

          if (isDiff && !setOnly) {
            return (
              <div key={field} className="flex flex-wrap items-center gap-1.5 leading-tight">
                <span className="text-[var(--text-muted)]">{label}:</span>
                <span className="text-[var(--status-danger)] line-through px-1 py-0.5 bg-[var(--status-danger)]/10 rounded">
                  {formatValue(field, val.old)}
                </span>
                <span className="text-[var(--text-muted)]">→</span>
                <span className="text-[var(--status-success)] font-semibold px-1 py-0.5 bg-[var(--status-success)]/10 rounded">
                  {formatValue(field, val.new)}
                </span>
              </div>
            );
          }

          return (
            <div key={field} className="truncate max-w-[260px]">
              <span className="text-[var(--text-muted)]">{label}:</span>{" "}
              <span className="text-[var(--text-secondary)] font-medium">
                {formatValue(field, isDiff ? val.new : val)}
              </span>
            </div>
          );
        })}
        {remaining > 0 && (
          <span className="inline-block text-[11px] font-medium text-[var(--accent-primary)]">
            +{remaining} more {remaining === 1 ? "field" : "fields"} →
          </span>
        )}
      </div>
    );
  };

  const startRow = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRow = Math.min(currentPage * pageSize, totalCount);

  return (
    <>
      <div className="p-6 md:p-10 space-y-6 animate-fade-up">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] mb-1.5">
              Audit History
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Track every business change, stock movement, and security event with full field-level history.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeTechnical}
              onChange={(e) => updateParams({ include_technical: e.target.checked ? "true" : "", page: 1 })}
              className="rounded border-[var(--border-subtle)]"
            />
            <AdjustmentsHorizontalIcon className="w-4 h-4 text-[var(--text-muted)]" />
            Show Technical Logs
          </label>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id || "all"}
                type="button"
                onClick={() => updateParams({ category: cat.id, model_name: "", page: 1 })}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors duration-150 cursor-pointer ${
                  active
                    ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)] border-[var(--accent-primary)]"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Filter Bar */}
        <div className="bento-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Search
            </label>
            <div className="relative">
              <MagnifyingGlassIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search challan, bill, product, user..."
                className="w-full pl-9 pr-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Action
            </label>
            <select
              value={action}
              onChange={(e) => updateParams({ action: e.target.value, page: 1 })}
              className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
            >
              <option value="">All Actions</option>
              {(facets?.actions || ["CREATE", "UPDATE", "DELETE", "SPLIT", "ARCHIVE", "LOGIN"]).map((act) => (
                <option key={act} value={act}>
                  {ACTION_META[act]?.label || act}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Type
            </label>
            <select
              value={modelName}
              onChange={(e) => updateParams({ model_name: e.target.value, page: 1 })}
              className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
            >
              <option value="">All Types</option>
              {(facets?.model_names || Object.keys(MODEL_LABELS)).map((m) => (
                <option key={m} value={m}>
                  {MODEL_LABELS[m] || m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Done By
            </label>
            <select
              value={userEmail}
              onChange={(e) => updateParams({ user_email: e.target.value, page: 1 })}
              className="w-full px-3 py-2 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
            >
              <option value="">All Users</option>
              {(facets?.users || []).map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 items-end">
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                From
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => updateParams({ date_from: e.target.value, page: 1 })}
                className="w-full px-2.5 py-2 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            <div className="flex-1 min-w-0">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                To
              </label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => updateParams({ date_to: e.target.value, page: 1 })}
                className="w-full px-2.5 py-2 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Reset filters"
                className="p-2 rounded-lg border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)] transition-colors cursor-pointer"
              >
                <XMarkIcon className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left">
              <thead className="bg-[var(--bg-primary)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="p-4 text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Time</th>
                  <th className="p-4 text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Done By</th>
                  <th className="p-4 text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider text-center">Action</th>
                  <th className="p-4 text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Type</th>
                  <th className="p-4 text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Record</th>
                  <th className="p-4 text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">Details</th>
                  <th className="p-4 w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {isLoading ? (
                  <TableRowSkeleton rows={6} columns={7} />
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-16 text-center text-[var(--text-muted)] text-sm">
                      {hasActiveFilters ? "No audit events match your current filters." : "No activity recorded yet."}
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => {
                    const meta = ACTION_META[log.action] || {
                      label: log.action,
                      badge: "bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]",
                    };
                    return (
                      <tr
                        key={log.id}
                        tabIndex={0}
                        onClick={() => setSelectedLog(log)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedLog(log);
                          }
                        }}
                        className="hover:bg-[var(--bg-primary)] transition-colors duration-150 cursor-pointer group focus:outline-none focus:bg-[var(--bg-primary)]"
                      >
                        <td className="p-4 text-xs text-[var(--text-muted)] whitespace-nowrap tabular-nums">
                          {formatTimestamp(log.timestamp)}
                        </td>
                        <td className="p-4 max-w-[190px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 shrink-0 rounded-full bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 flex items-center justify-center">
                              <UserIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-[var(--text-primary)] truncate" title={log.user_email || "System"}>
                                {log.user_email?.split("@")[0] || "System"}
                              </p>
                              <p className="text-xs text-[var(--text-muted)] truncate font-mono" title={log.ip_address || "Cloud"}>
                                {log.ip_address || "Cloud"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="p-4 text-center whitespace-nowrap">
                          <span className={`inline-block px-2.5 py-1 rounded-md text-xs font-bold tracking-wider uppercase ${meta.badge}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          <span className="text-xs font-semibold text-[var(--accent-primary)] bg-[var(--accent-primary)]/10 px-2.5 py-1 rounded-md border border-[var(--accent-primary)]/20">
                            {MODEL_LABELS[log.model_name] || log.model_name}
                          </span>
                        </td>
                        <td className="p-4 text-sm max-w-[230px]">
                          <p className="text-[var(--text-primary)] font-semibold truncate text-xs" title={log.object_repr}>
                            {log.object_repr || `${MODEL_LABELS[log.model_name] || log.model_name}`}
                          </p>
                        </td>
                        <td className="p-4">
                          {renderChangesPreview(log)}
                        </td>
                        <td className="p-4 text-right">
                          <ChevronRightIcon className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors" />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pagination & Page Size Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
            <span className="tabular-nums">
              Showing {startRow}–{endRow} of {totalCount} events
            </span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => updateParams({ page_size: Number(e.target.value), page: 1 })}
              className="px-2.5 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg text-xs text-[var(--text-primary)] outline-none"
            >
              <option value={15}>15 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
          <div className="[&>div]:mt-0">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={(nextPage) => updateParams({ page: nextPage })}
            />
          </div>
        </div>
      </div>

      <AuditDetailDrawer
        log={selectedLog}
        onClose={() => setSelectedLog(null)}
        modelLabels={MODEL_LABELS}
        fieldLabels={FIELD_LABELS}
        actionMeta={ACTION_META}
        formatTimestamp={formatTimestamp}
        formatValue={formatValue}
      />
    </>
  );
}
