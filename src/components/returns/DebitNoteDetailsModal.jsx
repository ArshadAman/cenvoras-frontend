import React from "react";
import { createPortal } from "react-dom";
import { FormSkeleton } from "../common/Skeletons";
import ErrorState from "../common/ErrorState";
import { useQuery } from "@tanstack/react-query";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { getDebitNote } from "../../api/gst";
import { getCurrencySymbol } from "../../utils/currency";
import { formatDateKolkata, parseDateOnly } from "../../utils/date";
import useEscKey from "../../hooks/useEscStack";
import useResizableColumns from "../../hooks/useResizableColumns";
import { LIST_THEAD, LIST_TH } from "../common/tableHeaderClasses";
import CompliancePanel from "../compliance/CompliancePanel";

const DEFAULT_COLUMN_WIDTHS = {
  product: 180,
  hsn: 90,
  qty: 70,
  price: 100,
  disc: 70,
  tax: 80,
  amount: 110,
};

const fmt = (v) =>
  parseFloat(v || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const reasonLabels = {
  return: "Goods Returned",
  defective: "Defective",
  rate_diff: "Rate Difference",
  shortage: "Short Supply",
  other: "Other",
};

function formatDnDate(dateStr) {
  if (!dateStr) return "—";
  try {
    const d = parseDateOnly(dateStr);
    return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  } catch {
    return formatDateKolkata(dateStr, "DD-MMM-YYYY") || dateStr;
  }
}

export default function DebitNoteDetailsModal({ isOpen, onClose, debitNoteId }) {
  useEscKey(onClose, isOpen, 15);
  const { colWidths, renderResizeHandle } = useResizableColumns(
    "cenvoras_debit_note_details_items_col_widths",
    DEFAULT_COLUMN_WIDTHS
  );

  const { data: note, isLoading, isError } = useQuery({
    queryKey: ["debit-note", debitNoteId],
    queryFn: () => getDebitNote(debitNoteId),
    enabled: isOpen && !!debitNoteId,
    retry: 1,
  });

  if (!isOpen) return null;

  const dnNumber = note?.debit_note_number
    ? note.debit_note_number.startsWith("DN-")
      ? note.debit_note_number
      : `DN-${note.debit_note_number}`
    : "";

  const originalBill =
    note?.original_bill_number ||
    note?.original_bill?.bill_number ||
    note?.original_bill?.id ||
    note?.original_bill ||
    "—";

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl animate-fade-up border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-2xl my-auto">
        <div className="flex justify-between items-center px-5 py-4 sm:px-6 border-b border-[var(--border-subtle)] shrink-0">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-tight flex flex-wrap items-center gap-2">
              Debit Note Details
              {note && (
                <span className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider rounded-lg border bg-[var(--status-info-bg)] text-[var(--status-info-text)] border-[var(--status-info-border)]">
                  {reasonLabels[note.reason] || note.reason}
                </span>
              )}
            </h2>
            {dnNumber && (
              <p className="text-[var(--text-secondary)] text-xs mt-0.5 font-mono">{dnNumber}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-primary)] rounded-xl cursor-pointer"
            aria-label="Close"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-8 flex-1">
          {isLoading ? (
            <FormSkeleton fields={4} />
          ) : isError || !note ? (
            <ErrorState title="Failed to load debit note" description="Could not retrieve debit note details. Please close and try again." />
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-[var(--bg-primary)] p-4 rounded-xl border border-[var(--border-subtle)]">
                  <div className="text-xs text-[var(--text-secondary)] mb-1">Date</div>
                  <div className="font-medium text-[var(--text-primary)]">{formatDnDate(note.date)}</div>
                </div>
                <div className="bg-[var(--bg-primary)] p-4 rounded-xl border border-[var(--border-subtle)]">
                  <div className="text-xs text-[var(--text-secondary)] mb-1">Vendor</div>
                  <div className="font-medium text-[var(--text-primary)]">{note.vendor_name || "—"}</div>
                </div>
                <div className="bg-[var(--bg-primary)] p-4 rounded-xl border border-[var(--border-subtle)]">
                  <div className="text-xs text-[var(--text-secondary)] mb-1">GSTIN</div>
                  <div className="font-medium text-[var(--text-primary)] text-sm font-mono">
                    {note.vendor_gstin || "—"}
                  </div>
                </div>
                <div className="bg-[var(--bg-primary)] p-4 rounded-xl border border-[var(--border-subtle)]">
                  <div className="text-xs text-[var(--text-secondary)] mb-1">Total</div>
                  <div className="font-semibold text-[var(--text-primary)] tabular-nums">
                    {getCurrencySymbol()}
                    {fmt(note.total_amount)}
                  </div>
                </div>
              </div>

              <div className="bg-[var(--bg-primary)] p-4 rounded-xl border border-[var(--border-subtle)]">
                <div className="text-xs text-[var(--text-secondary)] mb-1">Original Bill</div>
                <div className="font-medium text-[var(--text-primary)] text-sm font-mono break-all">
                  {typeof originalBill === "object" ? originalBill.id || "—" : String(originalBill)}
                </div>
              </div>

              {note.notes && (
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
                    Notes
                  </h3>
                  <div className="bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl p-4 text-[var(--text-secondary)] text-sm leading-relaxed">
                    {note.notes}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-3 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-primary)]" />
                  Line Items
                </h3>
                <div className="border border-[var(--border-subtle)] rounded-xl overflow-hidden bg-[var(--bg-primary)] overflow-x-auto">
                  <table className="w-full table-fixed text-sm min-w-[640px]">
                    <colgroup>
                      <col style={{ width: `${colWidths.product}px` }} />
                      <col style={{ width: `${colWidths.hsn}px` }} />
                      <col style={{ width: `${colWidths.qty}px` }} />
                      <col style={{ width: `${colWidths.price}px` }} />
                      <col style={{ width: `${colWidths.disc}px` }} />
                      <col style={{ width: `${colWidths.tax}px` }} />
                      <col style={{ width: `${colWidths.amount}px` }} />
                    </colgroup>
                    <thead className={LIST_THEAD}>
                      <tr className="border-b border-[var(--border-subtle)]">
                        <th className={LIST_TH}>
                          Product
                          {renderResizeHandle("product")}
                        </th>
                        <th className={LIST_TH}>
                          HSN
                          {renderResizeHandle("hsn")}
                        </th>
                        <th className={LIST_TH}>
                          Qty
                          {renderResizeHandle("qty")}
                        </th>
                        <th className={LIST_TH}>
                          Price
                          {renderResizeHandle("price")}
                        </th>
                        <th className={LIST_TH}>
                          Disc.
                          {renderResizeHandle("disc")}
                        </th>
                        <th className={LIST_TH}>
                          Tax
                          {renderResizeHandle("tax")}
                        </th>
                        <th className={LIST_TH}>
                          Amount
                          {renderResizeHandle("amount")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {note.items?.length > 0 ? (
                        note.items.map((item) => (
                          <tr key={item.id} className="hover:bg-[var(--bg-surface)]/50">
                            <td className="p-3 text-[var(--text-primary)] font-medium">
                              {item.product_name || item.description || "—"}
                            </td>
                            <td className="p-3 text-[var(--text-secondary)] font-mono text-xs">
                              {item.hsn_sac_code || "—"}
                            </td>
                            <td className="p-3 text-right tabular-nums">{item.quantity}</td>
                            <td className="p-3 text-right tabular-nums">
                              {getCurrencySymbol()}
                              {fmt(item.price)}
                            </td>
                            <td className="p-3 text-center">
                              {parseFloat(item.discount || 0) > 0 ? `${item.discount}%` : "—"}
                            </td>
                            <td className="p-3 text-center">{Math.round(parseFloat(item.tax || 0))}%</td>
                            <td className="p-3 text-right font-medium tabular-nums">
                              {getCurrencySymbol()}
                              {fmt(item.amount)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="7" className="p-4 text-center text-[var(--text-secondary)]">
                            No items on this debit note.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {note?.id && (
                <div className="pt-4">
                  <CompliancePanel docType="DBN" docId={note.id} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
