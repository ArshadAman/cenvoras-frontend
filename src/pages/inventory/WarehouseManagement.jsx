import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createPortal } from "react-dom";
import { getWarehouses, createWarehouse, getStockPoints } from "../../api/inventory";
import { updateWarehouse, deleteWarehouse, archiveWarehouse, restoreWarehouse } from "../../api/reports";
import { toast } from "react-toastify";
import {
  BuildingStorefrontIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  ArchiveBoxIcon,
  ArrowPathIcon,
  XMarkIcon,
  CheckIcon,
  MapPinIcon,
  CubeIcon,
  InformationCircleIcon,
  TagIcon,
} from "@heroicons/react/24/outline";

const GST_STATE_PREFIX = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan",
  "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh",
  "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura",
  "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand",
  "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra",
  "29": "Karnataka", "30": "Goa", "31": "Lakshadweep", "32": "Kerala",
  "33": "Tamil Nadu", "34": "Puducherry", "35": "Andaman & Nicobar Islands",
  "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};

const EMPTY_FORM = {
  name: "",
  code: "",
  address: "",
  state: "",
  gstin: "",
  dl_number_20b: "",
  dl_number_21b: "",
  dl_expiry_date: "",
  contact_person: "",
  phone: "",
  email: "",
  warehouse_type: "godown",
  is_active: true,
};

