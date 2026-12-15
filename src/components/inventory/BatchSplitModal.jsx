import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getProductBatches } from "../../api/inventory";
import { splitBatch } from "../../api/reports";
import { XMarkIcon, ScissorsIcon } from '@heroicons/react/24/outline';
import useEscKey from "../../hooks/useEscStack";
import DateInputField from "../common/DateInputField";

export default function BatchSplitModal({ onClose }) {
  useEscKey(onClose, true, 20);
  const queryClient = useQueryClient();
  const [selectedBatch, setSelectedBatch] = useState('');
  const [newBatchNumber, setNewBatchNumber] = useState('');
  const [splitQuantity, setSplitQuantity] = useState('');
  const [manufacturingDate, setManufacturingDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [qualityStatus, setQualityStatus] = useState('released');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const { data: batches = [], isLoading } = useQuery({
    queryKey: ["allBatches"],
    queryFn: () => getProductBatches({}),
  });

  const batchList = Array.isArray(batches) ? batches : (batches.results || []);
  const activeBatch = batchList.find((b) => String(b.id) === String(selectedBatch));
  const availableQty = activeBatch
    ? (activeBatch.available_quantity ?? activeBatch.stock_points?.reduce((acc, sp) => acc + Number(sp.quantity || 0), 0) ?? 0)
    : 0;
  const requiresDates = Boolean(activeBatch?.require_batch_dates);

  const mutation = useMutation({
    mutationFn: splitBatch,
    onSuccess: (data) => {
      setSuccess(data.message);
      setError('');
      queryClient.invalidateQueries(["allBatches"]);
      queryClient.invalidateQueries(["batches"]);
      queryClient.invalidateQueries(["stockPoints"]);
      queryClient.invalidateQueries(["products"]);
      setTimeout(() => onClose(), 1800);
    },
    onError: (err) => {
      setError(err.response?.data?.error || 'Failed to split batch.');
      setSuccess('');
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    const qtyNum = Number(splitQuantity);
    if (!selectedBatch || !newBatchNumber.trim() || !splitQuantity || Number.isNaN(qtyNum) || qtyNum <= 0) {
      setError('Source batch, new batch number, and a positive split quantity are required.');
      return;
    }
    if (qtyNum >= availableQty) {
      setError(`Split quantity (${qtyNum}) must be less than available stock (${availableQty}).`);
      return;
    }
    const effectiveMfg = manufacturingDate || activeBatch?.manufacturing_date || '';
    const effectiveExp = expiryDate || activeBatch?.expiry_date || '';
    if (requiresDates && (!effectiveMfg || !effectiveExp)) {
      setError('This product requires both Manufacturing Date and Expiry Date.');
      return;
    }
    if (effectiveMfg && effectiveExp && effectiveExp < effectiveMfg) {
      setError('Expiry date cannot be earlier than manufacturing date.');
      return;
    }
    mutation.mutate({
      batch_id: selectedBatch,
      new_batch_number: newBatchNumber.trim(),
      split_quantity: splitQuantity,
      manufacturing_date: manufacturingDate || undefined,
      expiry_date: expiryDate || undefined,
      notes: notes || undefined,
      reason: reason.trim() || undefined,
      quality_status: qualityStatus,
    });
  };

  return createPortal(
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-lg shadow-2xl" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-subtle)]">
              <ScissorsIcon className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Split Batch</h2>
              <p className="text-xs text-[var(--text-muted)]">Move stock from one batch into a new sub-batch</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)] text-sm">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 bg-[var(--bg-primary)] border border-[var(--accent-primary)] rounded-lg text-[var(--accent-primary)] text-sm">
              {success}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">Source Batch</label>
            <select
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
              className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-[var(--text-primary)] text-sm focus:border-[var(--accent-primary)] outline-none transition-all"
            >
              <option value="">{isLoading ? 'Loading batches...' : 'Select a batch...'}</option>
              {batchList.map((b) => {
                const avail = b.available_quantity ?? b.stock_points?.reduce((acc, sp) => acc + Number(sp.quantity || 0), 0) ?? 0;
                return (
                  <option key={b.id} value={b.id}>
                    {b.product_name} — {b.batch_number} | Available: {avail} | Exp: {b.expiry_date || 'N/A'}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">New Batch Number</label>
            <input
              type="text"
              value={newBatchNumber}
              onChange={(e) => setNewBatchNumber(e.target.value)}
              placeholder="e.g. B001-1"
              className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none transition-all"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">Quantity to Split</label>
              <input
                type="number"
                min="0.001"
                step="any"
                value={splitQuantity}
                onChange={(e) => setSplitQuantity(e.target.value)}
                placeholder="Units to move"
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">Quality Status</label>
              <select
                value={qualityStatus}
                onChange={(e) => setQualityStatus(e.target.value)}
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-[var(--text-primary)] text-sm focus:border-[var(--accent-primary)] outline-none transition-all"
              >
                <option value="released">Released</option>
                <option value="quarantine">Quarantine</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Mfg. Date <span className="text-[var(--text-muted)] text-xs font-normal">{requiresDates ? '(Required)' : '(Optional)'}</span>
              </label>
              <DateInputField
                name="manufacturing_date"
                value={manufacturingDate}
                onChange={(e) => setManufacturingDate(e.target.value)}
                placeholder={requiresDates ? "Required" : "Optional"}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                Exp. Date <span className="text-[var(--text-muted)] text-xs font-normal">{requiresDates ? '(Required)' : '(Optional)'}</span>
              </label>
              <DateInputField
                name="expiry_date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                placeholder={requiresDates ? "Required" : "Optional"}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">Split Reason <span className="text-[var(--text-muted)] text-xs font-normal">(Optional)</span></label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. QA sample / Repack"
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">Notes <span className="text-[var(--text-muted)] text-xs font-normal">(Optional)</span></label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Custom remarks"
                className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-4 py-3 text-[var(--text-primary)] text-sm placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none transition-all"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 rounded-lg btn-secondary text-sm font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 px-4 py-3 rounded-lg btn-primary text-sm font-bold transition-all disabled:opacity-50"
            >
              {mutation.isPending ? 'Splitting...' : 'Split Batch'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
