import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Formik, Form, Field, FieldArray, ErrorMessage } from "formik";
import * as Yup from "yup";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getWarehouses, getProducts, getStockPoints, getStockMovements, createStockMovement, previewStockTransfer, printTransferChallan, reverseStockTransfer, deleteStockTransfer } from "../../api/inventory";
import { toast } from "react-toastify";
import { 
  XMarkIcon, 
  ArrowsRightLeftIcon, 
  PlusIcon,
  TrashIcon,
  PrinterIcon,
  ClockIcon,
  ArrowUturnLeftIcon,
  TruckIcon,
} from "@heroicons/react/24/outline";
import CompliancePanel from "../compliance/CompliancePanel";

// Schema
const transferSchema = Yup.object().shape({
  source_warehouse: Yup.string().required("Source Warehouse is required"),
  destination_warehouse: Yup.string()
    .required("Destination Warehouse is required")
    .notOneOf([Yup.ref('source_warehouse')], "Source and Destination cannot be the same"),
  transfer_date: Yup.string().required("Transfer Date is required"),
  items: Yup.array()
    .transform((val, orig) => {
      const filled = Array.isArray(orig) ? orig.filter((r) => r?.product || r?.batch) : [];
      return filled.length > 0 ? filled : orig;
    })
    .of(
      Yup.object().shape({
        product: Yup.string().required("Product is required"),
        batch: Yup.string().required("Batch is required"),
        quantity: Yup.number()
          .typeError("Quantity is required")
          .required("Quantity is required")
          .moreThan(0, "Quantity must be greater than 0")
      })
    )
    .min(1, "At least one item is required")
});

function newIdempotencyKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `tr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function StockTransfer({ onClose }) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("new");
  const [sourceId, setSourceId] = useState(null);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  // Pre-save warnings (e.g. e-way bill above ₹50k) & intra/inter-state classification; the second click confirms.
  const [preview, setPreview] = useState(null);
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState("");
  const [ewbTarget, setEwbTarget] = useState(null);

  // Queries
  const { data: warehousesData } = useQuery({ 
    queryKey: ["warehouses"], 
    queryFn: getWarehouses 
  });
  
  const { data: productsData } = useQuery({ 
    queryKey: ["products"], 
    queryFn: () => getProducts({ page_size: 500 }) 
  });
  
  const { data: stockPointsData } = useQuery({
    queryKey: ["stockPoints", sourceId], 
    queryFn: () => getStockPoints({ warehouse: sourceId }),
    enabled: !!sourceId
  });

  const { data: transfersData, isLoading: transfersLoading } = useQuery({
    queryKey: ["stockMovements"],
    queryFn: () => getStockMovements(),
    enabled: activeTab === "history",
  });

  // Safe data extraction — only active warehouses are selectable for transfers
  const allWarehouses = Array.isArray(warehousesData) ? warehousesData : warehousesData?.results || warehousesData?.data || [];
  const warehouses = allWarehouses.filter(w => w.is_active !== false);
  const products = Array.isArray(productsData) ? productsData : productsData?.results || productsData?.data || [];
  const stockPoints = Array.isArray(stockPointsData) ? stockPointsData : stockPointsData?.results || stockPointsData?.data || [];
  const transfers = Array.isArray(transfersData) ? transfersData : transfersData?.results || transfersData?.data || [];

  // Derive in-stock products at the selected source warehouse so paginated catalogs never hide available stock
  const sourceProducts = React.useMemo(() => {
    if (!sourceId || !stockPoints.length) return products;
    const seen = new Map();
    stockPoints.forEach((sp) => {
      if (Number(sp?.quantity || 0) <= 0) return;
      const pid = sp?.product_id ?? sp?.batch?.product ?? sp?.product;
      const pname = sp?.product_name || products.find((p) => String(p.id) === String(pid))?.name;
      if (pid && pname && !seen.has(String(pid))) {
        seen.set(String(pid), { id: pid, name: pname });
      }
    });
    return seen.size > 0 ? Array.from(seen.values()) : products;
  }, [sourceId, stockPoints, products]);

  const createMutation = useMutation({
    mutationFn: createStockMovement,
    onSuccess: (data) => {
      if (data?.id) printTransferChallan(data.id).catch(() => {});
      queryClient.invalidateQueries(["stockPoints"]);
      queryClient.invalidateQueries(["stockMovements"]);
      queryClient.invalidateQueries(["products"]);
      queryClient.invalidateQueries(["warehouses"]);
      toast.success(data?.challan_number
        ? `Stock transferred. Delivery challan ${data.challan_number} (no GST).`
        : "Stock Transfer completed successfully!");
      onClose();
    },
    onError: (error) => {
      const d = error?.response?.data;
      const itemErr = Array.isArray(d?.items) ? d.items.filter(x => typeof x === 'string').join(' ') : '';
      toast.error(itemErr || d?.detail || d?.message || error?.message || "Failed to create transfer");
    }
  });

  const reverseMutation = useMutation({
    mutationFn: ({ id, reason }) => reverseStockTransfer(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries(["stockPoints"]);
      queryClient.invalidateQueries(["stockMovements"]);
      queryClient.invalidateQueries(["products"]);
      queryClient.invalidateQueries(["warehouses"]);
      queryClient.invalidateQueries(["auditLogs"]);
      toast.success("Stock transfer reversed and warehouse balances restored.");
      setReverseTarget(null);
      setReverseReason("");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.error || "Failed to reverse transfer.");
    },
  });

  const deleteTransferMutation = useMutation({
    mutationFn: deleteStockTransfer,
    onSuccess: () => {
      queryClient.invalidateQueries(["stockMovements"]);
      toast.success("Pending transfer cancelled.");
    },
    onError: (err) => {
      toast.error(err?.response?.data?.error || "Could not cancel transfer.");
    },
  });

  const handleSubmit = async (values, { setSubmitting }) => {
    const payload = {
      source_warehouse: values.source_warehouse,
      destination_warehouse: values.destination_warehouse,
      transfer_date: values.transfer_date,
      reason: values.reason || '',
      reference_no: values.reference_no || '',
      notes: values.notes || '',
      idempotency_key: idempotencyKey,
      status: 'completed',
      items: values.items
        .filter(item => item.product || item.batch)
        .map(item => ({
          product: item.product,
          batch: item.batch,
          quantity: item.quantity
        }))
    };
    const key = JSON.stringify({ ...payload, idempotency_key: undefined });
    if (!preview || preview.key !== key) {
      try {
        const p = await previewStockTransfer(payload);
        if (p?.warnings?.length) {
          setPreview({ key, warnings: p.warnings, total: p.total_value, classification: p.classification });
          if (setSubmitting) setSubmitting(false);
          return; // show the warning first; clicking again confirms
        }
        setPreview({ key, warnings: [], total: p?.total_value, classification: p?.classification });
      } catch (error) {
        const d = error?.response?.data;
        const itemErr = Array.isArray(d?.items) ? d.items.filter(x => typeof x === 'string').join(' ') : '';
        toast.error(itemErr || d?.error || "Couldn't check this transfer");
        if (setSubmitting) setSubmitting(false);
        return;
      }
    }
    try {
      await createMutation.mutateAsync(payload);
    } catch {
      setIdempotencyKey(newIdempotencyKey());
    } finally {
      if (setSubmitting) setSubmitting(false);
    }
  };

  // Get batches for a product at the SOURCE location (stock-point API returns
  // batch as an id and product as product_id).
  const getBatchesForProduct = (productId) => {
    if (!productId || !stockPoints.length) return [];
    return stockPoints.filter(sp => {
      const spProductId = sp?.product_id ?? sp?.batch?.product ?? sp?.product;
      const spWarehouse = sp?.warehouse?.id ?? sp?.warehouse;
      return String(spProductId) === String(productId)
        && (!sourceId || String(spWarehouse) === String(sourceId))
        && Number(sp?.quantity || 0) > 0;
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      {/* Modal */}
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-hidden bento-card !p-0 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-2xl shadow-2xl">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[var(--accent-primary)]/15 rounded-xl border border-[var(--accent-primary)]/30">
              <ArrowsRightLeftIcon className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Stock Transfer</h2>
              <p className="text-xs text-[var(--text-secondary)]">Move inventory between warehouses</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex bg-[var(--bg-primary)] rounded-lg p-0.5 border border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setActiveTab("new")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  activeTab === "new"
                    ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                New Transfer
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1 transition-colors ${
                  activeTab === "history"
                    ? "bg-[var(--accent-primary)] text-[var(--text-on-accent)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <ClockIcon className="w-3.5 h-3.5" />
                History
              </button>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)] transition-colors"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          </div>
        </div>

        {activeTab === "history" ? (
          <div className="p-5 max-h-[65vh] overflow-y-auto space-y-3">
            {transfersLoading ? (
              <p className="text-sm text-[var(--text-muted)] text-center py-10">Loading transfer history...</p>
            ) : transfers.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] text-center py-10">No stock transfers recorded yet.</p>
            ) : (
              transfers.map((tr) => (
                <div
                  key={tr.id}
                  className="p-4 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-subtle)] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[var(--text-primary)]">
                          {tr.source_warehouse_name} → {tr.destination_warehouse_name}
                        </span>
                        {tr.challan_number && (
                          <span className="px-2 py-0.5 rounded text-xs font-mono bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
                            {tr.challan_number}
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${
                          tr.status === 'reversed'
                            ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                            : tr.status === 'pending'
                              ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                              : 'bg-green-500/15 text-green-500 border border-green-500/30'
                        }`}>
                          {tr.status}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {tr.transfer_date} · {(tr.items || []).length} item(s) · Value: ₹{Number(tr.total_value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        {tr.reversal_reason ? ` · Reversed: ${tr.reversal_reason}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => printTransferChallan(tr.id).catch(() => toast.error("Could not open challan"))}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] flex items-center gap-1.5 cursor-pointer"
                      >
                        <PrinterIcon className="w-4 h-4" />
                        Challan
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReverseTarget(null);
                          setEwbTarget((prev) => (prev === tr.id ? null : tr.id));
                        }}
                        className="px-3 py-1.5 rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-xs font-medium text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 flex items-center gap-1.5 cursor-pointer"
                      >
                        <TruckIcon className="w-4 h-4" />
                        e-Way Bill
                      </button>
                      {tr.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() => {
                            setReverseTarget(tr.id);
                            setReverseReason("");
                          }}
                          className="px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs font-medium text-rose-500 hover:bg-rose-500/20 flex items-center gap-1.5 cursor-pointer"
                        >
                          <ArrowUturnLeftIcon className="w-4 h-4" />
                          Reverse
                        </button>
                      )}
                      {tr.status === 'pending' && (
                        <button
                          type="button"
                          disabled={deleteTransferMutation.isPending}
                          onClick={() => deleteTransferMutation.mutate(tr.id)}
                          className="px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs font-medium text-rose-500 hover:bg-rose-500/20 cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                  {ewbTarget === tr.id && (
                    <div className="pt-2 border-t border-[var(--border-subtle)]">
                      <CompliancePanel docType="TRF" docId={tr.id} />
                    </div>
                  )}
                  {reverseTarget === tr.id && (
                    <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <input
                        type="text"
                        value={reverseReason}
                        onChange={(e) => setReverseReason(e.target.value)}
                        placeholder="Reason for reversal (required)..."
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] outline-none focus:border-rose-500"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={reverseMutation.isPending || !reverseReason.trim()}
                          onClick={() => reverseMutation.mutate({ id: tr.id, reason: reverseReason.trim() })}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                        >
                          {reverseMutation.isPending ? "Reversing..." : "Confirm Reverse"}
                        </button>
                        <button
                          type="button"
                          onClick={() => { setReverseTarget(null); setReverseReason(""); }}
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)] cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        ) : (
        /* Form */
        <Formik
          initialValues={{
            source_warehouse: "",
            destination_warehouse: "",
            transfer_date: new Date().toISOString().slice(0, 10),
            reason: "",
            reference_no: "",
            notes: "",
            items: [{ product: "", batch: "", quantity: 1 }]
          }}
          validationSchema={transferSchema}
          onSubmit={handleSubmit}
        >
          {({ values, setFieldValue, isSubmitting }) => (
            <Form>
              <div className="p-5 space-y-5 max-h-[60vh] overflow-y-auto">
                
                {/* Warehouse Selection */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Source Warehouse</label>
                    <Field
                      as="select"
                      name="source_warehouse"
                      className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)] outline-none"
                      onChange={(e) => {
                        setFieldValue('source_warehouse', e.target.value);
                        setSourceId(e.target.value || null);
                        // Clear product selections when warehouse changes
                        values.items.forEach((_, idx) => {
                          setFieldValue(`items.${idx}.product`, "");
                          setFieldValue(`items.${idx}.batch`, "");
                        });
                      }}
                    >
                      <option value="" className="bg-[var(--bg-primary)] text-[var(--text-primary)]">Select Source</option>
                      {warehouses.map(w => (
                        <option key={w.id} value={w.id} className="bg-[var(--bg-primary)] text-[var(--text-primary)]">{w.name}</option>
                      ))}
                    </Field>
                    <ErrorMessage name="source_warehouse" component="div" className="text-rose-500 text-xs mt-1" />
                  </div>
                  
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">Destination Warehouse</label>
                    <Field
                      as="select"
                      name="destination_warehouse"
                      className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)] outline-none"
                    >
                      <option value="" className="bg-[var(--bg-primary)] text-[var(--text-primary)]">Select Destination</option>
                      {warehouses.map(w => (
                        <option key={w.id} value={w.id} className="bg-[var(--bg-primary)] text-[var(--text-primary)]">
                          {w.name}{w.state ? ` (${w.state})` : ''}
                        </option>
                      ))}
                    </Field>
                    <ErrorMessage name="destination_warehouse" component="div" className="text-rose-500 text-xs mt-1" />
                  </div>
                </div>

                {/* Live Intra/Inter-State Classification */}
                {values.source_warehouse && values.destination_warehouse && values.source_warehouse !== values.destination_warehouse && (() => {
                  const srcW = warehouses.find(w => String(w.id) === String(values.source_warehouse));
                  const dstW = warehouses.find(w => String(w.id) === String(values.destination_warehouse));
                  const srcG = (srcW?.gstin || '').trim().toUpperCase();
                  const dstG = (dstW?.gstin || '').trim().toUpperCase();
                  const diffGstin = srcG && dstG && srcG !== dstG;
                  const diffState = srcW?.state && dstW?.state && srcW.state.toLowerCase() !== dstW.state.toLowerCase();
                  return (
                    <div className={`px-3 py-2 rounded-lg text-xs border ${
                      diffGstin
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-500'
                        : diffState
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                          : 'bg-[var(--bg-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}>
                      {diffGstin
                        ? 'Different GSTINs detected: Stock transfer between separate GSTINs requires a Tax Invoice (blocked here).'
                        : diffState
                          ? `Inter-State Transfer (${srcW.state} → ${dstW.state}) • Rule 55 Delivery Challan (Same GSTIN)`
                          : 'Intra-State Transfer • Rule 55 Delivery Challan (No GST)'}
                    </div>
                  );
                })()}

                {/* Operational Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Transfer Date *</label>
                    <Field
                      type="date"
                      name="transfer_date"
                      className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] outline-none"
                    />
                    <ErrorMessage name="transfer_date" component="div" className="text-rose-500 text-xs mt-1" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Reason</label>
                    <Field
                      type="text"
                      name="reason"
                      placeholder="e.g. Stock replenishment"
                      className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">Reference No.</label>
                    <Field
                      type="text"
                      name="reference_no"
                      placeholder="e.g. REQ-2026-01"
                      className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] outline-none"
                    />
                  </div>
                </div>

                {/* Items */}
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">Items to Transfer</label>
                  
                  <FieldArray name="items">
                    {({ push, remove }) => (
                      <div className="space-y-3">
                        {values.items.map((item, index) => {
                          const batches = getBatchesForProduct(item.product);
                          
                          return (
                            <div key={index} className="flex gap-3 items-start p-3 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg">
                              {/* Product */}
                              <div className="flex-1">
                                <Field
                                  as="select"
                                  name={`items.${index}.product`}
                                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] text-sm"
                                  onChange={(e) => {
                                    setFieldValue(`items.${index}.product`, e.target.value);
                                    setFieldValue(`items.${index}.batch`, "");
                                  }}
                                >
                                  <option value="" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">Select Product</option>
                                  {sourceProducts.map(p => (
                                    <option key={p.id} value={p.id} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">{p.name}</option>
                                  ))}
                                </Field>
                                <ErrorMessage name={`items.${index}.product`} component="div" className="text-rose-500 text-xs mt-1" />
                              </div>

                              {/* Batch */}
                              <div className="flex-1">
                                <Field
                                  as="select"
                                  name={`items.${index}.batch`}
                                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] text-sm disabled:opacity-50"
                                  disabled={!item.product || !sourceId}
                                >
                                  <option value="" className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                                    {!sourceId ? 'Select source first' : !item.product ? 'Select product' : 'Select Batch'}
                                  </option>
                                  {batches.map(sp => {
                                    const isQuarantine = sp?.quality_status === 'quarantine' || sp?.batch?.quality_status === 'quarantine';
                                    const exp = sp?.expiry_date || sp?.batch?.expiry_date;
                                    return (
                                      <option
                                        key={sp?.id}
                                        value={sp?.batch?.id ?? sp?.batch}
                                        disabled={isQuarantine}
                                        className="bg-[var(--bg-surface)] text-[var(--text-primary)]"
                                      >
                                        {sp?.batch?.batch_number || sp?.batch_number || 'Batch'} (Qty: {sp?.quantity || 0}{exp ? `, Exp: ${exp}` : ''}{isQuarantine ? ' — QUARANTINE' : ''})
                                      </option>
                                    );
                                  })}
                                </Field>
                                <ErrorMessage name={`items.${index}.batch`} component="div" className="text-rose-500 text-xs mt-1" />
                              </div>

                              {/* Quantity */}
                              <div className="w-24">
                                <Field
                                  type="number"
                                  step="any"
                                  name={`items.${index}.quantity`}
                                  className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] text-sm text-center"
                                  min="0.001"
                                />
                                <ErrorMessage name={`items.${index}.quantity`} component="div" className="text-rose-500 text-xs mt-1" />
                              </div>

                              {/* Remove */}
                              <button
                                type="button"
                                onClick={() => values.items.length > 1 && remove(index)}
                                disabled={values.items.length === 1}
                                className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <TrashIcon className="w-4 h-4" />
                              </button>
                            </div>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => push({ product: "", batch: "", quantity: 1 })}
                          className="w-full py-2 border border-dashed border-[var(--border-subtle)] rounded-lg text-[var(--accent-primary)] hover:border-[var(--accent-primary)]/50 hover:bg-[var(--accent-primary)]/5 text-sm flex items-center justify-center gap-2"
                        >
                          <PlusIcon className="w-4 h-4" />
                          Add Item
                        </button>
                      </div>
                    )}
                  </FieldArray>
                </div>
              </div>

              {preview?.warnings?.length > 0 && (
                <div className="mx-5 mb-2 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-600 text-sm">
                  {preview.warnings.map((w, i) => <p key={i}>{w}</p>)}
                  <p className="mt-1 text-xs">Value at weighted-average cost: ₹{Number(preview.total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}. Click "Complete Transfer" again to save.</p>
                </div>
              )}

              {/* Footer */}
              <div className="p-5 border-t border-[var(--border-subtle)] flex justify-end gap-3 bg-[var(--bg-surface)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-[var(--bg-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-lg text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || isSubmitting}
                  className="btn-primary flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {createMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-2 border-[var(--text-on-accent)]/30 border-t-[var(--text-on-accent)]" />
                      Transferring...
                    </>
                  ) : (
                    <>
                      <ArrowsRightLeftIcon className="w-4 h-4" />
                      Complete Transfer
                    </>
                  )}
                </button>
              </div>
            </Form>
          )}
        </Formik>
        )}
      </div>
    </div>,
    document.body
  );
}
