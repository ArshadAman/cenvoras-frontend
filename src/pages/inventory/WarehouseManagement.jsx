import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createPortal } from "react-dom";
import { getWarehouses, createWarehouse, getStockPoints } from "../../api/inventory";
import { updateWarehouse, deleteWarehouse } from "../../api/reports";
import { toast } from "react-toastify";
import {
  BuildingStorefrontIcon,
  PlusIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
  CheckIcon,
  MapPinIcon,
  CubeIcon,
  InformationCircleIcon,
  TagIcon,
} from "@heroicons/react/24/outline";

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
  const [formData, setFormData] = useState({ name: "", address: "", gstin: "" });
  const [expandedWarehouse, setExpandedWarehouse] = useState(null);
  const [error, setError] = useState("");
  const [viewBatch, setViewBatch] = useState(null);

  // Fetch warehouses
  const { data: warehouses = [], isLoading } = useQuery({
    queryKey: ["warehouses"],
    queryFn: getWarehouses,
  });

  const warehouseList = Array.isArray(warehouses)
    ? warehouses
    : warehouses.results || [];

  // Fetch stock points for expanded warehouse
  const { data: stockPoints = [] } = useQuery({
    queryKey: ["stockPoints", expandedWarehouse],
    queryFn: () => getStockPoints({ warehouse: expandedWarehouse }),
    enabled: !!expandedWarehouse,
  });

  const stockList = Array.isArray(stockPoints)
    ? stockPoints
    : stockPoints.results || [];

  // Mutations
  const createMutation = useMutation({
    mutationFn: createWarehouse,
    onSuccess: () => {
      queryClient.invalidateQueries(["warehouses"]);
      resetForm();
    },
    onError: (err) =>
      setError(err.response?.data?.name?.[0] || "Failed to create warehouse."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateWarehouse(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(["warehouses"]);
      resetForm();
    },
    onError: (err) =>
      setError(err.response?.data?.name?.[0] || "Failed to update warehouse."),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteWarehouse,
    onSuccess: () => {
      queryClient.invalidateQueries(["warehouses"]);
      toast.success("Warehouse deleted.");
    },
    onError: (err) => {
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.error ||
        "Cannot delete this warehouse because it has linked stock transfers or inventory.";
      toast.error(msg);
    },
  });

  const resetForm = () => {
    setShowForm(false);
    setEditingWarehouse(null);
    setFormData({ name: "", address: "", gstin: "" });
    setError("");
  };

  const handleEdit = (wh) => {
    setEditingWarehouse(wh);
    setFormData({ name: wh.name, address: wh.address || "", gstin: wh.gstin || "" });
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
    if (editingWarehouse) {
      updateMutation.mutate({ id: editingWarehouse.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleDelete = (wh) => {
    if (window.confirm(`Delete warehouse "${wh.name}"? This cannot be undone.`)) {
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
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Warehouse Name *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="e.g. Main Godown, Cold Storage #2"
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) =>
                    setFormData({ ...formData, address: e.target.value })
                  }
                  placeholder="e.g. Plot 12, Industrial Area"
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                  GSTIN (optional)
                </label>
                <input
                  type="text"
                  maxLength={15}
                  value={formData.gstin}
                  onChange={(e) =>
                    setFormData({ ...formData, gstin: e.target.value.toUpperCase() })
                  }
                  placeholder="Blank = company GSTIN"
                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none uppercase"
                />
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="btn-primary px-5 py-3 rounded-lg text-sm font-bold flex items-center gap-2 disabled:opacity-50"
                >
                  <CheckIcon className="w-4 h-4" />
                  {editingWarehouse ? "Update" : "Create"}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] text-sm hover:bg-[var(--bg-primary)]"
                >
                  <XMarkIcon className="w-4 h-4" />
                </button>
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
                    <button
                      onClick={() => handleDelete(wh)}
                      className="p-2 rounded-lg hover:bg-red-500/10 transition-colors"
                      title="Delete"
                    >
                      <TrashIcon className="w-4 h-4 text-[var(--text-muted)] hover:text-red-500" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-3">
                  <span
                    className={`px-2 py-0.5 rounded text-xs font-bold ${
                      wh.is_active
                        ? "bg-green-500/20 text-green-500"
                        : "bg-[var(--bg-primary)] text-[var(--text-muted)]"
                    }`}
                  >
                    {wh.is_active ? "Active" : "Inactive"}
                  </span>
                  {wh.gstin && (
                    <span className="px-2 py-0.5 rounded text-xs font-mono bg-[var(--bg-primary)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                      {wh.gstin}
                    </span>
                  )}
                  <span className="text-xs text-[var(--text-muted)]">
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
                  {stockList.length === 0 ? (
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
    </>
  );
}