// Batch Detail Modal
function BatchStockModal({ batch, warehouseName, onClose }) {
  if (!batch) return null;
  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl animate-fade-up overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[var(--accent-primary)]/15 rounded-xl">
              <TagIcon className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Batch Details</h2>
              <p className="text-xs text-[var(--text-muted)]">Warehouse: {warehouseName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-primary)] rounded-xl transition-colors">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[var(--bg-primary)]/50 border border-[var(--border-subtle)] rounded-xl p-3 col-span-2">
              <div className="text-xs text-[var(--text-muted)] mb-1">Product</div>
              <div className="text-[var(--text-primary)] font-bold text-lg">{batch.product_name || batch.batch?.product_name || "—"}</div>
              {(batch.product_id || batch.batch?.product) && (
                <div className="text-xs text-[var(--text-muted)] mt-0.5">ID: {batch.product_id || batch.batch?.product}</div>
              )}
            </div>
            <div className="bg-[var(--bg-primary)]/50 border border-[var(--border-subtle)] rounded-xl p-3">
              <div className="text-xs text-[var(--text-muted)] mb-1">Batch Number</div>
              <div className="text-[var(--accent-primary)] font-bold">{batch.batch_number || batch.batch?.batch_number || "—"}</div>
            </div>
            <div className="bg-[var(--bg-primary)]/50 border border-[var(--border-subtle)] rounded-xl p-3">
              <div className="text-xs text-[var(--text-muted)] mb-1">Quantity</div>
              <div className={`font-bold text-xl ${batch.quantity > 0 ? "text-green-500" : "text-red-500"}`}>
                {batch.quantity}
              </div>
            </div>
            {(batch.expiry_date || batch.batch?.expiry_date) && (
              <div className="bg-[var(--bg-primary)]/50 border border-[var(--border-subtle)] rounded-xl p-3">
                <div className="text-xs text-[var(--text-muted)] mb-1">Expiry Date</div>
                <div className="text-amber-500 font-medium">
                  {new Date(batch.expiry_date || batch.batch?.expiry_date).toLocaleDateString("en-IN")}
                </div>
              </div>
            )}
            {(batch.manufacturing_date || batch.batch?.manufacturing_date) && (
              <div className="bg-[var(--bg-primary)]/50 border border-[var(--border-subtle)] rounded-xl p-3">
                <div className="text-xs text-[var(--text-muted)] mb-1">Mfg. Date</div>
                <div className="text-[var(--text-secondary)] font-medium">
                  {new Date(batch.manufacturing_date || batch.batch?.manufacturing_date).toLocaleDateString("en-IN")}
                </div>
              </div>
            )}
            <div className="bg-[var(--bg-primary)]/50 border border-[var(--border-subtle)] rounded-xl p-3 col-span-2">
              <div className="text-xs text-[var(--text-muted)] mb-1">Last Updated</div>
              <div className="text-[var(--text-secondary)] font-medium">
                {batch.last_updated ? new Date(batch.last_updated).toLocaleString("en-IN") : "—"}
              </div>
            </div>
            {batch.notes && (
              <div className="bg-[var(--bg-primary)]/50 border border-[var(--border-subtle)] rounded-xl p-3 col-span-2">
                <div className="text-xs text-[var(--text-muted)] mb-1">Notes</div>
                <div className="text-[var(--text-secondary)] text-sm leading-relaxed">{batch.notes}</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function WarehouseManagement() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [statusFilter, setStatusFilter] = useState("active");
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiveReason, setArchiveReason] = useState("");
  const [archiveError, setArchiveError] = useState("");
  const [expandedWarehouse, setExpandedWarehouse] = useState(null);
  const [error, setError] = useState("");
  const [viewBatch, setViewBatch] = useState(null);

  // Fetch warehouses
  const { data: warehouses = [], isLoading } = useQuery({
    queryKey: ["warehouses"],
    queryFn: getWarehouses,
  });

  const allWarehouses = Array.isArray(warehouses)
    ? warehouses
    : warehouses.results || [];

  const warehouseList = allWarehouses.filter((wh) => {
    if (statusFilter === "active") return wh.is_active !== false;
    if (statusFilter === "archived") return wh.is_active === false;
    return true;
  });

  // Fetch stock points for expanded warehouse
  const { data: stockPoints = [], isLoading: stockLoading, isError: stockError } = useQuery({
    queryKey: ["stockPoints", expandedWarehouse],
    queryFn: () => getStockPoints({ warehouse: expandedWarehouse }),
    enabled: !!expandedWarehouse,
  });

  const stockList = Array.isArray(stockPoints)
    ? stockPoints
    : stockPoints.results || [];

  const extractErr = (err, fallback) => {
    const d = err?.response?.data;
    if (!d) return fallback;
    if (typeof d.error === "string") return d.error;
    for (const key of ["name", "code", "gstin", "email", "non_field_errors"]) {
      if (Array.isArray(d[key]) && d[key][0]) return d[key][0];
    }
    return fallback;
  };

  // Mutations
  const createMutation = useMutation({
    mutationFn: createWarehouse,
    onSuccess: () => {
      queryClient.invalidateQueries(["warehouses"]);
      resetForm();
    },
    onError: (err) => setError(extractErr(err, "Failed to create warehouse.")),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateWarehouse(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(["warehouses"]);
      resetForm();
    },
    onError: (err) => setError(extractErr(err, "Failed to update warehouse.")),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteWarehouse,
    onSuccess: () => {
      queryClient.invalidateQueries(["warehouses"]);
      toast.success("Warehouse deleted.");
    },
    onError: (err, id) => {
      if (err?.response?.status === 409) {
        const wh = allWarehouses.find((w) => w.id === id);
        setArchiveTarget(wh || { id, name: "Warehouse" });
        setArchiveReason("");
        setArchiveError(err.response?.data?.error || "Warehouse has dependencies; archive it instead.");
      } else {
        const msg = extractErr(err, "Failed to delete warehouse.");
        toast.error(msg);
        setError(msg);
      }
    },
  });

  const archiveMutation = useMutation({
    mutationFn: ({ id, reason }) => archiveWarehouse(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries(["warehouses"]);
      setArchiveTarget(null);
      setArchiveReason("");
      setArchiveError("");
    },
    onError: (err) => setArchiveError(extractErr(err, "Failed to archive warehouse.")),
  });

  const restoreMutation = useMutation({
    mutationFn: restoreWarehouse,
    onSuccess: () => {
      queryClient.invalidateQueries(["warehouses"]);
    },
  });

  const resetForm = () => {
    setShowForm(false);
    setEditingWarehouse(null);
    setFormData(EMPTY_FORM);
    setError("");
  };

  const handleEdit = (wh) => {
    setEditingWarehouse(wh);
    setFormData({
      name: wh.name || "",
      code: wh.code || "",
      address: wh.address || "",
      state: wh.state || "",
      gstin: wh.gstin || "",
      dl_number_20b: wh.dl_number_20b || "",
      dl_number_21b: wh.dl_number_21b || "",
      dl_expiry_date: wh.dl_expiry_date || "",
      contact_person: wh.contact_person || "",
      phone: wh.phone || "",
      email: wh.email || "",
      warehouse_type: wh.warehouse_type || "godown",
      is_active: wh.is_active !== false,
    });
    setShowForm(true);
    setError("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    if (!formData.name.trim()) {
      setError("Warehouse name is required.");
      return;
    }
    const payload = {
      ...formData,
      dl_expiry_date: formData.dl_expiry_date || null,
    };
    if (editingWarehouse) {
      updateMutation.mutate({ id: editingWarehouse.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDelete = (wh) => {
    if (window.confirm(`Delete warehouse "${wh.name}"? If it has stock or transfers, you will be prompted to archive it instead.`)) {
      deleteMutation.mutate(wh.id);
    }
  };

  const expandedWarehouseName = warehouseList.find((w) => w.id === expandedWarehouse)?.name;

  return (
    <>
      <div className="p-6 md:p-10 space-y-8 animate-fade-up">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[var(--text-primary)] mb-1 flex items-center gap-3">
              <BuildingStorefrontIcon className="w-8 h-8 text-[var(--accent-primary)]" />
              Godown / Multi-Store
            </h1>
            <p className="text-[var(--text-muted)] text-sm">
              Manage warehouses, godowns, and view stock distribution.
            </p>
          </div>
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="btn-primary text-sm py-2 px-4 flex items-center gap-2"
          >
            <PlusIcon className="h-4 w-4" />
            <span>Add Warehouse</span>
          </button>
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-2">
          {["active", "archived", "all"].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize border transition-colors ${
                statusFilter === tab
                  ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)] border-[var(--accent-primary)]"
                  : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Add/Edit Form */}
        {showForm && (
          <div className="bento-card p-6">
            <h2 className="text-lg font-bold text-[var(--text-primary)] mb-4">
              {editingWarehouse ? "Edit Warehouse" : "New Warehouse"}
            </h2>
            {error && (
              <div className="p-3 mb-4 bg-red-500/10 border border-red-500/30 rounded-lg text-red-500 text-sm">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Warehouse Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Main Godown"
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Warehouse Code</label>
                  <input
                    type="text"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. WH-BBSR-01"
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Warehouse Type</label>
                  <select
                    value={formData.warehouse_type}
                    onChange={(e) => setFormData({ ...formData, warehouse_type: e.target.value })}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm focus:border-[var(--accent-primary)] outline-none"
                  >
                    <option value="main">Main Warehouse</option>
                    <option value="godown">Godown</option>
                    <option value="store">Retail Store</option>
                    <option value="cold_storage">Cold Storage</option>
                    <option value="transit">Transit Hub</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">GSTIN (Optional)</label>
                  <input
                    type="text"
                    maxLength={15}
                    value={formData.gstin}
                    onChange={(e) => {
                      const val = e.target.value.toUpperCase();
                      const inferred = val.length >= 2 ? GST_STATE_PREFIX[val.slice(0, 2)] : "";
                      setFormData({
                        ...formData,
                        gstin: val,
                        state: inferred || formData.state,
                      });
                    }}
                    placeholder="15-digit GSTIN (blank = company)"
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">State</label>
                  <select
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm focus:border-[var(--accent-primary)] outline-none"
                  >
                    <option value="">Select State</option>
                    {Object.values(GST_STATE_PREFIX).sort().map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Address</label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="e.g. Plot 12, Industrial Area"
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Drug License 20B (Optional)</label>
                  <input
                    type="text"
                    value={formData.dl_number_20b}
                    onChange={(e) => setFormData({ ...formData, dl_number_20b: e.target.value })}
                    placeholder="e.g. MH-MZ2-123456"
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Drug License 21B (Optional)</label>
                  <input
                    type="text"
                    value={formData.dl_number_21b}
                    onChange={(e) => setFormData({ ...formData, dl_number_21b: e.target.value })}
                    placeholder="e.g. MH-MZ2-654321"
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">DL Expiry Date</label>
                  <input
                    type="date"
                    value={formData.dl_expiry_date}
                    onChange={(e) => setFormData({ ...formData, dl_expiry_date: e.target.value })}
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm focus:border-[var(--accent-primary)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={formData.contact_person}
                    onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                    placeholder="Manager name"
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Phone</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 ..."
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="warehouse@company.in"
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-2.5 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="rounded border-[var(--border-subtle)]"
                  />
                  Active warehouse
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={createMutation.isPending || updateMutation.isPending}
                    className="btn-primary px-5 py-2.5 rounded-lg text-sm font-bold flex items-center gap-2 disabled:opacity-50"
                  >
                    <CheckIcon className="w-4 h-4" />
                    {editingWarehouse ? "Update" : "Create"}
                  </button>
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-4 py-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] text-sm hover:bg-[var(--bg-primary)]"
                  >
                    <XMarkIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* Warehouse Grid */}
        {isLoading ? (
          <div className="text-center py-20 text-gray-500">
            Loading warehouses...
          </div>
        ) : warehouseList.length === 0 ? (
          <div className="bento-card p-12 text-center">
            <BuildingStorefrontIcon className="w-16 h-16 text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-gray-400 mb-2">
              No Warehouses Yet
            </h3>
            <p className="text-gray-500 text-sm mb-6">
              Create your first warehouse or godown to start tracking stock
              across locations.
            </p>
            <button
              onClick={() => setShowForm(true)}
              className="btn-primary text-sm py-2 px-4"
            >
              <PlusIcon className="w-4 h-4" /> Add Warehouse
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {warehouseList.map((wh) => (
              <div
                key={wh.id}
                className={`bento-card p-6 cursor-pointer transition-all duration-300 hover:scale-[1.02] ${
                  expandedWarehouse === wh.id
                    ? "ring-2 ring-[var(--accent-primary)]/50"
                    : ""
                }`}
                onClick={() =>
                  setExpandedWarehouse(
                    expandedWarehouse === wh.id ? null : wh.id
                  )
                }
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-[var(--accent-primary)]/15">
                      <BuildingStorefrontIcon className="w-6 h-6 text-[var(--accent-primary)]" />
                    </div>
                    <div>
                      <h3 className="text-[var(--text-primary)] font-bold text-lg">
                        {wh.name}
                      </h3>
                      {wh.address && (
                        <p className="text-[var(--text-muted)] text-xs flex items-center gap-1 mt-0.5">
                          <MapPinIcon className="w-3 h-3" /> {wh.address}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => handleEdit(wh)}
                      className="p-2 rounded-lg hover:bg-[var(--bg-primary)] transition-colors"
                      title="Edit"
                    >
                      <PencilIcon className="w-4 h-4 text-[var(--text-muted)] hover:text-[var(--text-primary)]" />
                    </button>
                    {wh.is_active ? (
                      <button
                        onClick={() => {
                          setArchiveTarget(wh);
                          setArchiveReason("");
                          setArchiveError("");
                        }}
                        className="p-2 rounded-lg hover:bg-amber-500/10 transition-colors"
                        title="Archive"
                      >
                        <ArchiveBoxIcon className="w-4 h-4 text-[var(--text-muted)] hover:text-amber-500" />
                      </button>
                    ) : (
                      <button
                        onClick={() => restoreMutation.mutate(wh.id)}
                        className="p-2 rounded-lg hover:bg-green-500/10 transition-colors"
                        title="Restore"
                      >
                        <ArrowPathIcon className="w-4 h-4 text-[var(--text-muted)] hover:text-green-500" />
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(wh)}
                      className="p-2 rounded-lg hover:bg-red-500/10 transition-colors"
                      title="Delete"
                    >
                      <TrashIcon className="w-4 h-4 text-[var(--text-muted)] hover:text-red-500" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-bold ${
                      wh.is_active
                        ? "bg-green-500/20 text-green-500"
                        : "bg-[var(--bg-primary)] text-[var(--text-muted)]"
                    }`}
                  >
                    {wh.is_active ? "Active" : "Archived"}
                  </span>
                  {wh.code && (
                    <span className="px-2 py-0.5 rounded text-xs font-mono bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                      {wh.code}
                    </span>
                  )}
                  {wh.gstin && (
                    <span className="px-2 py-0.5 rounded text-xs font-mono bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                      {wh.gstin}
                    </span>
                  )}
                  {(wh.dl_number_20b || wh.dl_number_21b) && (
                    <span className="px-2 py-0.5 rounded text-xs font-mono bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                      DL: {[wh.dl_number_20b, wh.dl_number_21b].filter(Boolean).join(" / ")}
                    </span>
                  )}
                  {wh.state && (
                    <span className="px-2 py-0.5 rounded text-xs bg-[var(--bg-primary)] text-[var(--text-secondary)]">
                      {wh.state}
                    </span>
                  )}
                  {wh.total_quantity !== undefined && (
                    <span className="px-2 py-0.5 rounded text-xs font-mono font-semibold bg-[var(--accent-primary)]/10 text-[var(--accent-primary)]">
                      Stock: {Number(wh.total_quantity || 0).toLocaleString("en-IN")}
                    </span>
                  )}
                  <span className="text-xs text-[var(--text-muted)] ml-auto">
                    Click to view stock
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Stock Points for Expanded Warehouse */}
        {expandedWarehouse && (
          <div className="bento-card overflow-hidden animate-fade-up">
            <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/50 flex items-center gap-2">
              <CubeIcon className="w-5 h-5 text-[var(--accent-primary)]" />
              <h2 className="text-sm font-semibold text-[var(--text-primary)] uppercase tracking-wider">
                Stock in {expandedWarehouseName}
              </h2>
              <span className="ml-auto text-xs text-[var(--text-muted)] flex items-center gap-1">
                <InformationCircleIcon className="w-4 h-4" />
                Click a row for batch details
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left">
                <thead className="bg-[var(--bg-primary)] border-b border-[var(--border-subtle)]">
                  <tr className="border-b border-[var(--border-subtle)]">
                    <th className="p-4 text-xs font-bold text-[var(--text-muted)] uppercase">
                      Product
                    </th>
                    <th className="p-4 text-xs font-bold text-[var(--text-muted)] uppercase">
                      Batch
                    </th>
                    <th className="p-4 text-xs font-bold text-[var(--text-muted)] uppercase text-right">
                      Quantity
                    </th>
                    <th className="p-4 text-xs font-bold text-[var(--text-muted)] uppercase">
                      Last Updated
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stockLoading ? (
                    <tr>
                      <td colSpan="4" className="p-8 text-center text-[var(--text-muted)]">
                        Loading warehouse stock...
                      </td>
                    </tr>
                  ) : stockError ? (
                    <tr>
                      <td colSpan="4" className="p-8 text-center text-rose-500">
                        Failed to load stock for this warehouse.
                      </td>
                    </tr>
                  ) : stockList.length === 0 ? (
                    <tr>
                      <td
                        colSpan="4"
                        className="p-8 text-center text-[var(--text-muted)]"
                      >
                        No stock recorded in this warehouse.
                      </td>
                    </tr>
                  ) : (
                    stockList.map((sp, idx) => (
                      <tr
                        key={idx}
                        className="hover:bg-[var(--bg-primary)] transition-colors cursor-pointer"
                        onClick={() => setViewBatch(sp)}
                      >
                        <td className="p-4">
                          <div className="text-sm text-[var(--text-primary)] font-semibold">
                            {sp.product_name || sp.batch?.product_name || "—"}
                          </div>
                          {(sp.product_id || sp.batch?.product) && (
                            <div className="text-xs text-[var(--text-muted)] mt-0.5">
                              ID: {sp.product_id || sp.batch?.product}
                            </div>
                          )}
                        </td>
                        <td className="p-4">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/30 rounded-lg text-[var(--accent-primary)] text-xs font-bold">
                            <TagIcon className="w-3 h-3" />
                            {sp.batch_number || sp.batch?.batch_number || "—"}
                          </span>
                        </td>
                        <td
                          className={`p-4 text-sm font-bold text-right ${
                            sp.quantity > 0 ? "text-green-500" : "text-red-500"
                          }`}
                        >
                          {sp.quantity}
                        </td>
                        <td className="p-4 text-sm text-[var(--text-muted)]">
                          {sp.last_updated
                            ? new Date(sp.last_updated).toLocaleDateString("en-IN")
                            : "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Batch Detail Modal */}
      <BatchStockModal
        batch={viewBatch}
        warehouseName={expandedWarehouseName}
        onClose={() => setViewBatch(null)}
      />

      {/* Archive Reason Modal */}
      {archiveTarget && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setArchiveTarget(null)} />
          <div className="relative w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">Archive Warehouse: {archiveTarget.name}</h3>
            {archiveError && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-amber-500 text-xs">
                {archiveError}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Archive Reason *</label>
              <input
                type="text"
                value={archiveReason}
                onChange={(e) => setArchiveReason(e.target.value)}
                placeholder="e.g. Godown closed / merged"
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="px-4 py-2 rounded-lg border border-[var(--border-subtle)] text-sm text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={archiveMutation.isPending || !archiveReason.trim()}
                onClick={() => archiveMutation.mutate({ id: archiveTarget.id, reason: archiveReason.trim() })}
                className="btn-primary px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                {archiveMutation.isPending ? "Archiving..." : "Archive Warehouse"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
