import { taxLocked, documentTitle, salesFormDocName } from '../../utils/gstStatus';
import { triggerMilestone } from '../motion/milestoneBus';
import React, { useEffect, useRef, useState, useMemo } from "react";
import { Formik, Form, Field, FieldArray, ErrorMessage } from "formik";
import * as Yup from "yup";
import { createSalesInvoice, updateSalesInvoice, getSalesInvoice, getProducts, getNextInvoiceNumber } from "../../api/sales";
import { getQuotation } from "../../api/quotation";
import { getSalesOrder } from "../../api/sales_order";
import { getDeliveryChallan } from "../../api/delivery_challan";
import { FormSkeleton } from "../common/Skeletons";
import { getCustomers, patchCustomer } from "../../api/customers";
import { hasShippingBillingDifference, normalizeAddressText, shouldAutoSelectBillToShipToOnInit, isGstinStateMatch } from "../../utils/shipping";
import { createProduct, patchProduct } from "../../api/inventory";
import { getWarehouses, getStockPoints, getSchemes } from "../../api/inventory"; // Added imports
import { getInvoiceSettings, updateInvoiceSettings } from "../../api/invoice_settings";
import { getSubscriptionEntitlements } from "../../api/subscription";
import { getUserProfile } from "../../api/users";
import { INDIAN_STATES, GST_STATE_CODE_MAP, customerPosCode, stateToCode } from "../../utils/constants"; // Added imports
import { getTaxType } from "../../utils/taxUtils";
import { toast } from "react-toastify";
import { formError, clearFormErrors } from "../../utils/formToasts";
import { formatErrorMessage } from "../../utils/toastUtils";
import { createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"; // Added useQuery
import { getCurrencySymbol } from '../../utils/currency';
import { getAllUnits, saveCustomUnit, unitOptionsWith } from '../../utils/units';
import { DocumentTextIcon, ArrowPathIcon, PlusIcon, Bars3Icon, DocumentPlusIcon, TrashIcon, PencilSquareIcon, CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";
import DateInputField from "../common/DateInputField";
import CustomerForm from "../customers/CustomerForm";
import useEscKey from "../../hooks/useEscStack";
import useUnsavedPrompt from "../../hooks/useUnsavedPrompt";
import useCounterBillingShortcuts from "../../hooks/useCounterBillingShortcuts";
import { getTodayKolkata } from "../../utils/date";
import { autofillTaxFromLearnedHsn } from "../../utils/hsnAutofill";
import { GST_RATES, gstRatesWithLegacy } from "../../utils/gstRates";
import { calculateLineAmount, calculateLineTax, calculateLineGross, calculateChargesBreakup } from "../../utils/lineAmount";
import AdditionalChargesSection from "../common/AdditionalChargesSection";
import { yupGstinOptional } from "../../utils/gstin";
import { matchesProductSearch, filterProductsBySearch, sortProductsByRelevance } from "../../utils/productSearch";

const ITEM_CELL_FOCUS = "focus:border-[var(--border-focus)] focus:ring-2 focus:ring-[var(--focus-ring)] focus:bg-[var(--input-bg-focus)] outline-none";
const HEADER_FIELD_FOCUS = "focus:border-[var(--border-focus)] focus:ring-2 focus:ring-[var(--focus-ring)] focus:bg-[var(--input-bg-focus)] outline-none";
const ITEM_INPUT_CLASS = `w-full min-h-[32px] bg-[var(--input-bg)] border border-[var(--input-border)] rounded px-2 py-1.5 text-xs text-left text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all ${ITEM_CELL_FOCUS}`;
const ITEM_GRID_RULES = "[&>*]:border-r [&>*]:border-[var(--border-subtle)] [&>*:last-child]:border-r-0 [&>*]:px-1.5";

function getSavedShippingList(customer) {
  if (!customer) return [];
  if (Array.isArray(customer.meta?.shipping_addresses)) {
    return customer.meta.shipping_addresses.filter((a) => typeof a === "string" && a.trim() !== "");
  }
  if (Array.isArray(customer.shipping_addresses)) {
    return customer.shipping_addresses.filter((a) => typeof a === "string" && a.trim() !== "");
  }
  if (typeof customer.meta?.shipping_address === "string" && customer.meta.shipping_address.trim()) {
    return [customer.meta.shipping_address.trim()];
  }
  return [];
}

/**
 * Automatically selects Bill-to-ship-to when billing and shipping details differ,
 * and unselects when they match or shipping is cleared — while respecting manual user overrides
 * until the billing/shipping pair changes again (e.g. for IGST s.10(1)(a) inter-state goods POS).
 * Under IGST s.10(1)(b), if POS is already explicitly an inter-state override differing
 * from the bill-to customer's state, auto-enabling is avoided to prevent blocking saves.
 */
function BillToShipToSync({ values, setFieldValue, editId, manualOverrideRef }) {
  const prevPairRef = useRef(
    `${normalizeAddressText(values.customer_address)}||${normalizeAddressText(values.delivery_address)}`
  );
  const prevEditIdRef = useRef(editId);

  useEffect(() => {
    const pairKey = `${normalizeAddressText(values.customer_address)}||${normalizeAddressText(values.delivery_address)}`;
    if (prevEditIdRef.current !== editId) {
      prevEditIdRef.current = editId;
      prevPairRef.current = pairKey;
      manualOverrideRef.current = false;
      return;
    }

    if (pairKey !== prevPairRef.current) {
      prevPairRef.current = pairKey;
      manualOverrideRef.current = false;
      const shouldCheck = hasShippingBillingDifference(
        values.customer_address,
        values.delivery_address
      );
      const posCode = stateToCode(values.place_of_supply);
      const defCode = stateToCode(values.default_pos);
      // If POS has already been set/chosen to differ from the bill-to customer's state,
      // this represents direct inter-state goods delivery (IGST s.10(1)(a)).
      // Auto-enabling bill_to_ship_to here would violate s.10(1)(b) and block saving.
      const hasInterStateOverride = Boolean(posCode && defCode && posCode !== defCode);
      const targetCheck = shouldCheck && !hasInterStateOverride;

      if (Boolean(values.bill_to_ship_to) !== targetCheck) {
        setFieldValue("bill_to_ship_to", targetCheck);
      }
      // If auto-enabling bill_to_ship_to, ensure POS aligns with customer's state (s.10(1)(b))
      if (targetCheck && defCode && (!posCode || posCode !== defCode)) {
        setFieldValue("place_of_supply", defCode);
      }
    }
  }, [editId, values.customer_address, values.delivery_address, values.bill_to_ship_to, values.place_of_supply, values.default_pos, setFieldValue, manualOverrideRef]);

  return null;
}

function makeEmptySalesItem() {
  return {
    _key: `item-${Math.random().toString(36).substring(2, 9)}`,
    row_type: "item",
    product: "",
    product_name: "",
    product_id: null,
    description: "",
    product_description: "",
    quantity: 1,
    free_quantity: 0,
    batch: "",
    unit: "pcs",
    price: 0,
    discount: 0,
    tax: 0,
    hsn_sac_code: "",
    tax_rate: 0,
    amount: 0,
    manufacturer: "",
    internal_reference: "",
    storage_condition: "",
    isExistingProduct: false,
  };
}

function moveRowInsertBefore(move, fromIdx, dropIndex, length) {
  if (Number.isNaN(fromIdx) || fromIdx === dropIndex || fromIdx < 0 || fromIdx >= length) return;
  const toIdx = fromIdx < dropIndex ? dropIndex - 1 : dropIndex;
  if (fromIdx !== toIdx) move(fromIdx, toIdx);
}

function formatChipDate(iso) {
  if (!iso || typeof iso !== "string") return "";
  const clean = iso.split("T")[0];
  const parts = clean.split("-");
  if (parts.length === 3 && parts[0].length === 4) {
    const [y, m, d] = parts;
    return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
  }
  return iso;
}

function normCatalogStr(value) {
  return String(value ?? "").trim();
}

function normCatalogNum(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function isLineDifferentFromCatalog(item, products) {
  if (!item?.product_id) return false;
  const catalog = (products || []).find((p) => String(p.id) === String(item.product_id));
  if (!catalog) return false;
  const catalogHsn = catalog.hsn_code || catalog.hsn_sac_code || "";
  const catalogPrice = catalog.sale_price ?? catalog.price ?? 0;
  const catalogDesc = catalog.description || "";
  const lineDesc = item.description ?? item.product_description ?? "";
  return (
    normCatalogStr(item.product) !== normCatalogStr(catalog.name) ||
    normCatalogStr(item.manufacturer) !== normCatalogStr(catalog.manufacturer) ||
    normCatalogStr(item.internal_reference) !== normCatalogStr(catalog.internal_reference) ||
    normCatalogStr(item.unit).toLowerCase() !== normCatalogStr(catalog.unit || "pcs").toLowerCase() ||
    normCatalogNum(item.tax) !== normCatalogNum(catalog.tax) ||
    normCatalogStr(item.hsn_sac_code) !== normCatalogStr(catalogHsn) ||
    normCatalogStr(lineDesc) !== normCatalogStr(catalogDesc) ||
    normCatalogNum(item.price) !== normCatalogNum(catalogPrice)
  );
}

function shouldShowCatalogAction(item, products, canAccessInventory) {
  if (!canAccessInventory || !normCatalogStr(item?.product)) return false;
  if (!item.product_id) return true;
  return isLineDifferentFromCatalog(item, products);
}

function catalogSyncPayload(item, index) {
  return {
    idx: index,
    product_id: item.product_id || null,
    name: item.product,
    manufacturer: item.manufacturer,
    internal_reference: item.internal_reference,
    price: item.price,
    hsn_sac_code: item.hsn_sac_code,
    tax: item.tax,
    description: item.description || item.product_description || "",
    unit: item.unit || "pcs",
  };
}

// Product Autocomplete Component
export function ProductAutocomplete({ idx, values, setFieldValue, onInputChange, products, showDescription = true, showManufacturer = true, onCreateNewProduct, onSelectProduct, activeDropdownIdx, setActiveDropdownIdx }) {
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [inputValue, setInputValue] = useState(values.items[idx]?.product || "");
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [isFocused, setIsFocused] = useState(false);
  const wrapperRef = useRef(null);
  const descRef = useRef(null);
  const listRef = useRef(null);
  const [dropdownStyle, setDropdownStyle] = useState(null);
  const descValue = values.items[idx]?.description ?? values.items[idx]?.product_description ?? "";
  const hasDescription = Boolean(String(descValue).trim());
  const [descExpanded, setDescExpanded] = useState(hasDescription);

  const [focusDesc, setFocusDesc] = useState(false);

  useEffect(() => {
    if (!showDropdown || !listRef.current || selectedIndex < 0) return;
    const activeEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, showDropdown]);

  useEffect(() => {
    if (hasDescription) setDescExpanded(true);
  }, [hasDescription]);

  useEffect(() => {
    if (focusDesc && descExpanded && descRef.current) {
      descRef.current.focus();
      setFocusDesc(false);
    }
  }, [focusDesc, descExpanded]);

  useEscKey(() => {
    setShowDropdown(false);
    setSelectedIndex(-1);
    if (setActiveDropdownIdx) setActiveDropdownIdx(null);
  }, showDropdown, 30);

  // Sync inputValue with Formik values when items change or shift on deletion
  useEffect(() => {
    const formVal = values.items[idx]?.product || "";
    if (formVal !== inputValue) {
      setInputValue(formVal);
    }
  }, [values.items[idx]?.product]);

  // Coordinate active dropdown across multiple rows (only one product dropdown open at a time)
  useEffect(() => {
    if (activeDropdownIdx !== undefined && activeDropdownIdx !== null && activeDropdownIdx !== idx) {
      setShowDropdown(false);
    }
  }, [activeDropdownIdx, idx]);

  const updateDropdownPosition = () => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const rect = wrapper.getBoundingClientRect();
    setDropdownStyle({
      position: "fixed",
      top: `${rect.bottom + 6}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      zIndex: 9999,
    });
  };

  useEffect(() => {
    const query = (inputValue || "").trim();
    if (!query) {
      setFilteredProducts([]);
      setShowDropdown(false);
      return;
    }

    const filtered = filterProductsBySearch(products, query);
    setFilteredProducts(filtered);
  }, [inputValue, products]);

  const remoteSearchCacheRef = useRef(new Map());

  // Debounced remote search against API to guarantee all inventory items are synced even in large catalogs
  useEffect(() => {
    const query = (inputValue || "").trim();
    if (query.length < 2) return;

    // If local in-memory catalog already has sufficient matches, avoid redundant network queries
    if (filteredProducts.length >= 8) return;

    // Check client session search cache first (0ms)
    const cached = remoteSearchCacheRef.current.get(query.toLowerCase());
    if (cached) {
      const validCached = cached.filter((p) => matchesProductSearch(p, query));
      setFilteredProducts((prev) => {
        const map = new Map();
        prev.forEach((p) => { if (p?.id) map.set(p.id, p); });
        validCached.forEach((p) => { if (p?.id && !map.has(p.id)) map.set(p.id, p); });
        return sortProductsByRelevance(Array.from(map.values()), query);
      });
      return;
    }

    let isCancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await getProducts({ search: query, page_size: 50 });
        const remoteItems = Array.isArray(res) ? res : res?.data || res?.results || [];
        remoteSearchCacheRef.current.set(query.toLowerCase(), remoteItems);
        if (!isCancelled && remoteItems.length > 0) {
          const validRemoteItems = remoteItems.filter((p) => matchesProductSearch(p, query));
          if (validRemoteItems.length > 0) {
            setFilteredProducts((prev) => {
              const map = new Map();
              prev.forEach((p) => { if (p?.id) map.set(p.id, p); });
              validRemoteItems.forEach((p) => { if (p?.id && !map.has(p.id)) map.set(p.id, p); });
              return sortProductsByRelevance(Array.from(map.values()), query);
            });
          }
        }
      } catch (e) {
        // Silently ignore search error
      }
    }, 350);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [inputValue, filteredProducts.length]);

  useEffect(() => {
    if (!showDropdown) return;

    updateDropdownPosition();

    const handleReposition = () => updateDropdownPosition();
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);

    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [showDropdown, inputValue, filteredProducts.length]);

  const selectProduct = (product) => {
    setFieldValue(`items.${idx}.product`, product.name);
    setFieldValue(`items.${idx}.product_id`, product.id);
    setFieldValue(`items.${idx}.manufacturer`, product.manufacturer || "");
    setFieldValue(`items.${idx}.internal_reference`, product.internal_reference || "");
    const storageCond = product?.meta?.storage_condition || product?.storage_condition || "";
    setFieldValue(`items.${idx}.storage_condition`, storageCond);
    setFieldValue(`items.${idx}.unit`, product.unit || 'pcs');
    const initialPrice = Number(product.sale_price ?? product.price ?? 0) || 0;
    setFieldValue(`items.${idx}.price`, initialPrice);
    const purPrice = Number(product.cost_price ?? product.purchase_price ?? product.price ?? 0) || 0;
    setFieldValue(`items.${idx}.purchase_price`, purPrice);
    // Calculate amount automatically: (Unit Price × Qty) − Disc%
    const quantity = values.items[idx]?.quantity || 1;
    const amount = calculateLineAmount(quantity, initialPrice, 0);
    setFieldValue(`items.${idx}.amount`, amount);
    setFieldValue(`items.${idx}.hsn_sac_code`, product.hsn_code || product.hsn_sac_code || "");
    setFieldValue(`items.${idx}.description`, product.description || "");
    setFieldValue(`items.${idx}.product_description`, product.description || "");
    setFieldValue(`items.${idx}.discount`, 0);
    setFieldValue(`items.${idx}.tax`, product.tax || 0);
    setFieldValue(`items.${idx}.isExistingProduct`, true);
    setInputValue(product.name);
    setShowDropdown(false);
    setSelectedIndex(-1);
    if (setActiveDropdownIdx) setActiveDropdownIdx(null);
    
    // Trigger auto-add row functionality after product selection
    if (onInputChange) {
      onInputChange();
    }
    if (onSelectProduct) {
      onSelectProduct(product);
    }
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setInputValue(value);
    setFieldValue(`items.${idx}.product`, value);
    setSelectedIndex(-1);

    if (!value.trim()) {
      setFieldValue(`items.${idx}.isExistingProduct`, false);
      setFieldValue(`items.${idx}.product_id`, null);
      setShowDropdown(false);
      if (setActiveDropdownIdx) setActiveDropdownIdx(null);
      return;
    }

    if (setActiveDropdownIdx) setActiveDropdownIdx(idx);
    setShowDropdown(true);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <Field name={`items.${idx}.product`}>
        {({ field, meta }) => (
          <div>
            <div className="relative">
              <input
                {...field}
                value={inputValue}
                onChange={handleInputChange}
                onFocus={() => {
                  setIsFocused(true);
                  if (setActiveDropdownIdx) setActiveDropdownIdx(idx);
                  const query = (inputValue || "").trim();
                  const exactMatch = (filteredProducts || []).some(
                    (p) => (p.name || '').trim().toLowerCase() === query.toLowerCase()
                  );
                  const showAddButton = Boolean(query && !exactMatch && onCreateNewProduct);
                  if (query && (filteredProducts.length > 0 || showAddButton)) {
                    setShowDropdown(true);
                  }
                }}
                onBlur={() => {
                  setIsFocused(false);
                }}
                placeholder="Product name"
                data-counter-item-search="true"
                className={`${ITEM_INPUT_CLASS} transition-all ${showDescription && !descExpanded && !hasDescription ? "!pr-7" : ""}`}
                autoComplete="off"
                onKeyDown={(e) => {
                  const exactMatch = (filteredProducts || []).some(
                    (p) => (p.name || '').trim().toLowerCase() === (inputValue || '').trim().toLowerCase()
                  );
                  const showAddButton = Boolean(inputValue.trim() && !exactMatch && onCreateNewProduct);
                  const displayLimit = Math.min(filteredProducts.length, 50);
                  const totalOptions = displayLimit + (showAddButton ? 1 : 0);

                  if (e.key === 'Tab') {
                    if (showDropdown && filteredProducts.length === 1 && !showAddButton) {
                      e.preventDefault();
                      selectProduct(filteredProducts[0]);
                    } else if (showDropdown && selectedIndex >= 0 && selectedIndex < displayLimit) {
                      e.preventDefault();
                      selectProduct(filteredProducts[selectedIndex]);
                    } else if (showDropdown && selectedIndex === displayLimit && showAddButton) {
                      e.preventDefault();
                      setShowDropdown(false);
                      setSelectedIndex(-1);
                      if (setActiveDropdownIdx) setActiveDropdownIdx(null);
                      onCreateNewProduct(inputValue.trim(), idx);
                    }
                    setShowDropdown(false);
                    setSelectedIndex(-1);
                    if (setActiveDropdownIdx) setActiveDropdownIdx(null);
                    return;
                  }

                  // Handle dropdown navigation
                  if (showDropdown && totalOptions > 0) {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setSelectedIndex(prev => (prev < totalOptions - 1) ? prev + 1 : 0);
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setSelectedIndex(prev => (prev > 0) ? prev - 1 : totalOptions - 1);
                    } else if (e.key === 'Enter') {
                      if (filteredProducts.length === 1 && !showAddButton) {
                        e.preventDefault();
                        selectProduct(filteredProducts[0]);
                      } else if (selectedIndex >= 0 && selectedIndex < displayLimit) {
                        e.preventDefault();
                        selectProduct(filteredProducts[selectedIndex]);
                      } else if (selectedIndex === displayLimit && showAddButton) {
                        e.preventDefault();
                        setShowDropdown(false);
                        setSelectedIndex(-1);
                        if (setActiveDropdownIdx) setActiveDropdownIdx(null);
                        onCreateNewProduct(inputValue.trim(), idx);
                      }
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setShowDropdown(false);
                      setSelectedIndex(-1);
                      if (setActiveDropdownIdx) setActiveDropdownIdx(null);
                    }
                  } else if (e.key === 'Escape') {
                    setShowDropdown(false);
                    setSelectedIndex(-1);
                    if (setActiveDropdownIdx) setActiveDropdownIdx(null);
                  }
                }}
              />
              {showDescription && !descExpanded && !hasDescription && (
                <button
                  type="button"
                  tabIndex={-1}
                  title="Add note"
                  aria-label="Add note"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setDescExpanded(true);
                    setFocusDesc(true);
                  }}
                  className="absolute right-1 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-secondary)] text-sm leading-none px-1"
                >
                  +
                </button>
              )}
            </div>
            {meta.touched && meta.error && (
              <div className="text-[var(--status-danger)] text-xs mt-1">{meta.error}</div>
            )}
            {showManufacturer && (values.items[idx]?.manufacturer || values.items[idx]?.product_detail?.manufacturer) && (
              <div className="text-xs text-[var(--text-muted)] font-medium italic mt-0.5 tracking-wide">
                ({values.items[idx]?.manufacturer || values.items[idx]?.product_detail?.manufacturer})
              </div>
            )}
            {showDescription && (descExpanded || hasDescription) && (
              <div className="mt-1">
                <textarea
                  ref={descRef}
                  rows={1}
                  value={descValue}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFieldValue(`items.${idx}.description`, val);
                    setFieldValue(`items.${idx}.product_description`, val);
                    e.target.style.height = 'auto';
                    e.target.style.height = `${Math.max(22, e.target.scrollHeight)}px`;
                  }}
                  onFocus={(e) => {
                    e.target.style.height = 'auto';
                    e.target.style.height = `${Math.max(22, e.target.scrollHeight)}px`;
                  }}
                  onBlur={(e) => {
                    if (!e.target.value.trim()) setDescExpanded(false);
                  }}
                  placeholder="Enter a description / note..."
                  className="w-full bg-transparent border-0 border-b border-transparent hover:border-[var(--border-subtle)] focus:border-[var(--border-focus)] focus:ring-1 focus:ring-[var(--border-focus)] focus:bg-[var(--bg-surface-hover)] rounded px-1.5 py-0.5 text-[var(--text-secondary)] placeholder-[var(--text-muted)] focus:placeholder-[var(--text-muted)] outline-none transition-all text-xs leading-relaxed resize-none italic"
                />
              </div>
            )}
          </div>
        )}
      </Field>
        {(() => {
          const hasItems = filteredProducts.length > 0;
          const exactMatch = (filteredProducts || []).some(
            (p) => (p.name || '').trim().toLowerCase() === (inputValue || '').trim().toLowerCase()
          );
          const showAddButton = Boolean(inputValue.trim() && !exactMatch && onCreateNewProduct);

          if (!showDropdown || (!hasItems && !showAddButton) || !dropdownStyle || typeof document === "undefined") {
            return null;
          }

          return createPortal(
            <div
              ref={listRef}
              style={dropdownStyle}
              onMouseDown={(e) => {
                // Prevent bubbling to outer click handlers
                e.stopPropagation();
              }}
              className="max-h-60 overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl backdrop-blur-xl"
            >
              {filteredProducts.slice(0, 50).map((product, index) => (
                <div
                  key={product.id}
                  data-index={index}
                  className={`cursor-pointer border-b border-[var(--border-subtle)] px-4 py-3 text-sm transition-colors last:border-0 ${
                    index === selectedIndex
                      ? 'bg-[var(--accent-primary)]/15 border-l-4 border-[var(--accent-primary)] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
                  }`}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    selectProduct(product);
                  }}
                >
                  <div className="font-medium text-[var(--text-primary)] flex items-center justify-between">
                    <span>{product.name}</span>
                    {product.item_code && <span className="text-xs text-[var(--text-muted)] font-mono">{product.item_code}</span>}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--text-muted)] flex items-center gap-2 flex-wrap">
                    {product.manufacturer && <span className="text-[var(--accent-primary)] font-medium italic">Mfr: {product.manufacturer}</span>}
                    {product.internal_reference && <span className="text-[var(--status-warning)] font-mono text-xs">Ref: {product.internal_reference}</span>}
                    <span>Unit: {product.unit || 'pcs'}</span>
                    <span>Price: {getCurrencySymbol()}{product.sale_price ?? product.price ?? 0}</span>
                  </div>
                </div>
              ))}
              {filteredProducts.length > 50 && (
                <div className="border-t border-[var(--border-subtle)] px-4 py-2 text-center text-xs italic text-[var(--text-muted)]">
                  Showing top 50 results...
                </div>
              )}
              {showAddButton && (
                <button
                  type="button"
                  data-index={Math.min(filteredProducts.length, 50)}
                  className={`w-full border-t border-[var(--border-subtle)] px-4 py-3 text-left text-sm transition-colors font-medium flex items-center gap-2 ${
                    selectedIndex === Math.min(filteredProducts.length, 50)
                      ? 'bg-[var(--accent-primary)]/15 border-l-4 border-[var(--accent-primary)] text-[var(--accent-primary)]'
                      : 'text-[var(--accent-primary)] hover:bg-[var(--bg-surface-hover)]'
                  }`}
                  onMouseEnter={() => setSelectedIndex(Math.min(filteredProducts.length, 50))}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setShowDropdown(false);
                    setSelectedIndex(-1);
                    if (setActiveDropdownIdx) setActiveDropdownIdx(null);
                    onCreateNewProduct(inputValue.trim(), idx);
                  }}
                >
                  <span className="text-base font-bold leading-none">➕</span>
                  <span>Add to inventory: "{inputValue.trim()}"</span>
                </button>
              )}
            </div>,
            document.body
          );
        })()}
    </div>
  );
}

// Customer Autocomplete Component  
export function CustomerAutocomplete({ values, setFieldValue, customers }) {
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [inputValue, setInputValue] = useState(values.customer_name || "");
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [showNewCustomerModal, setShowNewCustomerModal] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEscKey(() => setShowDropdown(false), showDropdown, 30);

  useEffect(() => {
    if (!showDropdown || !listRef.current || selectedIndex < 0) return;
    const activeEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex, showDropdown]);

  // Sync inputValue with Formik values
  useEffect(() => {
    setInputValue(values.customer_name || "");
  }, [values.customer_name]);

  const selectCustomer = (customer) => {
    // New API: set customer_name directly, optionally set email for Customer record creation
    setFieldValue('customer_name', customer.name);
    setFieldValue('customer_email', customer.email || '');
    setFieldValue('customer_phone', customer.phone || '');
    setFieldValue('customer_address', customer.address || '');
    setFieldValue('customer_gstin', customer.gstin || '');
    const savedList = getSavedShippingList(customer);
    const savedShippingAddress = savedList.length > 0
      ? savedList[0]
      : (customer.shipping_address || customer.address || '');
    setFieldValue('delivery_address', savedShippingAddress);
    setFieldValue('customer', customer.id || null);

    // R20: POS from GSTIN state, else address state (normalised to the picker's state code).
    const posCode = customerPosCode(customer);
    if (posCode) setFieldValue('place_of_supply', posCode);
    setFieldValue('default_pos', posCode || '');

    setInputValue(customer.name);
    setShowDropdown(false);
    setSelectedIndex(-1);
  };

  const clearCustomerDetails = (isTotalClear = false) => {
    const prevBilling = values.customer_address;
    const prevDelivery = values.delivery_address;
    const prevCustId = values.customer;
    const prevDefaultPos = values.default_pos;
    const prevPos = values.place_of_supply;

    setFieldValue('customer', null);
    setFieldValue('customer_id', null);
    setFieldValue('customer_email', '');
    setFieldValue('customer_phone', '');
    setFieldValue('customer_address', '');
    setFieldValue('customer_gstin', '');
    setFieldValue('default_pos', '');

    if (isTotalClear) {
      const cust = (customers || []).find((c) => c.id === prevCustId);
      const savedList = cust ? getSavedShippingList(cust) : [];
      const isFromCust =
        !prevDelivery ||
        normalizeAddressText(prevDelivery) === normalizeAddressText(prevBilling) ||
        savedList.some((addr) => normalizeAddressText(addr) === normalizeAddressText(prevDelivery));

      if (isFromCust) {
        setFieldValue('delivery_address', '');
      }
      if (prevPos && prevDefaultPos && stateToCode(prevPos) === stateToCode(prevDefaultPos)) {
        setFieldValue('place_of_supply', '');
      }
      if (values.bill_to_ship_to) {
        setFieldValue('bill_to_ship_to', false);
      }
    }
  };

  const handleClear = () => {
    setInputValue("");
    setFieldValue('customer_name', "");
    clearCustomerDetails(true);
    setShowDropdown(false);
    setSelectedIndex(-1);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setInputValue(value);
    setFieldValue('customer_name', value);  // For manual entry, store the name
    setSelectedIndex(-1);

    const typed = value.trim().toLowerCase();
    const isBlank = !typed;
    const selectedStillMatches = Boolean(
      values.customer &&
      (customers || []).some(
        (c) => c.id === values.customer && (c.name || '').trim().toLowerCase() === typed
      )
    );
    if (isBlank) {
      clearCustomerDetails(true);
    } else if (!selectedStillMatches && (values.customer || values.customer_id || values.customer_email || values.customer_address || values.customer_gstin)) {
      clearCustomerDetails(false);
    }

    if (value.trim()) {
      const query = value.toLowerCase();
      const filtered = (customers || []).filter(customer =>
        customer.name?.toLowerCase().includes(query) ||
        (customer.email && customer.email.toLowerCase().includes(query)) ||
        (customer.phone && customer.phone.includes(query)) ||
        (customer.gstin && customer.gstin.toLowerCase().includes(query))
      );
      setFilteredCustomers(filtered);
      setShowDropdown(true);
    } else {
      setShowDropdown(false);
    }
  };

  return (
    <div className="relative">
      <Field name="customer_name">
        {({ meta }) => (
          <div>
            <div className="relative">
              <input
                ref={inputRef}
                name="customer_name"
                id="customer_name"
                value={inputValue}
                onChange={handleInputChange}
                onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                onFocus={() => {
                  if (inputValue.trim()) {
                    setShowDropdown(true);
                  }
                }}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                data-1p-ignore="true"
                onKeyDown={(e) => {
                  if (showDropdown) {
                    const isExactMatch = (customers || []).some(
                      (c) => c.name?.trim().toLowerCase() === inputValue.trim().toLowerCase()
                    );
                    const showAddNew = Boolean(inputValue.trim() && !isExactMatch);
                    const displayLimit = Math.min(filteredCustomers.length, 50);
                    const totalItems = displayLimit + (showAddNew ? 1 : 0);
                    
                    if (e.key === 'Tab') {
                      if (filteredCustomers.length === 1) {
                        selectCustomer(filteredCustomers[0]);
                      } else if (selectedIndex >= 0 && selectedIndex < displayLimit) {
                        selectCustomer(filteredCustomers[selectedIndex]);
                      }
                      setShowDropdown(false);
                      setSelectedIndex(-1);
                      return;
                    }
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setSelectedIndex(prev => (prev < totalItems - 1) ? prev + 1 : 0);
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setSelectedIndex(prev => (prev > 0) ? prev - 1 : totalItems - 1);
                    } else if (e.key === 'Enter') {
                      if (filteredCustomers.length === 1 && !showAddNew) {
                        e.preventDefault();
                        selectCustomer(filteredCustomers[0]);
                      } else if (selectedIndex >= 0) {
                        e.preventDefault();
                        if (selectedIndex < displayLimit) {
                          selectCustomer(filteredCustomers[selectedIndex]);
                        } else if (showAddNew) {
                          // "Add New Customer" option
                          setShowNewCustomerModal(true);
                          setShowDropdown(false);
                        }
                      }
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setShowDropdown(false);
                      setSelectedIndex(-1);
                    }
                  }
                }}
                placeholder="Customer name"
                className={`w-full bg-[var(--bg-primary)] border ${
                  meta.error
                    ? 'border-[var(--status-danger)] focus:border-[var(--status-danger)] ring-1 ring-[var(--status-danger)]'
                    : 'border-[var(--border-subtle)]'
                } rounded-xl px-4 py-3 pr-10 text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all ${HEADER_FIELD_FOCUS}`}
              />
              {Boolean(inputValue) && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-md transition-colors"
                  title="Clear customer"
                  aria-label="Clear customer"
                >
                  <XMarkIcon className="w-4 h-4" />
                </button>
              )}
            </div>
            {meta.error && (
              <div className="text-[var(--status-danger)] text-sm mt-1">{meta.error}</div>
            )}
          </div>
        )}
      </Field>
      {showDropdown && (
        <div ref={listRef} className="absolute z-50 mt-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-2xl w-full max-h-64 overflow-y-auto backdrop-blur-xl">
          {filteredCustomers.slice(0, 50).map((customer, index) => (
            <div
              key={customer.id}
              data-index={index}
              className={`px-4 py-3 cursor-pointer text-sm border-b border-[var(--border-subtle)] last:border-0 transition-colors ${
                index === selectedIndex
                  ? 'bg-[var(--accent-primary)]/15 border-l-4 border-[var(--accent-primary)] text-[var(--text-primary)]' 
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]'
              }`}
              onMouseEnter={() => setSelectedIndex(index)}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                selectCustomer(customer);
              }}
            >
              <div className="font-semibold text-[var(--text-primary)] flex items-center justify-between">
                <span>{customer.name}</span>
                {customer.gstin && (
                  <span className="text-xs bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] px-2 py-0.5 rounded border border-[var(--accent-primary)]/30 font-mono">
                    GST: {customer.gstin}
                  </span>
                )}
              </div>
              <div className="text-[var(--text-muted)] text-xs mt-1 flex items-center gap-3 truncate">
                {customer.phone && <span>📞 {customer.phone}</span>}
                {customer.email && <span className="truncate">✉️ {customer.email}</span>}
                {customer.address && <span className="truncate">📍 {customer.address}</span>}
              </div>
            </div>
          ))}
          {filteredCustomers.length > 50 && (
             <div className="px-4 py-2 text-xs text-[var(--text-muted)] text-center italic border-t border-[var(--border-subtle)]">
                Showing top 50 results...
             </div>
          )}
          {inputValue.trim() && !(customers || []).some((c) => c.name?.trim().toLowerCase() === inputValue.trim().toLowerCase()) && (
            <div
              data-index={Math.min(filteredCustomers.length, 50)}
              className={`px-4 py-3 cursor-pointer text-sm border-t border-[var(--border-subtle)] transition-colors ${
                selectedIndex === Math.min(filteredCustomers.length, 50)
                  ? 'bg-[var(--accent-primary)]/15 border-l-4 border-[var(--accent-primary)] text-[var(--accent-primary)]' 
                  : 'text-[var(--accent-primary)] hover:bg-[var(--bg-surface-hover)] font-medium'
              }`}
              onMouseEnter={() => setSelectedIndex(Math.min(filteredCustomers.length, 50))}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowNewCustomerModal(true);
                setShowDropdown(false);
              }}
            >
              <div className="font-semibold flex items-center gap-2">
                <span>➕</span> Add New Customer: "{inputValue}"
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Unified New Customer Modal (same format as Customers section) */}
      {showNewCustomerModal && (
        <CustomerForm
          isOpen={showNewCustomerModal}
          initialName={inputValue.trim()}
          escPriority={20}
          onClose={() => setShowNewCustomerModal(false)}
          onSaved={(createdCust) => {
            if (createdCust) {
              selectCustomer(createdCust);
            }
            setShowNewCustomerModal(false);
          }}
        />
      )}
    </div>
  );
}

const isUUID = (s) => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s.trim());

const SalesSchema = Yup.object().shape({
  // Required fields
  customer_name: Yup.string()
    .trim()
    .required("Please select a customer")
    .min(1, "Please select a customer")
    .max(255),
  // Empty = auto-assigned on final save (do not pre-fill INV-### on open)
  invoice_number: Yup.string().max(100),
  warehouse: Yup.string().nullable(),
  invoice_date: Yup.string().required("Invoice date is required"),
  
  // Optional fields for customer record creation
  customer_email: Yup.string().email("Invalid email format").nullable(),
  customer_phone: Yup.string().nullable(),
  customer_address: Yup.string().nullable(),
  customer_gstin: yupGstinOptional(Yup),
  delivery_address: Yup.string().nullable(),
  due_date: Yup.string().nullable().test(
    'not-past-date',
    'Due date cannot be in the past',
    function (value) {
      if (this.options?.context?.documentType === 'quotation') return true;
      return !value || value >= getTodayKolkata();
    }
  ),
  
  // Optional invoice fields
  gst_treatment: Yup.string().nullable(),
  journal: Yup.string().nullable(),
  total_amount: Yup.number().nullable(),
  
  // Items array - at least one item required
  items: Yup.array().of(
    Yup.object().shape({
      row_type: Yup.string().nullable(),
      // Required item fields for regular items
      product: Yup.string().when('row_type', {
        is: 'note',
        then: () => Yup.string().nullable(),
        otherwise: () => Yup.string().required("Product is required").min(1),
      }),
      quantity: Yup.number().when('row_type', {
        is: 'note',
        then: () => Yup.number().nullable(),
        otherwise: () => Yup.number().required("Quantity is required").min(0),
      }),
      free_quantity: Yup.number().nullable().min(0),
      batch: Yup.string().nullable(),
      price: Yup.number().when('row_type', {
        is: 'note',
        then: () => Yup.number().nullable(),
        otherwise: () => Yup.number().required("Price is required").min(0),
      }),
      amount: Yup.number().nullable(),
      description: Yup.string().nullable(),
      
      // Optional item fields
      hsn_sac_code: Yup.string().nullable(),
      unit: Yup.string().nullable(),
      discount: Yup.number().nullable().min(0),
      tax: Yup.number().nullable().min(0),
    })
  ).test(
    "has-positive-qty",
    "Each item must have either quantity or free quantity greater than 0",
    (items) => !items || items.every((i) => i?.row_type === 'note' || (Number(i?.quantity) || 0) + (Number(i?.free_quantity) || 0) > 0)
  ).min(1, "At least one item is required"),
});

const DEFAULT_ITEM_SETTINGS = {
  show_item_description: true,
  show_item_manufacturer: true,
  show_item_internal_reference: false,
  show_item_hsn: true,
  show_item_batch: true,
  require_item_batch: false,
  show_item_free_quantity: true,
  show_item_discount: true,
  show_item_tax: true,
  show_item_storage_condition: false,
  show_item_purchase_price: false,
};

export default function SalesForm({
  isOpen,
  onClose,
  editData,
  invoicePrefix = "INV",
  documentType = "invoice",
  forceDraft = false,
  createDocument = createSalesInvoice,
  updateDocument = updateSalesInvoice,
  fetchDocument = null,
  getNextNumber = getNextInvoiceNumber,
  finalSubmitStatus = 'final',
  aiDraftData = null,
  onSaved = null,
  readOnly = false,
}) {
  const queryClient = useQueryClient();
  const isQuotation = documentType === "quotation";
  const isDeliveryChallan = documentType === "delivery_challan";
  const isSalesOrder = documentType === "sales_order";
  const isLocked = Boolean(readOnly);
  const isEdit = !!editData && !!editData.id;

  const detailQueryKey = isDeliveryChallan
    ? "deliveryChallan"
    : isQuotation
    ? "quotation"
    : isSalesOrder
    ? "salesOrder"
    : "salesInvoice";

  const fetchDetailFn = fetchDocument || (
    isDeliveryChallan
      ? getDeliveryChallan
      : isQuotation
      ? getQuotation
      : isSalesOrder
      ? getSalesOrder
      : getSalesInvoice
  );

  // Fetch full document details when editing so line items and totals are always populated
  // even when the list endpoint/row omits nested items.
  const { data: detailData, isLoading: isDetailLoading } = useQuery({
    queryKey: [detailQueryKey, editData?.id],
    queryFn: () => fetchDetailFn(editData.id),
    enabled: Boolean(isOpen && editData?.id),
    staleTime: 0,
  });

  const resolvedEditData = useMemo(
    () => (detailData ? { ...editData, ...detailData } : editData),
    [editData, detailData]
  );

  const isWaitingForDetail = Boolean(
    isEdit && isDetailLoading && !(editData?.items && editData.items.length > 0)
  );

  const hasLinkedSalesOrder = Boolean(
    isQuotation && (resolvedEditData?.status === 'converted' || resolvedEditData?.status === 'partially_converted')
  );
  const protectedItemQtyById = useMemo(() => {
    const map = {};
    if (!hasLinkedSalesOrder) return map;
    (resolvedEditData?.items || []).forEach((item) => {
      const isNote = item.row_type === 'note' || (!item.product && !!item.description);
      if (isNote || item.id == null || item.id === '') return;
      map[String(item.id)] = Number(item.quantity) || 0;
    });
    return map;
  }, [hasLinkedSalesOrder, resolvedEditData?.items]);
  const getProtectedMinQty = (item) => {
    if (!item?.id) return 0;
    const minQty = protectedItemQtyById[String(item.id)];
    return minQty == null ? 0 : minQty;
  };
  const isProtectedProductLine = (item) => (
    item?.row_type !== 'note' && item?.id != null && item.id !== '' && protectedItemQtyById[String(item.id)] != null
  );

  const handleBeforeCloseRef = React.useRef(null);
  const [draggedRowIndex, setDraggedRowIndex] = useState(null);
  const [dragOverRowIndex, setDragOverRowIndex] = useState(null);
  const [challanComposer, setChallanComposer] = useState({ open: false, number: "", date: "" });

  useEffect(() => {
    if (!isOpen) {
      setChallanComposer({ open: false, number: "", date: "" });
    }
  }, [isOpen]);

  // Register hierarchical ESC key navigation for this form (auto-saves draft if data entered)
  useEscKey(() => (handleBeforeCloseRef.current ? handleBeforeCloseRef.current() : onClose()), isOpen, 10);

  // Counter Billing Keyboard Shortcuts (F2/Ctrl+S Save, F3 Party, F8 Item/Barcode, Alt+N +Row, Enter->Tab)
  useCounterBillingShortcuts({
    isOpen,
    onSaveToast: () => {
      toast.info(`Saving ${isSalesOrder ? 'Sales Order' : isDeliveryChallan ? 'Delivery Challan' : isQuotation ? 'Quotation' : 'Invoice'}...`);
    },
  });
  const formikRef = React.useRef(null);
  const itemsGridRef = React.useRef(null);
  const submitActionRef = React.useRef(forceDraft ? 'draft' : 'final');
  const [showColumnPicker, setShowColumnPicker] = useState(false);
  const columnPickerRef = React.useRef(null);
  const [roundOffApplied, setRoundOffApplied] = useState(false);
  const [productCreationState, setProductCreationState] = useState(null);
  const [activeProductIdx, setActiveProductIdx] = useState(null);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [catalogSyncModal, setCatalogSyncModal] = useState(null);
  // Missing-product HSN prompt: { rows: [{ key, name, hsn }], resolve }
  const [missingHsnModal, setMissingHsnModal] = useState(null);
  // Challan stock reduction warning modal: { warnings: [...], resolve }
  const [challanStockModal, setChallanStockModal] = useState(null);
  const billToShipToManualRef = useRef(false);
  const [shippingEditState, setShippingEditState] = useState(null);
  const [isSavingShippingAddr, setIsSavingShippingAddr] = useState(false);

  useEffect(() => {
    setShippingEditState(null);
    billToShipToManualRef.current = false;
    setActiveProductIdx(null);
  }, [isOpen, editData?.id]);

  const isFormDirty = Boolean(
    isOpen && !isLocked && formikRef.current?.dirty &&
    (formikRef.current?.values?.customer_name || (formikRef.current?.values?.items && formikRef.current.values.items.some(it => it.product || it.quantity > 0)))
  );

  useUnsavedPrompt(isFormDirty, {
    storageKey: `sales_form_${documentType}_${editData?.id || 'new'}`,
    formData: formikRef.current?.values,
    message: 'You have unsaved changes in this document. Leaving now will discard entered line items.',
  });

  // Hierarchical ESC key handlers
  useEscKey(() => setShowColumnPicker(false), showColumnPicker, 30);
  useEscKey(() => setProductCreationState(null), Boolean(productCreationState), 25);
  useEscKey(() => setCatalogSyncModal(null), Boolean(catalogSyncModal), 25);
  useEscKey(() => {
    if (challanStockModal) {
      challanStockModal.resolve(false);
      setChallanStockModal(null);
    }
  }, Boolean(challanStockModal), 30);

  // Click-outside listener for Column Picker dropdown
  useEffect(() => {
    if (!showColumnPicker) return;
    const handleClickOutside = (event) => {
      if (columnPickerRef.current && !columnPickerRef.current.contains(event.target)) {
        setShowColumnPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showColumnPicker]);

  useEffect(() => {
    if (!isOpen) return;
    const existingRoundOff = Number(resolvedEditData?.round_off || 0);
    setRoundOffApplied(existingRoundOff !== 0);
  }, [isOpen, resolvedEditData?.id, resolvedEditData?.round_off]);

  // Round half up to the rupee on whole paise (avoids float error such as 1157.5 -> 1157.4999).
  const computeRoundedTotal = (amount) => {
    const paise = Math.round(Number(amount || 0) * 100);
    const sign = paise < 0 ? -1 : 1;
    const abs = Math.abs(paise);
    const rupees = Math.floor(abs / 100);
    return sign * (abs - rupees * 100 >= 50 ? rupees + 1 : rupees);
  };

  const { data: subscriptionData } = useQuery({
    queryKey: ["subscription-entitlements"],
    queryFn: getSubscriptionEntitlements,
    enabled: isOpen,
    staleTime: 5 * 60 * 1000,
  });
  const entitlements = subscriptionData?.data || {};
  const currentPlanCode = String(entitlements?.plan?.code || entitlements?.plan_code || "starter").toLowerCase();
  const isStarterPlan = currentPlanCode === "starter" || currentPlanCode === "free";
  const canAccessInventory = Boolean(entitlements?.can?.inventory);
  
  const { data: warehousesResult } = useQuery({
    queryKey: ["warehouses"],
    queryFn: getWarehouses,
    enabled: isOpen && canAccessInventory,
  });
  const warehouses = Array.isArray(warehousesResult) ? warehousesResult : warehousesResult?.data || warehousesResult?.results || [];
  
  
  // Lifted state: Fetch products and customers once at top level
  const { data: productsResult } = useQuery({ 
      queryKey: ["products"], 
      queryFn: () => getProducts({
        ordering: "name",
        page_size: 200,
      }),
      enabled: isOpen && canAccessInventory,
      staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });
  const products = Array.isArray(productsResult) ? productsResult : productsResult?.data || productsResult?.results || [];

  const { data: customersResult } = useQuery({ 
      queryKey: ["customers", "dropdown"], 
      queryFn: () => getCustomers({ page_size: 1000 }),
      staleTime: 5 * 60 * 1000, 
  });
  const customers = Array.isArray(customersResult) ? customersResult : customersResult?.data || customersResult?.results || [];
  
  // State to track selected warehouse for stock filtering
  const [selectedWarehouseId, setSelectedWarehouseId] = useState(
    typeof resolvedEditData?.warehouse === 'object' ? resolvedEditData.warehouse?.id : (resolvedEditData?.warehouse || "")
  );

  useEffect(() => {
    const wh = typeof resolvedEditData?.warehouse === 'object' ? resolvedEditData.warehouse?.id : (resolvedEditData?.warehouse || "");
    setSelectedWarehouseId(wh);
  }, [resolvedEditData?.warehouse]);

  const { data: stockPointsResult } = useQuery({
    queryKey: ["stockPoints", selectedWarehouseId],
    queryFn: () => getStockPoints(selectedWarehouseId ? { warehouse: selectedWarehouseId } : {}),
    enabled: canAccessInventory,
  });
  const stockPoints = Array.isArray(stockPointsResult) ? stockPointsResult : stockPointsResult?.data || stockPointsResult?.results || [];

  const getProductBatchesForItem = (item) => {
    if (!item) return [];
    const prodId = item.product_id || item.product_detail?.id || (typeof item.product === 'object' ? item.product?.id : null);
    const prodName = (typeof item.product === 'string' ? item.product : item.product_name || item.product_detail?.name || "").trim().toLowerCase();

    return (Array.isArray(stockPoints) ? stockPoints : [])
      .filter((sp) => {
        if (!sp) return false;
        const spProdId = sp.product_id || sp.batch?.product || sp.product;
        const spProdName = (sp.product_name || "").trim().toLowerCase();
        const idMatch = prodId && spProdId && String(prodId) === String(spProdId);
        const nameMatch = prodName && spProdName && prodName === spProdName;
        return (idMatch || nameMatch) && Number(sp.quantity || 0) > 0;
      })
      .map((sp) => {
        const batchId = typeof sp.batch === 'object' ? sp.batch?.id : (sp.batch || sp.id);
        const batchNum = sp.batch_number || sp.batch?.batch_number || 'Batch';
        const qty = sp.quantity || 0;
        return { id: batchId, name: batchNum, qty };
      });
  };

  const { data: invoiceSettings } = useQuery({
    queryKey: ["invoiceSettings"],
    queryFn: getInvoiceSettings,
    staleTime: 5 * 60 * 1000,
  });

  const { data: userProfileData } = useQuery({
    queryKey: ["userProfile"],
    queryFn: getUserProfile,
    staleTime: 10 * 60 * 1000,
    enabled: isOpen,
  });
  const sellerState =
    userProfileData?.billing_profile?.state ||
    userProfileData?.profile?.state ||
    userProfileData?.state ||
    null;
  const sellerGstin =
    userProfileData?.billing_profile?.gstin ||
    userProfileData?.profile?.gstin ||
    userProfileData?.gstin ||
    null;

  // UAT P1 item 4 (Rudra CA): round-off is a company setting (default on). New documents start
  // with it applied; the server recomputes the amount (half up to the rupee) on invoices.
  // /users/profile/ returns { profile, billing_profile }; the company setting lives on billing_profile.
  const companyAutoRoundOff = (
    userProfileData?.billing_profile?.auto_round_off ??
    userProfileData?.profile?.auto_round_off ??
    userProfileData?.auto_round_off
  ) !== false;
  useEffect(() => {
    if (!isOpen || editData?.id) return;
    setRoundOffApplied(companyAutoRoundOff);
  }, [isOpen, editData?.id, companyAutoRoundOff]);

  // UAT P1 #13 rework (Rudra CA): Composition / Not registered companies can't charge GST
  // (s.10 / s.32). Lock line tax at 0; the server enforces the same.
  const companyProfile = userProfileData?.billing_profile || userProfileData?.profile || userProfileData || {};
  const gstTaxLocked = taxLocked(companyProfile);
  useEffect(() => {
    if (!isOpen || !gstTaxLocked || !formikRef.current) return;
    const items = formikRef.current.values?.items || [];
    items.forEach((it, i) => {
      if (Number(it?.tax) !== 0) formikRef.current.setFieldValue(`items.${i}.tax`, 0);
    });
  });

  const itemSettings = {
    ...DEFAULT_ITEM_SETTINGS,
    ...(invoiceSettings || {}),
  };

  const { data: schemesResult } = useQuery({
    queryKey: ["activeSchemes"],
    queryFn: () => getSchemes({ active_only: 'true' }),
    enabled: isOpen,
    staleTime: 5 * 60 * 1000,
  });
  const activeSchemes = Array.isArray(schemesResult) ? schemesResult : schemesResult?.data || schemesResult?.results || [];

  const findMatchingScheme = (productId, qty) => {
    if (!productId || !activeSchemes || !activeSchemes.length) return null;
    const numericQty = parseFloat(qty) || 0;
    const matching = activeSchemes
      .filter((s) => (s.product === productId || s.product_id === productId) && s.is_active !== false)
      .sort((a, b) => (b.min_qty || 0) - (a.min_qty || 0));

    for (const s of matching) {
      if (numericQty >= (s.min_qty || 1)) {
        return s;
      }
    }
    return null;
  };

  const handleItemQuantityChange = (index, qtyValue, setFieldValue, currentValues) => {
    const item = currentValues.items[index];
    const protectedMinQty = getProtectedMinQty(item);
    let nextValue = qtyValue;
    const parsedQty = parseFloat(qtyValue);
    if (protectedMinQty > 0 && (qtyValue === '' || Number.isNaN(parsedQty) || parsedQty < protectedMinQty)) {
      nextValue = protectedMinQty;
    }
    setFieldValue(`items.${index}.quantity`, nextValue);
    const price = Number(item?.price) || 0;
    const numQty = parseFloat(nextValue) || 0;
    let discount = Number(currentValues.items[index]?.discount) || 0;

    const prodId = currentValues.items[index]?.product_id;
    if (prodId) {
      const scheme = findMatchingScheme(prodId, numQty);
      if (scheme && scheme.scheme_type === 'bogo') {
        const minQty = scheme.min_qty || 1;
        const freePerTier = scheme.free_qty || 0;
        const earnedFree = Math.floor(numQty / minQty) * freePerTier;
        if (!scheme.free_product || scheme.free_product === prodId) {
          setFieldValue(`items.${index}.free_quantity`, earnedFree);
        }
      } else if (scheme && scheme.scheme_type === 'percentage_discount') {
        const currDisc = Number(currentValues.items[index]?.discount) || 0;
        if (currDisc === 0 && Number(scheme.discount_percent) > 0) {
          discount = Number(scheme.discount_percent);
          setFieldValue(`items.${index}.discount`, discount);
        }
      } else if (currentValues.items[index]?.free_quantity > 0) {
        setFieldValue(`items.${index}.free_quantity`, 0);
      }
    }
    setFieldValue(`items.${index}.amount`, calculateLineAmount(numQty, price, discount));
  };

  const handleProductSelected = (idx, prod, setFieldValue, currentValues) => {
    if (prod?.manufacturer) {
      setFieldValue(`items.${idx}.manufacturer`, prod.manufacturer);
    }
    if (prod?.internal_reference) {
      setFieldValue(`items.${idx}.internal_reference`, prod.internal_reference);
    }
    const storageCond = prod?.meta?.storage_condition || prod?.storage_condition || "";
    if (storageCond) {
      setFieldValue(`items.${idx}.storage_condition`, storageCond);
    }
    const purPrice = Number(prod?.cost_price ?? prod?.purchase_price ?? prod?.price ?? 0) || 0;
    setFieldValue(`items.${idx}.purchase_price`, purPrice);
    const qty = parseFloat(currentValues.items[idx]?.quantity) || 1;
    const scheme = findMatchingScheme(prod.id, qty);
    if (scheme && scheme.scheme_type === 'bogo') {
      const minQty = scheme.min_qty || 1;
      const freePerTier = scheme.free_qty || 0;
      const earnedFree = Math.floor(qty / minQty) * freePerTier;
      if (!scheme.free_product || scheme.free_product === prod.id) {
        setFieldValue(`items.${idx}.free_quantity`, earnedFree);
      }
    } else if (scheme && scheme.scheme_type === 'percentage_discount') {
      if (Number(scheme.discount_percent) > 0) {
        setFieldValue(`items.${idx}.discount`, Number(scheme.discount_percent));
      }
    }
  };

  const updateInvoiceSettingsMutation = useMutation({
    mutationFn: updateInvoiceSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoiceSettings"] });
    },
  });

  const handleToggleItemSetting = (key) => {
    const nextValue = !itemSettings[key];
    updateInvoiceSettingsMutation.mutate({
      ...invoiceSettings,
      [key]: nextValue,
    });
  };

  const [availableUnits, setAvailableUnits] = useState(getAllUnits);
  const [showDocNote, setShowDocNote] = useState(false);

  const handleAddCustomUnit = (unit) => {
    saveCustomUnit(unit);
    setAvailableUnits(getAllUnits());
  };

  const handleUpdateCatalogItem = async () => {
    if (!catalogSyncModal) return;
    try {
      const { product_id, name, manufacturer, internal_reference, price, hsn_sac_code, tax, description, unit } = catalogSyncModal;
      if (!product_id) {
        toast.info("This is a new custom item. Use 'Save as New Product' to add it to your catalog.");
        return;
      }
      const updated = await patchProduct(product_id, {
        name: name || undefined,
        manufacturer: manufacturer || undefined,
        internal_reference: internal_reference || undefined,
        sale_price: Number(price) || 0,
        hsn_sac_code: hsn_sac_code || null,
        tax: Number(tax) || 0,
        description: description || null,
        unit: unit || undefined,
      });

      // Bust both React Query caches and client-side map cache
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.refetchQueries({ queryKey: ["products"] });

      if (formikRef.current && typeof catalogSyncModal.idx === 'number') {
        const itemPath = `items.${catalogSyncModal.idx}`;
        if (name) formikRef.current.setFieldValue(`${itemPath}.product`, name);
        if (manufacturer !== undefined) formikRef.current.setFieldValue(`${itemPath}.manufacturer`, manufacturer);
        if (internal_reference !== undefined) formikRef.current.setFieldValue(`${itemPath}.internal_reference`, internal_reference);
        if (price !== undefined) formikRef.current.setFieldValue(`${itemPath}.price`, Number(price));
        if (hsn_sac_code !== undefined) formikRef.current.setFieldValue(`${itemPath}.hsn_sac_code`, hsn_sac_code);
        if (tax !== undefined) formikRef.current.setFieldValue(`${itemPath}.tax`, Number(tax));
        if (unit !== undefined) formikRef.current.setFieldValue(`${itemPath}.unit`, unit);
        if (description !== undefined) formikRef.current.setFieldValue(`${itemPath}.product_description`, description);
        formikRef.current.setFieldValue(`${itemPath}.isExistingProduct`, true);
      }
      toast.success("Catalog item updated successfully!");
      setCatalogSyncModal(null);
    } catch (err) {
      toast.error(formatErrorMessage(err, "Failed to update catalog product"));
    }
  };

  const handleSaveAsNewCatalogItem = async () => {
    if (!catalogSyncModal) return;
    try {
      const { name, manufacturer, internal_reference, price, hsn_sac_code, tax, description, unit } = catalogSyncModal;
      const defaultName = name?.trim() ? name.trim() : "New Product";
      const newName = window.prompt("Enter product name to save in catalog:", defaultName);
      if (!newName || !newName.trim()) return;
      // R21 P1: the catalog requires an HSN/SAC code; ask for it instead of failing with a 400.
      let hsnForCatalog = (hsn_sac_code || "").trim();
      if (!hsnForCatalog) {
        hsnForCatalog = (window.prompt("HSN/SAC code is required to save this product in the catalog:", "") || "").trim();
        if (!hsnForCatalog) {
          formError('sales', "Not saved: an HSN/SAC code is required for catalog products.", { type: 'warning', key: 'hsn' });
          return;
        }
      }

      const created = await createProduct({
        name: newName.trim(),
        manufacturer: manufacturer || null,
        internal_reference: internal_reference || null,
        sale_price: Number(price) || 0,
        cost_price: Number(price) || 0,
        unit: unit || "pcs",
        tax: Number(tax) || 0,
        hsn_sac_code: hsnForCatalog,
        description: description || null,
        stock: 0,
      });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      if (formikRef.current && typeof catalogSyncModal.idx === 'number') {
        const itemPath = `items.${catalogSyncModal.idx}`;
        formikRef.current.setFieldValue(`${itemPath}.product`, created.name);
        formikRef.current.setFieldValue(`${itemPath}.product_id`, created.id);
        formikRef.current.setFieldValue(`${itemPath}.manufacturer`, created.manufacturer || "");
        formikRef.current.setFieldValue(`${itemPath}.internal_reference`, created.internal_reference || "");
        formikRef.current.setFieldValue(`${itemPath}.isExistingProduct`, true);
        if (created.hsn_sac_code) formikRef.current.setFieldValue(`${itemPath}.hsn_sac_code`, created.hsn_sac_code);
        if (created.unit) formikRef.current.setFieldValue(`${itemPath}.unit`, created.unit);
      }
      clearFormErrors('sales');
      toast.success(`Saved new product "${created.name}" in catalog!`);
      setCatalogSyncModal(null);
    } catch (err) {
      formError('sales', formatErrorMessage(err, "Failed to create new catalog product"), { key: 'catalog' });
    }
  };

  const handleCreateInventoryProduct = (productName, idx) => {
    setActiveProductIdx(null);
    if (!canAccessInventory) {
      toast.info("Inventory browsing is locked on Starter. Enter item details manually to create this sales bill.");
      return;
    }

    const currentItem = formikRef.current?.values?.items?.[idx] || {};

    setProductCreationState({
      idx,
      name: productName,
      manufacturer: currentItem.manufacturer || "",
      internal_reference: currentItem.internal_reference || "",
      sale_price: currentItem.price ? String(currentItem.price) : "",
      cost_price: currentItem.purchase_price !== undefined ? String(currentItem.purchase_price) : (currentItem.price ? String(currentItem.price) : ""),
      unit: currentItem.unit || "pcs",
      tax: currentItem.tax !== undefined ? String(currentItem.tax) : "0",
      hsn_sac_code: currentItem.hsn_sac_code || "",
      description: currentItem.description || currentItem.product_description || "",
    });
  };

  const handleSaveInventoryProduct = async () => {
    if (!productCreationState) return;

    try {
      const salePrice = Number(productCreationState.sale_price || 0) || 0;
      const costPrice = Number(productCreationState.cost_price || 0) || salePrice;
      const createdProduct = await createProduct({
        name: productCreationState.name,
        manufacturer: productCreationState.manufacturer || null,
        internal_reference: productCreationState.internal_reference || null,
        sale_price: salePrice,
        cost_price: costPrice,
        unit: productCreationState.unit || "pcs",
        tax: Number(productCreationState.tax || 0),
        hsn_sac_code: productCreationState.hsn_sac_code || null,
        description: productCreationState.description || null,
        stock: 0,
      });

      queryClient.invalidateQueries({ queryKey: ["products"] });

      if (formikRef.current && typeof productCreationState.idx === 'number') {
        const itemPath = `items.${productCreationState.idx}`;
        const quantity = Number(formikRef.current.values?.items?.[productCreationState.idx]?.quantity || 1);
        const normalizedPrice = Number(createdProduct.sale_price ?? salePrice) || 0;
        const normalizedPurPrice = Number(createdProduct.cost_price ?? createdProduct.purchase_price ?? createdProduct.price ?? costPrice) || 0;

        formikRef.current.setFieldValue(`${itemPath}.product`, createdProduct.name);
        formikRef.current.setFieldValue(`${itemPath}.product_id`, createdProduct.id);
        formikRef.current.setFieldValue(`${itemPath}.manufacturer`, createdProduct.manufacturer || productCreationState.manufacturer || "");
        formikRef.current.setFieldValue(`${itemPath}.internal_reference`, createdProduct.internal_reference || productCreationState.internal_reference || "");
        formikRef.current.setFieldValue(`${itemPath}.unit`, createdProduct.unit || productCreationState.unit || 'pcs');
        formikRef.current.setFieldValue(`${itemPath}.price`, normalizedPrice);
        formikRef.current.setFieldValue(`${itemPath}.purchase_price`, normalizedPurPrice);
        formikRef.current.setFieldValue(`${itemPath}.amount`, calculateLineAmount(quantity, normalizedPrice, 0));
        formikRef.current.setFieldValue(`${itemPath}.hsn_sac_code`, createdProduct.hsn_sac_code || productCreationState.hsn_sac_code || "");
        formikRef.current.setFieldValue(`${itemPath}.product_description`, createdProduct.description || productCreationState.description || "");
        formikRef.current.setFieldValue(`${itemPath}.discount`, 0);
        formikRef.current.setFieldValue(`${itemPath}.tax`, Number(createdProduct.tax ?? productCreationState.tax ?? 0));
        formikRef.current.setFieldValue(`${itemPath}.isExistingProduct`, true);
      }

      toast.success(`Added ${createdProduct.name} to inventory.`);
      setProductCreationState(null);
    } catch (error) {
      toast.error(formatErrorMessage(error, "Failed to create inventory item"));
    }
  };
  

  // Auto-focus removed: It scrolled the user to the bottom of the form which was disorienting
  
  const storedDocNumber = resolvedEditData?.order_number || resolvedEditData?.quotation_number || resolvedEditData?.invoice_number || resolvedEditData?.challan_number || "";
  const storedIsPlaceholder = !storedDocNumber || /^(DFT-|D-QT-|D-DC-|D-SO-|D-PO-|D-BILL-|D-CN-|D-DN-|PB-DRAFT-)/i.test(storedDocNumber);

  // Preview only — never write into Formik on open (avoids burning INV-### on drafts)
  const { data: nextInvData } = useQuery({
    queryKey: ["nextDocumentNumber", documentType, invoicePrefix],
    queryFn: () => getNextNumber(invoicePrefix ?? ""),
    enabled: isOpen && (!isEdit || storedIsPlaceholder),
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const previewNextNumber = (!isEdit || storedIsPlaceholder) ? (nextInvData?.next_number || "") : "";

  const extractErrorMessage = (error, defaultMsg) => {
    return formatErrorMessage(error, defaultMsg);
  };

  const createMutation = useMutation({
    mutationFn: createDocument,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["salesInvoices"] });
      queryClient.invalidateQueries({ queryKey: ["salesInvoice"] });
      queryClient.invalidateQueries({ queryKey: ["quotations"] });
      queryClient.invalidateQueries({ queryKey: ["quotation"] });
      queryClient.invalidateQueries({ queryKey: ["salesOrders"] });
      queryClient.invalidateQueries({ queryKey: ["salesOrder"] });
      queryClient.invalidateQueries({ queryKey: ["deliveryChallans"] });
      queryClient.invalidateQueries({ queryKey: ["deliveryChallan"] });
      queryClient.invalidateQueries({ queryKey: ["customer-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["customer-challans"] });
      queryClient.invalidateQueries({ queryKey: ["customer-orders"] });
      queryClient.invalidateQueries({ queryKey: ["customer-quotations"] });
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-metrics"] });
      queryClient.invalidateQueries({ queryKey: ["smart-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["nextDocumentNumber"] });
      clearFormErrors('sales');
      if (submitActionRef.current === 'draft') {
        toast.success(`${isSalesOrder ? 'Sales Order' : isDeliveryChallan ? 'Delivery Challan' : isQuotation ? 'Quotation' : 'Invoice'} saved as draft`);
      } else {
        toast.success(`${isSalesOrder ? 'Sales Order' : isDeliveryChallan ? 'Delivery Challan' : isQuotation ? 'Quotation' : 'Sales bill'} created successfully!`);
        if (!isSalesOrder && !isDeliveryChallan && !isQuotation) {
          triggerMilestone('first_invoice_created', 'First Sales Bill Issued!', 'Your GST-compliant invoice is recorded and ready.');
        }
      }
      if (typeof onSaved === 'function') {
        const savedStatus = submitActionRef.current === 'draft' ? 'draft' : (data?.status || finalSubmitStatus);
        onSaved({ ...(data || {}), status: savedStatus });
      }
      onClose();
    },
    onError: (error) => {
      if (error.response?.status === 409 && error.response?.data?.requires_stock_confirmation) {
        return;
      }
      if (error.response?.status === 409) {
          formError('sales', error.response?.data?.error || "Invoice number already exists!");
      } else {
          formError('sales',
            extractErrorMessage(
              error,
              `Failed to create ${isSalesOrder ? 'sales order' : isDeliveryChallan ? 'delivery challan' : isQuotation ? 'quotation' : 'sales bill'}`
            ),
            { autoClose: false, toastId: 'sales-save-error' }
          );
      }
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => updateDocument(id, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["salesInvoices"] });
      queryClient.invalidateQueries({ queryKey: ["salesInvoice"] });
      queryClient.invalidateQueries({ queryKey: ["quotations"] });
      queryClient.invalidateQueries({ queryKey: ["quotation"] });
      queryClient.invalidateQueries({ queryKey: ["salesOrders"] });
      queryClient.invalidateQueries({ queryKey: ["salesOrder"] });
      queryClient.invalidateQueries({ queryKey: ["deliveryChallans"] });
      queryClient.invalidateQueries({ queryKey: ["deliveryChallan"] });
      queryClient.invalidateQueries({ queryKey: ["customer-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["customer-challans"] });
      queryClient.invalidateQueries({ queryKey: ["customer-orders"] });
      queryClient.invalidateQueries({ queryKey: ["customer-quotations"] });
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-metrics"] });
      queryClient.invalidateQueries({ queryKey: ["smart-dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["products"] });
      queryClient.invalidateQueries({ queryKey: ["nextDocumentNumber"] });
      clearFormErrors('sales');
      if (submitActionRef.current === 'draft') {
        toast.success(`${isSalesOrder ? 'Sales Order' : isDeliveryChallan ? 'Delivery Challan' : isQuotation ? 'Quotation' : 'Invoice'} saved as draft`);
      } else {
        toast.success(`${isSalesOrder ? 'Sales Order' : isDeliveryChallan ? 'Delivery Challan' : isQuotation ? 'Quotation' : 'Sales bill'} updated successfully!`);
      }
      if (typeof onSaved === 'function') {
        const savedStatus = submitActionRef.current === 'draft' ? 'draft' : (data?.status || finalSubmitStatus);
        onSaved({ ...(data || {}), status: savedStatus });
      }
      onClose();
    },
    onError: (error) => {
      if (error.response?.status === 409 && error.response?.data?.requires_stock_confirmation) {
        return;
      }
      if (error.response?.status === 409) {
          formError('sales', error.response?.data?.error || "Invoice number already exists!");
      } else {
          formError('sales',
            extractErrorMessage(
              error,
              `Failed to update ${isSalesOrder ? 'sales order' : isDeliveryChallan ? 'delivery challan' : isQuotation ? 'quotation' : 'sales bill'}`
            ),
            { autoClose: false, toastId: 'sales-save-error' }
          );
      }
    },
  });

  const handleBeforeClose = async () => {
    // Avoid racing a second close that invalidates the list before the draft POST finishes
    if (createMutation.isPending || updateMutation.isPending) {
      return;
    }
    if (formikRef.current) {
      if (!formikRef.current.dirty) {
        onClose();
        return;
      }
      const values = formikRef.current.values || {};
      const cleanedItems = (values.items || []).filter((item) =>
        item.row_type === 'note'
          ? Boolean(item?.description && item.description.trim())
          : ((item?.product && item.product.trim() !== '') || item?.product_id)
      );

      const customerNameTrimmed = (values.customer_name || '').trim().toLowerCase();
      // Check if this customer is actually saved in the database
      const isSavedCustomerInDb = Boolean(
        values.customer ||
        values.customer_id ||
        (customers || []).some(c => c.id && (c.name || '').trim().toLowerCase() === customerNameTrimmed)
      );

      // Requirement: Until a customer is saved in the database, it won't get autosaved just because you press on a blank area or "Esc".
      if (!isSavedCustomerInDb) {
        onClose();
        return;
      }

      const hasCustomerName = !!customerNameTrimmed;
      const hasAtLeastOneItem = cleanedItems.length > 0;

      // AI draft review: Esc/cancel must not create a draft or reserve a number
      if (aiDraftData) {
        onClose();
        return;
      }

      // Auto-save draft on close only when the form was actually edited
      if (hasCustomerName && hasAtLeastOneItem) {
        submitActionRef.current = 'draft';
        await formikRef.current.submitForm();
        return;
      }
    }
    onClose();
  };
  handleBeforeCloseRef.current = handleBeforeClose;

  const safeDateStr = (raw) => {
    if (!raw) return "";
    try {
      if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
        return raw.trim();
      }
      const d = new Date(raw);
      if (isNaN(d.getTime())) return "";
      // Asia/Kolkata calendar day — never UTC toISOString (evening IST → yesterday)
      return getTodayKolkata(d);
    } catch {
      return "";
    }
  };

  const initialValues = useMemo(() => {
    const rawInvoiceDate = resolvedEditData?.invoice_date || resolvedEditData?.quotation_date || resolvedEditData?.challan_date || resolvedEditData?.date;
    const parsedInvoiceDate = safeDateStr(rawInvoiceDate) || getTodayKolkata();
    const editBillingAddr = resolvedEditData?.customer_address || aiDraftData?.customer_address || "";
    const editShippingAddr = resolvedEditData?.delivery_address || aiDraftData?.delivery_address || "";
    const rawEditPos = resolvedEditData?.place_of_supply || aiDraftData?.place_of_supply || "";
    const editPos = stateToCode(rawEditPos) || rawEditPos;
    const editCustId = resolvedEditData?.customer_details?.id || resolvedEditData?.customer?.id || resolvedEditData?.customer || null;
    const matchedInitCust = (customers || []).find(
      (c) =>
        (editCustId && String(c.id) === String(editCustId)) ||
        (resolvedEditData?.customer_name &&
          c.name?.trim().toLowerCase() === resolvedEditData.customer_name?.trim().toLowerCase())
    );
    const editDefaultPos =
      customerPosCode(
        matchedInitCust || {
          gstin: resolvedEditData?.customer_details?.gstin || resolvedEditData?.customer_gstin || aiDraftData?.customer_gstin || "",
          address: editBillingAddr,
          state: resolvedEditData?.customer_details?.state,
        }
      ) || "";

    return {
      // Required fields
      customer_name: resolvedEditData?.customer_name || aiDraftData?.customer_name || "",
      // Use fetched next number or edit data
      invoice_number: resolvedEditData?.order_number || resolvedEditData?.quotation_number || resolvedEditData?.invoice_number || resolvedEditData?.challan_number || "",
      invoice_date: parsedInvoiceDate,
      
      // Optional customer fields (for Customer record creation)
      customer: editCustId,
      customer_email: resolvedEditData?.customer_email || aiDraftData?.customer_email || "",
      customer_phone: resolvedEditData?.customer_phone || aiDraftData?.customer_phone || "",
      customer_address: editBillingAddr,
      customer_gstin: resolvedEditData?.customer_details?.gstin || resolvedEditData?.customer_gstin || aiDraftData?.customer_gstin || "",
      delivery_address: editShippingAddr,
      vehicle_number: resolvedEditData?.vehicle_number || "",
      transport_mode: resolvedEditData?.transport_mode || "",
      eway_bill_number: resolvedEditData?.eway_bill_number || "",
      
      // Optional invoice fields
      due_date: safeDateStr(resolvedEditData?.due_date),
      po_number: resolvedEditData?.po_number || "",
      po_date: safeDateStr(resolvedEditData?.po_date),
      challan_number: resolvedEditData?.challan_number || "",
      challan_date: safeDateStr(resolvedEditData?.challan_date),
      delivery_challans: (() => {
        if (Array.isArray(resolvedEditData?.delivery_challans) && resolvedEditData.delivery_challans.length > 0) {
          return resolvedEditData.delivery_challans
            .map((c) => ({
              challan_number: c.challan_number || "",
              challan_date: safeDateStr(c.challan_date) || "",
            }))
            .filter((c) => c.challan_number.trim());
        }
        if (resolvedEditData?.challan_number) {
          const numbers = String(resolvedEditData.challan_number).split(",").map((s) => s.trim()).filter(Boolean);
          return numbers.map((num) => ({
            challan_number: num,
            challan_date: safeDateStr(resolvedEditData.challan_date) || "",
          }));
        }
        return [];
      })(),
      gst_treatment: resolvedEditData?.gst_treatment || "registered",
      place_of_supply: editPos,
      // Auto-select Bill-to-ship-to when billing & shipping differ (respecting pre-existing inter-state POS override on edit).
      bill_to_ship_to: isEdit
        ? shouldAutoSelectBillToShipToOnInit({
            billingAddress: editBillingAddr,
            deliveryAddress: editShippingAddr,
            placeOfSupply: editPos,
            defaultPos: editDefaultPos,
          })
        : hasShippingBillingDifference(editBillingAddr, editShippingAddr),
      default_pos: editDefaultPos,
      warehouse: typeof resolvedEditData?.warehouse === 'object' ? (resolvedEditData.warehouse?.id || "") : (resolvedEditData?.warehouse || aiDraftData?.warehouse || ""),
      journal: resolvedEditData?.journal || (isSalesOrder ? "Sales" : isQuotation ? "Quotation" : isDeliveryChallan ? "Challan" : "Sales"),
      total_amount: resolvedEditData?.total_amount || null,
      notes: resolvedEditData?.notes || "",
      additional_charges: Array.isArray(resolvedEditData?.additional_charges) ? resolvedEditData.additional_charges : [],
      
      items: (() => {
        const mapped = (resolvedEditData?.items && resolvedEditData.items.length > 0) ? resolvedEditData.items.map((item, idx) => {
        const isNote = item.row_type === 'note' || (!item.product && !!item.description);
        const qty = Number(item.quantity) || (isNote ? 0 : 1);
        const price = Number(item.price || 0) || 0;
        const itemAmount = Number(item.amount) || (qty * price);
        const productId = item.product_id || item.product_detail?.id || (typeof item.product === 'object' ? item.product?.id : (isUUID(item.product) ? item.product : null));
        const productName = item.product_name || item.product_detail?.name || (typeof item.product === 'string' && !isUUID(item.product) ? item.product : (item.product_detail?.name || ""));
        const batchId = typeof item.batch === 'object' ? item.batch?.id : (item.batch || "");
        return {
          _key: item.id || `item-edit-${productId || idx}`,
          row_type: isNote ? 'note' : 'item',
          product: isNote ? "" : productName,
          product_id: isNote ? null : productId,
          description: item.description || item.product_description || item.product_detail?.description || "",
          product_description: item.description || item.product_description || item.product_detail?.description || "",
          quantity: isNote ? 0 : qty,
          free_quantity: isNote ? 0 : (Number(item.free_quantity) || 0),
          batch: isNote ? "" : batchId,
          price: isNote ? 0 : price,
          amount: isNote ? 0 : itemAmount,
          unit: isNote ? "" : (item.unit || "pcs"),
          hsn_sac_code: isNote ? "" : (item.hsn_sac_code || item.hsn_code || ""),
          discount: isNote ? 0 : (Number(item.discount) || 0),
          tax: (isNote || gstTaxLocked) ? 0 : (Number(item.tax) || 0),
          manufacturer: isNote ? "" : (item.manufacturer || item.product_detail?.manufacturer || ""),
          internal_reference: isNote ? "" : (item.internal_reference || item.product_detail?.internal_reference || ""),
          storage_condition: isNote ? "" : (item.storage_condition || item.product_detail?.storage_condition || ""),
          purchase_price: isNote ? 0 : (Number(item.purchase_price ?? item.cost_price ?? item.product_detail?.cost_price ?? 0) || 0),
          isExistingProduct: !isNote && !!productId,
          id: item.id || null,
          source_item_id: item.source_item_id || null,
        };
      }) : (aiDraftData?.items && aiDraftData.items.length > 0) ? aiDraftData.items.map((item, idx) => {
          const qty = Number(item.quantity) || 1;
          const price = Number(item.price || 0) || 0;
          const tax = Number(item.tax || 0) || 0;
          const productId = item.product_id || null;
          const taxable = qty * price;
          return {
              _key: `item-ai-${idx}`,
              product: item.product_name || item.product || "",
              product_id: productId,
              description: item.description || item.product_description || "",
              product_description: item.description || item.product_description || "",
              quantity: qty,
              free_quantity: 0,
              batch: "",
              price: price,
              amount: taxable + (taxable * tax) / 100,
              unit: item.unit || "pcs",
              hsn_sac_code: item.hsn_sac_code || "",
              discount: 0,
              tax: tax,
              manufacturer: item.manufacturer || "",
              internal_reference: item.internal_reference || "",
              storage_condition: item.storage_condition || "",
              isExistingProduct: Boolean(productId || item.isExistingProduct),
          };
      }) : [{
        _key: 'item-initial-0',
        product: "",
        product_id: null,
        description: "",
        product_description: "",
        quantity: 1,
        free_quantity: 0,
        batch: "",
        price: 0,
        amount: 0,
        unit: "pcs",
        hsn_sac_code: "",
        discount: 0,
        tax: 0,
        manufacturer: "",
        internal_reference: "",
        storage_condition: "",
        isExistingProduct: false,
      }];
        const last = mapped[mapped.length - 1];
        const lastHasData = last && (last.product?.trim() || last.product_id || last.row_type === 'note');
        if (lastHasData) {
          return [...mapped, makeEmptySalesItem()];
        }
        return mapped;
      })(),
    };
  }, [resolvedEditData, aiDraftData]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center sm:p-6">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={handleBeforeClose}></div>
      <div className="relative flex flex-col w-full h-full sm:h-[96vh] sm:max-h-[1200px] sm:max-w-[1600px] sm:w-[96vw] sm:rounded-[24px] shadow-2xl shadow-black/50 animate-fade-up sm:border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="flex-none flex justify-between items-center p-6 sm:px-8 sm:py-6 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] backdrop-blur-xl z-40">
          <div>
            <h2 className="text-xl font-bold text-[var(--text-primary)] mb-1">
              {isEdit
                ? `Edit ${isSalesOrder ? 'Sales Order' : isDeliveryChallan ? 'Delivery Challan' : isQuotation ? 'Quotation' : salesFormDocName(companyProfile)}`
                : `New ${isSalesOrder ? 'Sales Order' : isDeliveryChallan ? 'Delivery Challan' : isQuotation ? 'Quotation' : salesFormDocName(companyProfile)}`}
            </h2>
             <p className="text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-2">
              <span><kbd className="bg-[var(--bg-primary)] px-1.5 py-0.5 rounded text-[var(--text-primary)] border border-[var(--border-subtle)]">F2</kbd> / <kbd className="bg-[var(--bg-primary)] px-1.5 py-0.5 rounded text-[var(--text-primary)] border border-[var(--border-subtle)]">Ctrl+S</kbd> Save</span>
              <span>•</span>
              <span><kbd className="bg-[var(--bg-primary)] px-1.5 py-0.5 rounded text-[var(--text-primary)] border border-[var(--border-subtle)]">F3</kbd> Party</span>
              <span>•</span>
              <span><kbd className="bg-[var(--bg-primary)] px-1.5 py-0.5 rounded text-[var(--text-primary)] border border-[var(--border-subtle)]">F8</kbd> Item</span>
              <span>•</span>
              <span><kbd className="bg-[var(--bg-primary)] px-1.5 py-0.5 rounded text-[var(--text-primary)] border border-[var(--border-subtle)]">Alt+N</kbd> +Row</span>
              <span>•</span>
              <span><kbd className="bg-[var(--bg-primary)] px-1.5 py-0.5 rounded text-[var(--text-primary)] border border-[var(--border-subtle)]">Esc</kbd> Close</span>
            </p>
          </div>
          <button
            onClick={handleBeforeClose}
            className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)] transition-colors"
          >
           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        {isWaitingForDetail ? (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8">
            <FormSkeleton />
          </div>
        ) : (
        <Formik
          innerRef={formikRef}
          initialValues={initialValues}
          enableReinitialize={isEdit}
          onSubmit={async (values, { setSubmitting, setErrors, setFieldError }) => {
            if (isLocked) {
              toast.info('This document is read-only.');
              setSubmitting(false);
              return;
            }
            const isDraft = forceDraft || submitActionRef.current === "draft";
            
            // Clean up empty product rows before processing/validation
            const cleanedItems = values.items.filter(item => 
              item.row_type === 'note'
                ? Boolean(item.description && item.description.trim())
                : ((item.product && item.product.trim() !== '') || item.product_id)
            );
            const valuesToValidate = { ...values, items: cleanedItems };

            if (hasLinkedSalesOrder) {
              const missingProtected = Object.keys(protectedItemQtyById).some((id) =>
                !cleanedItems.some((item) => item.row_type !== 'note' && String(item.id) === String(id))
              );
              if (missingProtected) {
                toast.error('Cannot remove existing items after a sales order has been created.');
                setSubmitting(false);
                return;
              }
              const decreased = cleanedItems.some((item) => {
                if (item.row_type === 'note' || item.id == null || item.id === '') return false;
                const minQty = protectedItemQtyById[String(item.id)];
                return minQty != null && Number(item.quantity) < minQty;
              });
              if (decreased) {
                toast.error('Cannot decrease quantity of existing items after a sales order has been created.');
                setSubmitting(false);
                return;
              }
            }

            const customerNameTrimmed = (values.customer_name || '').trim().toLowerCase();
            const isSavedCustomerInDb = Boolean(
              values.customer ||
              values.customer_id ||
              (customers || []).some((c) => c.id && (c.name || '').trim().toLowerCase() === customerNameTrimmed)
            );

            // Drafts only require customer name
            if (isDraft) {
               if (!values.customer_name || values.customer_name.trim() === '') {
                   setFieldError('customer_name', 'Please select a customer');
                   const custEl = document.getElementById('customer_name');
                   if (custEl) custEl.focus();
                   toast.error('Please select a customer', {
                     toastId: 'customer-validation-error',
                     autoClose: 3500
                   });
                   setSubmitting(false);
                   return;
               }
            } else {
                // Final Invoices require at least one item
                if (cleanedItems.length === 0) {
                   toast.error('At least one item is required to create an invoice', { autoClose: 3500 });
                   setSubmitting(false);
                   return;
                }

                if (itemSettings.show_item_batch && itemSettings.require_item_batch) {
                  const missingBatchRow = cleanedItems.findIndex((item) => item.row_type !== 'note' && !item.batch);
                  if (missingBatchRow >= 0) {
                    toast.error(`Batch is required for row ${missingBatchRow + 1}.`, { autoClose: 3500 });
                    setSubmitting(false);
                    return;
                  }
                }
                
                // Perform validation manually for Final invoices using the cleaned items
                try {
                  await SalesSchema.validate(valuesToValidate, {
                    abortEarly: false,
                    context: { documentType, protectedItemQtyById },
                  });
                } catch (err) {
                  const errors = {};
                  const docLabel = isSalesOrder ? 'Sales Order' : isDeliveryChallan ? 'Challan' : isQuotation ? 'Quotation' : 'Invoice';
                  err.inner?.forEach(e => {
                    let msg = e.message;
                    if (msg.includes('Invoice number')) {
                      msg = msg.replace('Invoice number', `${docLabel} number`);
                    }
                    if (msg.includes('Invoice date')) {
                      msg = msg.replace('Invoice date', `${docLabel} date`);
                    }
                    errors[e.path] = msg;
                  });
                  setErrors(errors);
                  
                  if (errors.customer_name) {
                    const custEl = document.getElementById('customer_name');
                    if (custEl) custEl.focus();
                    toast.error(errors.customer_name, {
                      toastId: 'customer-validation-error',
                      autoClose: 3500
                    });
                  } else if (err.inner?.length > 0) {
                    const firstMsg = Object.values(errors)[0] || err.inner[0].message;
                    toast.error(firstMsg, { autoClose: 3500 });
                  }
                  
                  setSubmitting(false);
                  return;
                }
            }
            
            try {
              const itemsForSave = cleanedItems;

              // Bare product names (no UUID) require explicit catalog-create confirm
              const bareNameItems = itemsForSave.filter((item) => {
                if (item.row_type === 'note') return false;
                const pid = item.product_id;
                const pname = (typeof item.product === 'string' ? item.product : '').trim();
                if (!pname) return false;
                if (pid && isUUID(String(pid))) return false;
                if (pname && isUUID(pname)) return false;
                return true;
              });
              let allowCreateProducts = false;
              const bareHsn = new Map();
              if (bareNameItems.length > 0) {
                const names = bareNameItems.map((i) => (i.product || '').trim()).filter(Boolean).slice(0, 5).join(', ');
                // Ask for each new product's HSN/SAC in-app (catalog products require one).
                const hsnResult = await new Promise((resolve) => {
                  setMissingHsnModal({
                    rows: bareNameItems.map((it, i) => ({
                      key: i,
                      name: (it.product || '').trim(),
                      hsn: String(it.hsn_sac_code || '').trim(),
                    })),
                    resolve,
                  });
                });
                allowCreateProducts = Array.isArray(hsnResult);
                if (allowCreateProducts) {
                  bareNameItems.forEach((it, i) => {
                    const code = hsnResult[i];
                    bareHsn.set(it, code);
                    const idx = values.items.indexOf(it);
                    if (idx >= 0) formikRef.current?.setFieldValue(`items.${idx}.hsn_sac_code`, code);
                  });
                }
                if (!allowCreateProducts) {
                  toast.info(`Not saved: ${names} ${bareNameItems.length > 1 ? 'are' : 'is'} not in your catalog yet.`, { autoClose: false, toastId: 'bare-product-cancel' });
                  setSubmitting(false);
                  return;
                }
              }

              // Rudra CA (s.10/s.12 IGST Act): Bill-to-ship-to requires POS = customer state
              const defCode = stateToCode(values.default_pos);
              const posCode = stateToCode(values.place_of_supply);
              if (values.bill_to_ship_to && defCode && posCode && defCode !== posCode) {
                toast.error(
                  `Bill-to-ship-to supply: place of supply must be the bill-to customer's state (${values.default_pos}). Please align Place of Supply or uncheck Bill-to-ship-to.`,
                  { autoClose: 6000 }
                );
                setSubmitting(false);
                return;
              }

              const processedItems = itemsForSave.map((item, index) => {
                if (item.row_type === 'note') {
                  return {
                    row_type: 'note',
                    product: null,
                    product_name: 'Note',
                    quantity: 0,
                    free_quantity: 0,
                    price: 0,
                    amount: 0,
                    unit: null,
                    hsn_sac_code: null,
                    description: (item.description || item.product_description || "").trim(),
                    product_description: (item.description || item.product_description || "").trim(),
                    discount: 0,
                    tax: 0,
                    sort_order: index,
                    ...(item.id ? { id: item.id } : {}),
                    ...(item.source_item_id ? { source_item_id: item.source_item_id } : {}),
                  };
                }
                const quantity = Number(item.quantity) || 1;
                const price = Number(item.price) || 0;
                const discount = Number(item.discount) || 0;
                const tax = Number(item.tax) || 0;
                // Amount = (Unit Price × Qty) − Disc% (tax excluded from line amount)
                const amount = calculateLineAmount(quantity, price, discount);
                const productRef = item.product_id || item.product;
                const isBareName = !(item.product_id && isUUID(String(item.product_id)))
                  && !(typeof productRef === 'string' && isUUID(productRef));

                return {
                  row_type: 'item',
                  product: productRef, // Pass UUID if available, else name
                  product_name: (item.product || '').trim(),
                  ...(isBareName && allowCreateProducts ? { confirm_create_product: true } : {}),
                  quantity: quantity,
                  free_quantity: itemSettings.show_item_free_quantity ? (Number(item.free_quantity) || 0) : 0,
                  ...(itemSettings.show_item_batch && item.batch ? { batch: item.batch } : {}),
                  price: price,
                  amount: amount,
                  unit: item.unit || null,
                  hsn_sac_code: (isBareName && allowCreateProducts)
                    ? (bareHsn.get(item) || String(item.hsn_sac_code || '').trim() || null)
                    : (itemSettings.show_item_hsn ? (item.hsn_sac_code || null) : null),
                  description: (item.description || item.product_description || "").trim(),
                  product_description: (item.description || item.product_description || "").trim(),
                  manufacturer: item.manufacturer || "",
                  internal_reference: item.internal_reference || "",
                  storage_condition: item.storage_condition || "",
                  discount: itemSettings.show_item_discount ? discount : 0,
                  tax: itemSettings.show_item_tax ? tax : 0,
                  sort_order: index,
                  ...(item.id ? { id: item.id } : {}),
                  ...(item.source_item_id ? { source_item_id: item.source_item_id } : {}),
                };
              });

              const cleanedCharges = (values.additional_charges || [])
                .filter(c => Number(c?.amount) > 0)
                .map(c => {
                  const amt = Math.max(0, Number(c.amount) || 0);
                  const rate = gstTaxLocked ? 0 : Math.max(0, Number(c.tax_rate) || 0);
                  const taxAmt = Number(((amt * rate) / 100).toFixed(2));
                  return {
                    id: c.id || '',
                    name: String(c.name || '').trim() || 'Miscellaneous Expense',
                    amount: amt,
                    tax_rate: rate,
                    tax_amount: taxAmt,
                    total: Number((amt + taxAmt).toFixed(2)),
                  };
                });

              const chargesGross = cleanedCharges.reduce((sum, c) => sum + c.total, 0);

              const itemsGross = processedItems.reduce((sum, item) => {
                if (item.row_type === 'note') return sum;
                return sum + calculateLineGross(item.quantity, item.price, item.discount, item.tax);
              }, 0);
              const totalAmount = itemsGross + chargesGross;
              const finalTotal = roundOffApplied ? computeRoundedTotal(totalAmount) : totalAmount;
              const roundOffValue = roundOffApplied
                ? Number((finalTotal - totalAmount).toFixed(2))
                : 0;

              const isFormalAutoSeq = values.invoice_number?.startsWith(invoicePrefix) ||
                values.invoice_number?.startsWith('INV') ||
                values.invoice_number?.startsWith('QT') ||
                values.invoice_number?.startsWith('DC');

              const linkedChallans = Array.isArray(values.delivery_challans)
                ? values.delivery_challans
                    .filter((c) => c.challan_number?.trim())
                    .map((c) => ({
                      challan_number: c.challan_number.trim(),
                      challan_date: c.challan_date || null,
                    }))
                    .sort((a, b) => a.challan_number.localeCompare(b.challan_number, undefined, { numeric: true, sensitivity: 'base' }))
                : [];
              const serializedChallanNumber = linkedChallans.length
                ? linkedChallans.map((c) => c.challan_number).join(', ')
                : (values.challan_number || null);
              const serializedChallanDate = linkedChallans.length
                ? (linkedChallans.map((c) => c.challan_date).filter(Boolean).sort()[0] || values.challan_date || null)
                : (values.challan_date || null);

              const finalInvoiceNumber = (!values.invoice_number?.trim() && !isDraft)
                ? (previewNextNumber || "")
                : ((!isEdit && isDraft && isFormalAutoSeq) ? "" : values.invoice_number);

              const formData = {
                customer_name: values.customer_name,
                invoice_number: finalInvoiceNumber,
                invoice_date: values.invoice_date,
                ...(isQuotation ? {} : {
                  due_date: values.due_date || null,
                  po_number: values.po_number || null,
                  po_date: values.po_date || null,
                }),
                challan_number: serializedChallanNumber || null,
                challan_date: serializedChallanDate || null,
                delivery_address: values.delivery_address || null,
                gst_treatment: values.gst_treatment || null,
                place_of_supply: values.place_of_supply || (values.customer_gstin && values.customer_gstin.length >= 2 ? GST_STATE_CODE_MAP[values.customer_gstin.substring(0, 2)] : null) || null,
                bill_to_ship_to: values.bill_to_ship_to === true,
                journal: values.journal || "Sales",
                warehouse: values.warehouse || null,
                status: isDraft ? 'draft' : finalSubmitStatus,
                total_amount: Number(finalTotal).toFixed(2),
                round_off: Number(roundOffValue).toFixed(2),
                apply_round_off: roundOffApplied,
                additional_charges: cleanedCharges,
                notes: values.notes || "",
                items: processedItems,
                ...(!isDeliveryChallan && !isQuotation && !isSalesOrder && linkedChallans.length ? { meta: { linked_challans: linkedChallans } } : {}),
                ...(values.customer_address && { customer_address: values.customer_address }),
                ...(values.customer_gstin && { customer_gstin: values.customer_gstin }),
                ...(values.customer && { customer: values.customer }),
                ...(values.customer_email && { customer_email: values.customer_email }),
                ...(values.customer_phone && { customer_phone: values.customer_phone }),
                // Delivery Challan specific fields
                ...(isDeliveryChallan && {
                  challan_number: finalInvoiceNumber,
                  date: values.invoice_date,
                  vehicle_number: values.vehicle_number || null,
                  transport_mode: values.transport_mode || null,
                  eway_bill_number: values.eway_bill_number || null,
                }),
                // Quotation specific fields
                ...(isQuotation && {
                  quotation_number: finalInvoiceNumber,
                  quotation_date: values.invoice_date,
                }),
                // Sales Order specific fields
                ...(isSalesOrder && {
                  order_number: finalInvoiceNumber,
                  date: values.invoice_date,
                }),
              };

              console.log("DEBUG: Submitting Sales Invoice:", formData);

              if (!isDraft) {
                const cleanAddr = (values.delivery_address || "").trim();
                const billingAddr = (values.customer_address || "").trim();
                if (cleanAddr && normalizeAddressText(cleanAddr) !== normalizeAddressText(billingAddr)) {
                  const matchedCust = (customers || []).find(
                    (c) =>
                      (values.customer && String(c.id) === String(values.customer)) ||
                      (values.customer_name &&
                        c.name?.trim().toLowerCase() === values.customer_name?.trim().toLowerCase())
                  );
                  if (matchedCust?.id) {
                    const currentAddresses = getSavedShippingList(matchedCust);
                    const alreadySaved = currentAddresses.some(
                      (addr) => normalizeAddressText(addr) === normalizeAddressText(cleanAddr)
                    );
                    if (!alreadySaved) {
                      const shouldSave = window.confirm(
                        `Save this shipping address for ${values.customer_name || "this customer"}?`
                      );
                      if (shouldSave) {
                        currentAddresses.unshift(cleanAddr);
                        patchCustomer(matchedCust.id, {
                          meta: {
                            ...(matchedCust.meta || {}),
                            shipping_addresses: currentAddresses,
                          }
                        }).then(() => {
                          queryClient.invalidateQueries({ queryKey: ["customers"] });
                        }).catch(() => {});
                      }
                    }
                  }
                }
              }

              if (isEdit) {
                let payloadToSubmit = formData;
                if (!isDeliveryChallan && !isQuotation && !isSalesOrder && resolvedEditData?.has_linked_challans && resolvedEditData?.challan_item_totals) {
                  const newQtyByProd = {};
                  processedItems.forEach((it) => {
                    if (it.row_type === 'note' || !it.product) return;
                    const pid = String(it.product);
                    newQtyByProd[pid] = (newQtyByProd[pid] || 0) + (Number(it.quantity) || 0) + (Number(it.free_quantity) || 0);
                  });
                  const prevQtyByProd = {};
                  (resolvedEditData.items || []).forEach((it) => {
                    if (it.row_type === 'note') return;
                    const pid = String(it.product_id || it.product_detail?.id || (typeof it.product === 'object' ? it.product?.id : it.product) || '');
                    if (!pid) return;
                    prevQtyByProd[pid] = (prevQtyByProd[pid] || 0) + (Number(it.quantity) || 0) + (Number(it.free_quantity) || 0);
                  });
                  const localWarnings = [];
                  Object.entries(resolvedEditData.challan_item_totals).forEach(([pid, info]) => {
                    const challanQty = Number(info?.quantity || 0);
                    const invQty = Number(newQtyByProd[pid] || 0);
                    const prevQty = prevQtyByProd[pid];
                    if (invQty < challanQty && (prevQty === undefined || invQty < prevQty)) {
                      localWarnings.push({
                        product_id: pid,
                        product_name: info?.product_name || pid,
                        challan_qty: challanQty,
                        invoice_qty: invQty,
                        difference: Number((challanQty - invQty).toFixed(3)),
                      });
                    }
                  });
                  if (localWarnings.length > 0) {
                    const confirmed = await new Promise((resolve) => {
                      setChallanStockModal({ warnings: localWarnings, resolve });
                    });
                    if (!confirmed) {
                      setSubmitting(false);
                      return;
                    }
                    payloadToSubmit = { ...formData, confirm_challan_stock_adjustment: true };
                  }
                }
                try {
                  await updateMutation.mutateAsync({ id: editData.id, data: payloadToSubmit });
                } catch (err) {
                  if (err?.response?.status === 409 && err?.response?.data?.requires_stock_confirmation) {
                    const serverWarnings = err.response.data.stock_warnings || [];
                    const confirmed = await new Promise((resolve) => {
                      setChallanStockModal({ warnings: serverWarnings, resolve });
                    });
                    if (!confirmed) {
                      setSubmitting(false);
                      return;
                    }
                    await updateMutation.mutateAsync({
                      id: editData.id,
                      data: { ...formData, confirm_challan_stock_adjustment: true },
                    });
                  } else {
                    throw err;
                  }
                }
              } else {
                await createMutation.mutateAsync(formData);
              }
            } catch (error) {
              // mutateAsync errors are already toasted in onError; avoid double toast for those
              if (!error?.response) {
                toast.error("Error processing form data");
              }
              console.error(error);
            }
            setSubmitting(false);
          }}
        >
          {({ values, setFieldValue, isSubmitting, handleSubmit }) => {
            // Calculate totals (line-rounded to match submit payload, backend, and print templates)
            const activeItems = values.items.filter((item) => item.row_type !== 'note');
            const subtotal = activeItems.reduce((sum, item) => {
              const quantity = Number(item.quantity) || 0;
              const price = Number(item.price) || 0;
              return sum + Number((quantity * price).toFixed(2));
            }, 0);

            const taxableTotal = activeItems.reduce((sum, item) => {
              const disc = itemSettings.show_item_discount ? item.discount : 0;
              return sum + calculateLineAmount(item.quantity, item.price, disc);
            }, 0);

            const totalDiscount = Number((subtotal - taxableTotal).toFixed(2));

            const totalTax = activeItems.reduce((sum, item) => {
              const disc = itemSettings.show_item_discount ? item.discount : 0;
              const tax = itemSettings.show_item_tax ? item.tax : 0;
              return sum + calculateLineTax(item.quantity, item.price, disc, tax);
            }, 0);

            const chargesBreakup = calculateChargesBreakup(values.additional_charges, gstTaxLocked);
            const chargesSubtotal = chargesBreakup.chargesTaxablePaise / 100;
            const chargesTax = chargesBreakup.chargesTaxPaise / 100;
            const combinedTax = Number((totalTax + chargesTax).toFixed(2));

            const grandTotal = Number((taxableTotal + chargesSubtotal + combinedTax).toFixed(2));
            const roundedGrandTotal = computeRoundedTotal(grandTotal);
            const roundOffDelta = Number((roundedGrandTotal - grandTotal).toFixed(2));

            // Determine IGST vs CGST/SGST
            const taxType = getTaxType(
              { place_of_supply: values.place_of_supply },
              { state: sellerState, gstin: sellerGstin }
            );
            const isIGST = taxType === 'igst';

            const persistCustomerShippingAddresses = async (matchedCust, nextAddresses, successMessage) => {
              if (!matchedCust?.id) return false;
              setIsSavingShippingAddr(true);
              try {
                await patchCustomer(matchedCust.id, {
                  meta: {
                    ...(matchedCust.meta || {}),
                    shipping_addresses: nextAddresses,
                  },
                });
                queryClient.setQueryData(["customers"], (old) => {
                  const updateCust = (c) =>
                    String(c.id) === String(matchedCust.id)
                      ? { ...c, shipping_addresses: nextAddresses, meta: { ...(c.meta || {}), shipping_addresses: nextAddresses } }
                      : c;
                  if (Array.isArray(old)) return old.map(updateCust);
                  if (old && Array.isArray(old.results)) return { ...old, results: old.results.map(updateCust) };
                  if (old && Array.isArray(old.data)) return { ...old, data: old.data.map(updateCust) };
                  return old;
                });
                queryClient.invalidateQueries({ queryKey: ["customers"] });
                toast.success(successMessage);
                return true;
              } catch (err) {
                toast.error(formatErrorMessage(err, "Failed to update shipping addresses"));
                return false;
              } finally {
                setIsSavingShippingAddr(false);
              }
            };

            return (
              <Form 
                className="flex flex-col flex-1 overflow-hidden"
                onKeyDown={(e) => {
                  // Handle global keyboard shortcuts
                  if (e.ctrlKey && e.key === 's') {
                    e.preventDefault();
                    e.stopPropagation();
                    // Submit the form instead of saving HTML
                    handleSubmit();
                    return false;
                  }
                  if (e.key === 'Escape') {
                    if (showColumnPicker) {
                      e.preventDefault();
                      setShowColumnPicker(false);
                      return;
                    }
                    if (catalogSyncModal) {
                      e.preventDefault();
                      setCatalogSyncModal(null);
                      return;
                    }
                    if (productCreationState) {
                      e.preventDefault();
                      setProductCreationState(null);
                      return;
                    }
                    e.preventDefault();
                    handleBeforeClose();
                  }
                }}
              >
                <BillToShipToSync
                  values={values}
                  setFieldValue={setFieldValue}
                  editId={editData?.id || "new"}
                  manualOverrideRef={billToShipToManualRef}
                />
                <div className="flex-1 overflow-y-auto p-0">
                  <div className="p-6 sm:p-8 space-y-8">
                  {/* Top Document Meta Row: Invoice #, Date, Due Date, PO #, PO Date */}
                  <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-5">
                    <div className="flex items-center gap-2 pb-3 mb-4 border-b border-[var(--border-subtle)]">
                      <div className="w-2 h-2 rounded-full bg-[var(--accent-primary)]"></div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                        {isSalesOrder ? 'Order Details' : isDeliveryChallan ? 'Challan Details' : isQuotation ? 'Quotation Details' : 'Invoice Details'}
                      </h3>
                    </div>
                    <div className={`grid grid-cols-1 sm:grid-cols-2 ${isQuotation ? 'md:grid-cols-2' : 'md:grid-cols-3 lg:grid-cols-5'} gap-4`}>
                      {/* Document / Invoice Number */}
                      <div className="form-field">
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 uppercase tracking-wide">
                          {isSalesOrder ? 'Order Number *' : isDeliveryChallan ? 'Challan Number *' : isQuotation ? 'Quotation Number *' : 'Invoice Number *'}
                        </label>
                        <Field name="invoice_number">
                          {({ field }) => {
                            const typed = field.value && !/^(DFT-|D-QT-|D-DC-|D-SO-|D-PO-|D-BILL-|D-CN-|D-DN-|PB-DRAFT-)/i.test(field.value)
                              ? field.value
                              : "";
                            return (
                            <input
                              {...field}
                              type="text"
                              autoComplete="off"
                              autoCorrect="off"
                              spellCheck="false"
                              data-1p-ignore="true"
                              value={typed || previewNextNumber}
                              className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all text-sm font-mono ${HEADER_FIELD_FOCUS}`}
                              placeholder={isSalesOrder ? "e.g. SO001" : isDeliveryChallan ? "e.g. DC001" : isQuotation ? "e.g. QT001" : "e.g. INV001"}
                            />
                            );
                          }}
                        </Field>
                        <ErrorMessage name="invoice_number" component="div" className="text-[var(--status-danger)] text-xs mt-1" />
                      </div>

                      {/* Document / Invoice Date */}
                      <div className="form-field">
                        <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 uppercase tracking-wide">
                          {isSalesOrder ? 'Order Date *' : isDeliveryChallan ? 'Challan Date *' : isQuotation ? 'Quotation Date *' : 'Invoice Date *'}
                        </label>
                        <DateInputField
                          name="invoice_date"
                          value={values.invoice_date}
                          onChange={(e) => setFieldValue('invoice_date', e.target.value)}
                          placeholder="DD/MM/YYYY"
                        />
                        <ErrorMessage name="invoice_date" component="div" className="text-[var(--status-danger)] text-xs mt-1" />
                      </div>

                      {!isQuotation && (
                        <>
                          {/* Due Date */}
                          <div className="form-field">
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 uppercase tracking-wide">
                              Due Date
                            </label>
                            <DateInputField
                              name="due_date"
                              value={values.due_date}
                              onChange={(e) => setFieldValue('due_date', e.target.value)}
                              placeholder="Optional"
                            />
                          </div>

                          {/* PO Number */}
                          <div className="form-field">
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 uppercase tracking-wide">PO Number</label>
                            <Field
                              name="po_number"
                              type="text"
                              className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all text-sm font-mono ${HEADER_FIELD_FOCUS}`}
                              placeholder="e.g. PO-8921"
                            />
                          </div>

                          {/* PO Date */}
                          <div className="form-field">
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5 uppercase tracking-wide">PO Date</label>
                            <DateInputField
                              name="po_date"
                              value={values.po_date}
                              onChange={(e) => setFieldValue('po_date', e.target.value)}
                              placeholder="Optional"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Header Columns: Billing Details & Shipping Details */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Column 1: Billing Details */}
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-5 space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-[var(--accent-primary)]"></div>
                          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">Billing Details</h3>
                        </div>
                        <span className="text-xs text-[var(--text-muted)] font-mono">CUSTOMER</span>
                      </div>

                      {/* Customer Autocomplete */}
                      <div className="relative">
                        {(() => {
                          const matchedCustomer = (customers || []).find(
                            (c) =>
                              (values.customer && String(c.id) === String(values.customer)) ||
                              (values.customer_name &&
                                c.name?.trim().toLowerCase() === values.customer_name?.trim().toLowerCase())
                          );

                          return (
                            <>
                              <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wide">
                                  Customer *
                                </label>
                                {matchedCustomer && (
                                  <button
                                    type="button"
                                    onClick={() => setEditingCustomer(matchedCustomer)}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:opacity-80 transition-opacity"
                                  >
                                    <PencilSquareIcon className="w-3.5 h-3.5" />
                                    <span>Edit Customer</span>
                                  </button>
                                )}
                              </div>
                              <CustomerAutocomplete 
                                values={values} 
                                setFieldValue={setFieldValue} 
                                customers={customers} 
                              />
                            </>
                          );
                        })()}
                        <ErrorMessage name="customer_name" component="div" className="text-[var(--status-danger)] text-xs mt-1" />
                        {Boolean(values.customer_name?.trim()) && (values.customer_address || values.customer_email || values.customer_phone || values.customer_gstin) && (
                          <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs text-[var(--text-primary)] space-y-1.5">
                            {values.customer_gstin && (
                              <div className="flex items-center gap-2">
                                <span className="text-[var(--text-secondary)] font-medium">GSTIN:</span>
                                <span className="font-mono bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] border border-[var(--accent-primary)]/20 px-2 py-0.5 rounded text-xs font-semibold">{values.customer_gstin}</span>
                              </div>
                            )}
                            {values.customer_address && (
                              <div className="text-[var(--text-secondary)] flex items-start gap-1">
                                <span className="text-[var(--text-muted)] shrink-0">Address:</span>
                                <span className="text-[var(--text-primary)]">{values.customer_address}</span>
                              </div>
                            )}
                            <div className="flex flex-wrap gap-4 text-[var(--text-secondary)] pt-1 border-t border-[var(--border-subtle)]">
                              {values.customer_phone && <div><span className="text-[var(--text-muted)]">Phone:</span> {values.customer_phone}</div>}
                              {values.customer_email && <div><span className="text-[var(--text-muted)]">Email:</span> {values.customer_email}</div>}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Column 2: Shipping Details */}
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-5 space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-[var(--accent-primary)]"></div>
                          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">Shipping Details</h3>
                        </div>
                        {Boolean(values.customer_name?.trim()) && values.customer_address && (
                          <button
                            type="button"
                            onClick={() => setFieldValue('delivery_address', values.customer_address)}
                            className="text-xs text-[var(--accent-primary)] hover:opacity-80 font-medium transition-opacity flex items-center gap-1"
                          >
                            <span>Copy from Billing</span>
                          </button>
                        )}
                      </div>

                      <div>
                        {/* Saved shipping addresses selector + inline edit/save/delete */}
                        {(() => {
                          const matchedCust = (customers || []).find(
                            (c) =>
                              (values.customer && String(c.id) === String(values.customer)) ||
                              (values.customer_name &&
                                c.name?.trim().toLowerCase() === values.customer_name?.trim().toLowerCase())
                          );
                          const savedList = getSavedShippingList(matchedCust);
                          const normalizedCurrent = normalizeAddressText(values.delivery_address || "");
                          const activeSavedIdx = savedList.findIndex(
                            (addr) => normalizeAddressText(addr) === normalizedCurrent
                          );
                          const isCustomUnsaved =
                            Boolean(matchedCust?.id) &&
                            Boolean((values.delivery_address || "").trim()) &&
                            normalizedCurrent !== normalizeAddressText(values.customer_address || "") &&
                            activeSavedIdx === -1;

                          const handleSaveNewShipping = async () => {
                            const clean = (values.delivery_address || "").trim();
                            if (!clean || !matchedCust?.id) return;
                            const next = [
                              clean,
                              ...savedList.filter((a) => normalizeAddressText(a) !== normalizeAddressText(clean)),
                            ];
                            await persistCustomerShippingAddresses(matchedCust, next, "Saved shipping address to customer");
                          };

                          const handleCommitEditedSaved = async () => {
                            if (!shippingEditState || !matchedCust?.id) return;
                            const clean = shippingEditState.draft.trim();
                            if (!clean) {
                              toast.error("Shipping address cannot be empty");
                              return;
                            }
                            const next = savedList
                              .map((a, i) => (i === shippingEditState.index ? clean : a))
                              .filter((a, i, arr) => arr.findIndex((x) => normalizeAddressText(x) === normalizeAddressText(a)) === i);
                            const ok = await persistCustomerShippingAddresses(matchedCust, next, "Shipping address updated");
                            if (ok) {
                              setFieldValue('delivery_address', clean);
                              setShippingEditState(null);
                            }
                          };

                          const handleDeleteSaved = async (idx) => {
                            if (!matchedCust?.id || idx < 0) return;
                            const removed = savedList[idx];
                            if (!window.confirm("Remove this saved shipping address from the customer?")) return;
                            const next = savedList.filter((_, i) => i !== idx);
                            const ok = await persistCustomerShippingAddresses(matchedCust, next, "Saved shipping address removed");
                            if (ok) {
                              if (shippingEditState?.index === idx) setShippingEditState(null);
                              if (normalizeAddressText(values.delivery_address) === normalizeAddressText(removed)) {
                                setFieldValue('delivery_address', next[0] || values.customer_address || "");
                              }
                            }
                          };

                          return (
                            <>
                              {savedList.length > 0 && (
                                <div className="mb-3 form-field">
                                  <div className="flex items-center justify-between mb-1 gap-2">
                                    <label className="block text-xs font-medium text-[var(--text-secondary)]">
                                      Saved Shipping Addresses ({savedList.length})
                                    </label>
                                    {activeSavedIdx !== -1 && shippingEditState?.index !== activeSavedIdx && (
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={isSavingShippingAddr}
                                          onClick={() =>
                                            setShippingEditState({
                                              index: activeSavedIdx,
                                              draft: savedList[activeSavedIdx],
                                            })
                                          }
                                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:opacity-80 transition-opacity disabled:opacity-50"
                                          title="Edit selected saved shipping address"
                                        >
                                          <PencilSquareIcon className="w-3.5 h-3.5" />
                                          <span>Edit</span>
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isSavingShippingAddr}
                                          onClick={() => handleDeleteSaved(activeSavedIdx)}
                                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--status-danger)] hover:opacity-80 transition-opacity disabled:opacity-50"
                                          title="Delete selected saved shipping address"
                                        >
                                          <TrashIcon className="w-3.5 h-3.5" />
                                          <span>Delete</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>

                                  {shippingEditState !== null && shippingEditState.index < savedList.length ? (
                                    <div className="p-2.5 rounded-xl border border-[var(--border-focus)] bg-[var(--input-bg-focus)] space-y-2 mb-2">
                                      <textarea
                                        rows="2"
                                        autoFocus
                                        value={shippingEditState.draft}
                                        onChange={(e) =>
                                          setShippingEditState((prev) => (prev ? { ...prev, draft: e.target.value } : null))
                                        }
                                        placeholder="Update saved shipping address..."
                                        className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg px-3 py-2 text-xs text-[var(--text-primary)] ${HEADER_FIELD_FOCUS}`}
                                      />
                                      <div className="flex items-center justify-end gap-2">
                                        <button
                                          type="button"
                                          disabled={isSavingShippingAddr}
                                          onClick={() => setShippingEditState(null)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--input-border)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                        >
                                          <XMarkIcon className="w-3.5 h-3.5" />
                                          Cancel
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isSavingShippingAddr}
                                          onClick={handleCommitEditedSaved}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent-primary)] text-white text-xs font-medium hover:opacity-90 disabled:opacity-50"
                                        >
                                          <CheckIcon className="w-3.5 h-3.5" />
                                          {isSavingShippingAddr ? "Saving..." : "Save Address"}
                                        </button>
                                      </div>
                                    </div>
                                  ) : (
                                    <select
                                      value={activeSavedIdx !== -1 ? String(activeSavedIdx) : ""}
                                      onChange={(e) => {
                                        const idxVal = e.target.value;
                                        if (idxVal !== "" && savedList[Number(idxVal)]) {
                                          setFieldValue('delivery_address', savedList[Number(idxVal)]);
                                          setShippingEditState(null);
                                        }
                                      }}
                                      className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] mb-1 ${HEADER_FIELD_FOCUS}`}
                                    >
                                      <option value="">-- Select from saved shipping addresses --</option>
                                      {savedList.map((addr, idx) => (
                                        <option key={idx} value={String(idx)} className="bg-[var(--bg-surface)]">
                                          {addr.length > 60 ? `${addr.slice(0, 60)}...` : addr}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                </div>
                              )}

                              <div className="form-field">
                                <div className="flex items-center justify-between mb-1.5 gap-2">
                                  <label className="block text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wide">
                                    Shipping Address
                                  </label>
                                  {isCustomUnsaved && (
                                    <button
                                      type="button"
                                      disabled={isSavingShippingAddr}
                                      onClick={handleSaveNewShipping}
                                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:opacity-80 transition-opacity disabled:opacity-50"
                                      title="Save this address to customer's Saved Shipping Addresses"
                                    >
                                      <PlusIcon className="w-3.5 h-3.5" />
                                      <span>{isSavingShippingAddr ? "Saving..." : "Save to Customer"}</span>
                                    </button>
                                  )}
                                </div>
                                <Field
                                  name="delivery_address"
                                  as="textarea"
                                  rows="2"
                                  className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all text-sm ${HEADER_FIELD_FOCUS}`}
                                  placeholder="123 Shipping Address, City, State, PIN"
                                />
                              </div>
                            </>
                          );
                        })()}
                      </div>

                      <div className="form-field">
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-medium text-[var(--text-secondary)] uppercase tracking-wide">
                            Place of Supply
                          </label>
                          {isGstinStateMatch(values.place_of_supply, values.customer_gstin) && (
                            <span className="text-xs text-[var(--status-success)] font-mono">
                              Auto-detected from GSTIN
                            </span>
                          )}
                        </div>
                        <Field
                          name="place_of_supply"
                          as="select"
                          className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-all text-sm ${HEADER_FIELD_FOCUS}`}
                          onChange={(e) => {
                            const newPos = e.target.value;
                            setFieldValue('place_of_supply', newPos);
                            // Rudra CA (s.10 / s.12 IGST Act):
                            // If POS is changed to a state differing from bill-to customer's state,
                            // this represents direct goods delivery under s.10(1)(a).
                            // Automatically uncheck bill_to_ship_to because s.10(1)(b) prohibits POS != customer state.
                            const defCode = stateToCode(values.default_pos);
                            const newCode = stateToCode(newPos);
                            if (newCode && defCode && newCode !== defCode && values.bill_to_ship_to) {
                              billToShipToManualRef.current = true;
                              setFieldValue('bill_to_ship_to', false);
                            }
                          }}
                        >
                          <option value="">Select State</option>
                          {INDIAN_STATES.map(s => (
                            <option key={s.code} value={s.code}>{s.name} ({s.code})</option>
                          ))}
                        </Field>
                        <label className="mt-2 flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={values.bill_to_ship_to === true}
                            onChange={(e) => {
                              billToShipToManualRef.current = true;
                              const checked = e.target.checked;
                              setFieldValue('bill_to_ship_to', checked);
                              // Under IGST s.10(1)(b), checking Bill-to-ship-to legally requires Place of Supply
                              // to be the bill-to customer's state. Auto-align POS to customer's state.
                              if (checked && values.default_pos) {
                                const defCode = stateToCode(values.default_pos) || values.default_pos;
                                if (stateToCode(values.place_of_supply) !== defCode) {
                                  setFieldValue('place_of_supply', defCode);
                                }
                              }
                            }}
                          />
                          Bill-to-ship-to (goods delivered to a third party on the customer's order)
                        </label>
                        {(() => {
                          // Rudra CA: s.10 / s.12 IGST Act POS rules
                          const def = stateToCode(values.default_pos);
                          const pos = stateToCode(values.place_of_supply);
                          const defDisplay = values.default_pos;
                          const posDisplay = values.place_of_supply;
                          const lines = (values.items || []).filter((it) => it && it.row_type !== 'note' && String(it.hsn_sac_code || '').trim());
                          const services = lines.length > 0 && lines.every((it) => String(it.hsn_sac_code).trim().startsWith('99'));
                          const mixed = lines.some((it) => String(it.hsn_sac_code).trim().startsWith('99')) && !services;
                          const mixedNote = mixed ? (
                            <p className="mt-1.5 text-xs text-[var(--status-warning)]">Mixed goods and services: confirm POS.</p>
                          ) : null;
                          if (!def || !pos || def === pos) return mixedNote;
                          if (services || values.bill_to_ship_to === true) {
                            return (
                              <div className="mt-2 p-2.5 rounded-lg border border-[var(--status-error)]/30 bg-[var(--status-error)]/10 space-y-2">
                                <p className="text-xs text-[var(--status-error)] font-medium">
                                  {services
                                    ? `Place of supply for services must be the customer's state (${defDisplay}). Saving will be blocked.`
                                    : `Bill-to-ship-to: place of supply must be the bill-to customer's state (${defDisplay}). Saving will be blocked.`}
                                </p>
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => setFieldValue('place_of_supply', def)}
                                    className="text-[11px] px-2.5 py-1 rounded bg-[var(--status-error)] text-white hover:opacity-90 font-medium transition-opacity"
                                  >
                                    Align POS to {defDisplay}
                                  </button>
                                  {!services && values.bill_to_ship_to && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        billToShipToManualRef.current = true;
                                        setFieldValue('bill_to_ship_to', false);
                                      }}
                                      className="text-[11px] px-2.5 py-1 rounded border border-[var(--status-error)] text-[var(--status-error)] hover:bg-[var(--status-error)]/10 font-medium transition-colors"
                                    >
                                      Uncheck Bill-to-Ship-to (Direct delivery to {posDisplay})
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          }
                          return (
                            <>
                            {mixedNote}
                            <p className="mt-1.5 text-xs text-[var(--status-warning)]">
                              Place of supply ({posDisplay}) differs from the customer's state ({defDisplay}). Allowed for goods shipped to another state (s.10(1)(a) IGST Act); check the ship-to address.
                            </p>
                            </>
                          );
                        })()}
                      </div>

                      {/* Transport & Vehicle Details if Delivery Challan */}
                      {isDeliveryChallan && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-[var(--border-subtle)]">
                          <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1 uppercase tracking-wide">Vehicle #</label>
                            <Field
                              name="vehicle_number"
                              type="text"
                              className={`w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] text-xs placeholder-[var(--text-muted)] ${HEADER_FIELD_FOCUS}`}
                              placeholder="e.g. KA-01-1234"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1 uppercase tracking-wide">Transport</label>
                            <Field
                              name="transport_mode"
                              type="text"
                              className={`w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] text-xs placeholder-[var(--text-muted)] ${HEADER_FIELD_FOCUS}`}
                              placeholder="e.g. Road / Tempo"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1 uppercase tracking-wide">E-Way Bill #</label>
                            <Field
                              name="eway_bill_number"
                              type="text"
                              className={`w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] text-xs placeholder-[var(--text-muted)] ${HEADER_FIELD_FOCUS}`}
                              placeholder="E-Way Bill #"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Multiple Delivery Challans Section (For Invoices) */}
                  {!isDeliveryChallan && !isQuotation && !isSalesOrder && (
                    <FieldArray name="delivery_challans">
                      {({ push: pushChallan, remove: removeChallan }) => {
                        const attachedChallans = (values.delivery_challans || []).filter(
                          (c) => c.challan_number?.trim()
                        );
                        const confirmComposer = () => {
                          const num = (challanComposer.number || "").trim();
                          if (num) {
                            pushChallan({
                              challan_number: num,
                              challan_date: challanComposer.date || "",
                            });
                          }
                          setChallanComposer({ open: false, number: "", date: "" });
                        };
                        return (
                        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-5 space-y-3">
                          <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                            <div className="flex items-center gap-2">
                              <DocumentPlusIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                                Delivery Challans
                              </span>
                              <span className="text-xs text-[var(--text-muted)] font-mono">
                                ({attachedChallans.length} attached)
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (!challanComposer.open) {
                                  setChallanComposer({ open: true, number: "", date: "" });
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent-primary)]/10 hover:bg-[var(--accent-primary)]/20 text-[var(--accent-primary)] text-xs font-semibold border border-[var(--accent-primary)]/30 transition-colors"
                            >
                              <PlusIcon className="w-3.5 h-3.5" />
                              <span>Add Challan</span>
                            </button>
                          </div>

                          {attachedChallans.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {[...(values.delivery_challans || [])]
                                .map((ch, originalIdx) => ({ ...ch, originalIdx }))
                                .filter((ch) => ch.challan_number?.trim())
                                .sort((a, b) => (a.challan_number || '').localeCompare(b.challan_number || '', undefined, { numeric: true, sensitivity: 'base' }))
                                .map((ch) => {
                                  const number = ch.challan_number?.trim();
                                  const dateLabel = formatChipDate(ch.challan_date);
                                  return (
                                    <div
                                      key={`${number}-${ch.originalIdx}`}
                                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs text-[var(--text-primary)]"
                                    >
                                      <span className="font-mono font-semibold">{number}</span>
                                      {dateLabel ? (
                                        <span className="text-[var(--text-muted)]">· {dateLabel}</span>
                                      ) : null}
                                      <button
                                        type="button"
                                        onClick={() => removeChallan(ch.originalIdx)}
                                        className="ml-0.5 p-0.5 rounded-full text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-primary)] transition-colors"
                                        title="Remove Challan"
                                      >
                                        <XMarkIcon className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  );
                                })}
                            </div>
                          )}

                          {challanComposer.open && (
                            <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 items-end bg-[var(--bg-surface)] p-3 rounded-xl border border-[var(--border-subtle)]">
                              <div>
                                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1 uppercase tracking-wide">
                                  Challan Number
                                </label>
                                <input
                                  type="text"
                                  value={challanComposer.number}
                                  onChange={(e) => setChallanComposer((prev) => ({ ...prev, number: e.target.value }))}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      confirmComposer();
                                    } else if (e.key === "Escape") {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setChallanComposer({ open: false, number: "", date: "" });
                                    }
                                  }}
                                  placeholder="e.g. DC-2026-001"
                                  autoFocus
                                  data-no-enter="true"
                                  className={`w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-[var(--text-primary)] text-xs placeholder-[var(--text-muted)] font-mono ${HEADER_FIELD_FOCUS}`}
                                />
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1 uppercase tracking-wide">
                                  Challan Date
                                </label>
                                <DateInputField
                                  name="challan_composer_date"
                                  value={challanComposer.date}
                                  onChange={(e) => setChallanComposer((prev) => ({ ...prev, date: e.target.value }))}
                                  placeholder="Optional"
                                />
                              </div>
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={confirmComposer}
                                  className="p-2 text-[var(--status-success)] hover:bg-[var(--bg-primary)] rounded-lg transition-colors"
                                  title="Add challan"
                                >
                                  <CheckIcon className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setChallanComposer({ open: false, number: "", date: "" })}
                                  className="p-2 text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--bg-primary)] rounded-lg transition-colors"
                                  title="Cancel"
                                >
                                  <XMarkIcon className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                        );
                      }}
                    </FieldArray>
                  )}
                </div>

                {/* Items */}
                <div className="p-8 bg-[var(--bg-surface)] border-t border-b border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h3 className="text-lg font-bold text-[var(--text-primary)]">Items</h3>
                    <div className="relative" ref={columnPickerRef}>
                      <button
                        type="button"
                        onClick={() => setShowColumnPicker((prev) => !prev)}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] hover:bg-[var(--bg-primary)]/80 text-xs text-[var(--text-secondary)] transition-colors"
                      >
                        Columns
                      </button>

                      {showColumnPicker && (
                        <div className="absolute right-0 top-10 z-20 w-56 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 shadow-2xl">
                          <div className="mb-2 text-xs uppercase tracking-wide text-[var(--text-secondary)]">Show/Hide Columns</div>
                          {[
                            ["show_item_description", "Description"],
                            ["show_item_manufacturer", "Manufacturer"],
                            ["show_item_internal_reference", "Internal reference"],
                            ["show_item_hsn", "HSN/SAC Code"],
                            ["show_item_batch", "Batch"],
                            ["show_item_purchase_price", "Pur. Price (Internal)"],
                            ["show_item_free_quantity", "Free Qty"],
                            ["show_item_storage_condition", "Storage Details"],
                            ["show_item_discount", "Discount"],
                            ["show_item_tax", "Taxes"],
                            ["require_item_batch", "Require Batch"],
                          ].map(([key, label]) => {
                            if (key === "require_item_batch" && !itemSettings.show_item_batch) return null;
                            return (
                              <label key={key} className="flex items-center gap-2 py-1 text-sm text-[var(--text-primary)] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={!!itemSettings[key]}
                                  onChange={() => handleToggleItemSetting(key)}
                                  className="h-3.5 w-3.5 rounded border-[var(--border-subtle)] bg-transparent text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]"
                                />
                                <span>{label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                  {!canAccessInventory && isStarterPlan && (
                    <div className="mb-4 rounded-xl border border-[var(--status-info)]/20 bg-[var(--status-info)]/10 px-4 py-3 text-xs text-[var(--status-info)]">
                      Inventory browsing is locked on Starter. You can still create this sales bill by typing item name, quantity, and price manually.
                    </div>
                  )}
                  <FieldArray name="items">
                    {({ push, remove, insert, move }) => {

                      return (
                        <div
                          ref={itemsGridRef}
                          className="space-y-2"
                          onFocusCapture={(event) => {
                            const focused = event.target;
                            if (focused && typeof focused.scrollIntoView === 'function') {
                              focused.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                            }
                          }}
                        >
                          {(() => {
                            const desktopColumns = [
                              { key: "drag", label: "#", show: true, width: "52px", minWidth: 52 },
                              { key: "product", label: "Product", show: true, width: "minmax(300px, 1fr)", minWidth: 300 },
                              { key: "manufacturer", label: "Manufacturer", show: itemSettings.show_item_manufacturer, width: "130px", minWidth: 130 },
                              { key: "internal_reference", label: "Internal Ref", show: itemSettings.show_item_internal_reference, width: "120px", minWidth: 120 },
                              { key: "hsn", label: "HSN/SAC Code", show: itemSettings.show_item_hsn, width: "120px", minWidth: 120 },
                              { key: "batch", label: "Batch", show: itemSettings.show_item_batch, width: "140px", minWidth: 140 },
                              { key: "quantity", label: "Quantity", show: true, width: "80px", minWidth: 80 },
                              { key: "free", label: "Free", show: itemSettings.show_item_free_quantity, width: "70px", minWidth: 70 },
                              { key: "unit", label: "Unit", show: true, width: "minmax(84px, 9ch)", minWidth: 84 },
                              { key: "purchase_price", label: "Pur. Price", show: itemSettings.show_item_purchase_price, width: "100px", minWidth: 100 },
                              { key: "price", label: "Price", show: true, width: "110px", minWidth: 110 },
                              { key: "discount", label: "Disc.%", show: itemSettings.show_item_discount, width: "80px", minWidth: 80 },
                              { key: "tax", label: "Taxes", show: itemSettings.show_item_tax && !gstTaxLocked, width: "90px", minWidth: 90 },
                              { key: "amount", label: gstTaxLocked ? "Amount" : "Taxable", show: true, width: "130px", minWidth: 130 },
                              { key: "action", label: "", show: true, width: "70px", minWidth: 70 },
                            ].filter((col) => col.show);

                            const gridTemplateColumns = desktopColumns.map((col) => col.width).join(" ");
                            const totalMinWidth = desktopColumns.reduce((sum, col) => sum + (col.minWidth || 0), 0);

                            return (
                              <>
                                <div className="hidden md:block overflow-x-auto border-y border-[var(--border-subtle)] bg-[var(--bg-primary)]/50">
                                  <div className={`grid items-center py-1 text-[15px] font-semibold text-center text-[var(--text-secondary)] ${ITEM_GRID_RULES}`} style={{ gridTemplateColumns, minWidth: `${totalMinWidth}px`, width: '100%' }}>
                                    {desktopColumns.map((col) => (
                                      <div
                                        key={col.key}
                                        className="text-center"
                                      >
                                        {col.label}
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                <div className="hidden md:block overflow-x-auto">
                                  {values.items.map((item, index) => {
                                    if (item.row_type === 'note') {
                                      return (
                                        <div
                                          key={item._key || index}
                                          onDragOver={(e) => {
                                            e.preventDefault();
                                            e.dataTransfer.dropEffect = 'move';
                                            if (dragOverRowIndex !== index) {
                                              setDragOverRowIndex(index);
                                            }
                                          }}
                                          onDragLeave={() => {
                                            if (dragOverRowIndex === index) {
                                              setDragOverRowIndex(null);
                                            }
                                          }}
                                          onDrop={(e) => {
                                            e.preventDefault();
                                            const fromIdx = draggedRowIndex !== null ? draggedRowIndex : parseInt(e.dataTransfer.getData('text/plain'), 10);
                                            moveRowInsertBefore(move, fromIdx, index, values.items.length);
                                            setDraggedRowIndex(null);
                                            setDragOverRowIndex(null);
                                          }}
                                          className={[
                                            "border-b border-[var(--status-warning)]/20 bg-[var(--status-warning)]/5 px-3 py-2 flex items-center gap-2 transition-all duration-150",
                                            draggedRowIndex === index ? "opacity-40 ring-1 ring-[var(--status-warning)]/50" : "",
                                            dragOverRowIndex === index && draggedRowIndex !== index ? "border-t-2 border-t-[var(--status-warning)] bg-[var(--status-warning)]/10" : "",
                                          ].join(" ")}
                                          style={{ minWidth: `${totalMinWidth}px`, width: '100%' }}
                                        >
                                          <div
                                            draggable
                                            data-row-drag-handle
                                            onDragStart={(e) => {
                                              e.stopPropagation();
                                              e.dataTransfer.setData('text/plain', String(index));
                                              e.dataTransfer.effectAllowed = 'move';
                                              setDraggedRowIndex(index);
                                            }}
                                            onDragEnd={() => {
                                              setDraggedRowIndex(null);
                                              setDragOverRowIndex(null);
                                            }}
                                            className="flex flex-col items-center justify-center cursor-grab active:cursor-grabbing text-[var(--status-warning)]/70 hover:text-[var(--status-warning)] p-1 rounded hover:bg-[var(--bg-primary)] transition-colors select-none shrink-0"
                                            title="Hold and drag to reorder row"
                                          >
                                            <span className="text-xs font-mono tabular-nums leading-none mb-0.5">{index + 1}</span>
                                            <Bars3Icon className="w-4 h-4" />
                                          </div>
                                          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[var(--status-warning)]/20 border border-[var(--status-warning)]/30 text-[var(--status-warning)] text-xs font-black uppercase tracking-wider shrink-0">
                                            <DocumentTextIcon className="w-3.5 h-3.5" />
                                            <span>Note</span>
                                          </div>
                                          <div className="flex-1">
                                            <Field
                                              as="textarea"
                                              name={`items.${index}.description`}
                                              rows={1}
                                              placeholder="Enter note or section title (e.g. Terms for items above, scope of work, warranty details...)"
                                              className="w-full bg-[var(--bg-primary)] border border-[var(--status-warning)]/30 focus:border-[var(--status-warning)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:ring-1 focus:ring-[var(--status-warning)] outline-none resize-y"
                                            />
                                          </div>
                                          <div className="flex items-center gap-1 shrink-0">
                                            <button
                                              type="button"
                                              onClick={() => insert(index + 1, {
                                                _key: `note-${Math.random().toString(36).substring(2, 9)}`,
                                                row_type: 'note',
                                                product: null,
                                                product_name: 'Note',
                                                description: '',
                                                product_description: '',
                                                quantity: 0,
                                                free_quantity: 0,
                                                batch: '',
                                                unit: '',
                                                price: 0,
                                                discount: 0,
                                                tax: 0,
                                                amount: 0,
                                              })}
                                              className="p-1 text-[var(--text-muted)] hover:text-[var(--status-warning)] transition-colors"
                                              title="Add Note Below"
                                              tabIndex={-1}
                                            >
                                              <DocumentPlusIcon className="w-4 h-4" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => remove(index)}
                                              disabled={values.items.length === 1}
                                              className="text-[var(--text-muted)] hover:text-[var(--status-danger)] transition-colors p-1 disabled:opacity-30"
                                              title="Remove Note"
                                              tabIndex={-1}
                                            >
                                              <TrashIcon className="h-4 w-4" />
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    }

                                    const productBatches = getProductBatchesForItem(item);

                                    return (
                                      <div
                                        key={item._key || index}
                                        onDragOver={(e) => {
                                          e.preventDefault();
                                          e.dataTransfer.dropEffect = 'move';
                                          if (dragOverRowIndex !== index) {
                                            setDragOverRowIndex(index);
                                          }
                                        }}
                                        onDragLeave={() => {
                                          if (dragOverRowIndex === index) {
                                            setDragOverRowIndex(null);
                                          }
                                        }}
                                        onDrop={(e) => {
                                          e.preventDefault();
                                          const fromIdx = draggedRowIndex !== null ? draggedRowIndex : parseInt(e.dataTransfer.getData('text/plain'), 10);
                                          moveRowInsertBefore(move, fromIdx, index, values.items.length);
                                          setDraggedRowIndex(null);
                                          setDragOverRowIndex(null);
                                        }}
                                        className={[
                                          "border-b border-[var(--border-subtle)] transition-all duration-150",
                                          draggedRowIndex === index ? "opacity-40 ring-1 ring-[var(--accent-primary)]/50" : "hover:bg-[var(--bg-primary)]/40",
                                          dragOverRowIndex === index && draggedRowIndex !== index ? "border-t-2 border-t-[var(--accent-primary)] bg-[var(--accent-primary)]/10" : "",
                                        ].join(" ")}
                                      >
                                        <div className={`grid items-center py-1 scroll-mt-12 ${ITEM_GRID_RULES}`} style={{ gridTemplateColumns, minWidth: `${totalMinWidth}px`, width: '100%' }}>
                                          {desktopColumns.map((col) => {
                                           if (col.key === "drag") {
                                             return (
                                               <div
                                                 key={col.key}
                                                 draggable
                                                 data-row-drag-handle
                                                 onDragStart={(e) => {
                                                   e.stopPropagation();
                                                   e.dataTransfer.setData('text/plain', String(index));
                                                   e.dataTransfer.effectAllowed = 'move';
                                                   setDraggedRowIndex(index);
                                                 }}
                                                 onDragEnd={() => {
                                                   setDraggedRowIndex(null);
                                                   setDragOverRowIndex(null);
                                                 }}
                                                 className="flex flex-col items-center justify-center pt-1 gap-0.5 cursor-grab active:cursor-grabbing select-none"
                                                 title="Hold and drag to reorder row"
                                               >
                                                 <span className="text-xs font-mono tabular-nums leading-none text-[var(--text-muted)]">{index + 1}</span>
                                                 <div
                                                   className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] p-1 rounded hover:bg-[var(--bg-surface)] transition-colors"
                                                 >
                                                   <Bars3Icon className="w-4 h-4" />
                                                 </div>
                                               </div>
                                             );
                                           }
                                           if (col.key === "product") {
                                             const matchedScheme = findMatchingScheme(item.product_id, item.quantity);
                                             return (
                                               <div key={col.key}>
                                                 <ProductAutocomplete
                                                   idx={index}
                                                   values={values}
                                                   setFieldValue={setFieldValue}
                                                   products={products}
                                                   onInputChange={() => { /* R21: no auto blank row on typing/pick; use + Add item or Tab */ }}
                                                   showDescription={itemSettings.show_item_description}
                                                   showManufacturer={itemSettings.show_item_manufacturer}
                                                   onCreateNewProduct={canAccessInventory ? handleCreateInventoryProduct : undefined}
                                                   onSelectProduct={(prod) => handleProductSelected(index, prod, setFieldValue, values)}
                                                   activeDropdownIdx={activeProductIdx}
                                                   setActiveDropdownIdx={setActiveProductIdx}
                                                 />
                                                  {itemSettings.show_item_storage_condition && (
                                                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                                                      <span className="text-xs uppercase font-semibold text-[var(--text-muted)] select-none">Storage:</span>
                                                      <Field
                                                        name={`items.${index}.storage_condition`}
                                                        type="text"
                                                        placeholder="e.g. Store in cool, dry place"
                                                        className={`flex-1 bg-transparent border-0 border-b border-[var(--border-subtle)] px-1 py-0.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-colors ${ITEM_CELL_FOCUS}`}
                                                      />
                                                    </div>
                                                  )}
                                                 {matchedScheme && (
                                                   <div className="mt-1 flex items-center gap-1 text-xs text-[var(--status-success)] font-bold bg-[var(--status-success)]/10 border border-[var(--status-success)]/20 px-1.5 py-0.5 rounded w-fit">
                                                     <span>🎁</span>
                                                     <span>{matchedScheme.name}</span>
                                                     {matchedScheme.scheme_type === 'bogo' && (
                                                       <span className="opacity-90">(Buy {matchedScheme.min_qty} Get {matchedScheme.free_qty} Free)</span>
                                                     )}
                                                     {matchedScheme.scheme_type === 'percentage_discount' && (
                                                       <span className="opacity-90">({matchedScheme.discount_percent}% Off)</span>
                                                     )}
                                                   </div>
                                                 )}
                                               </div>
                                             );
                                           }

                                            if (col.key === "manufacturer") {
                                              return (
                                                <div key={col.key}>
                                                  <Field
                                                    name={`items.${index}.manufacturer`}
                                                    type="text"
                                                    placeholder="Manufacturer"
                                                    className={`w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-2 py-1.5 text-xs min-h-[32px] text-center text-[var(--text-primary)] placeholder-[var(--text-muted)] ${ITEM_CELL_FOCUS}`}
                                                  />
                                                </div>
                                              );
                                            }

                                            if (col.key === "internal_reference") {
                                              return (
                                                <div key={col.key}>
                                                  <Field
                                                    name={`items.${index}.internal_reference`}
                                                    type="text"
                                                    placeholder="Internal Ref"
                                                    className={`w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-2 py-1.5 text-xs min-h-[32px] text-center text-[var(--text-primary)] placeholder-[var(--text-muted)] ${ITEM_CELL_FOCUS}`}
                                                  />
                                                </div>
                                              );
                                            }

                                           if (col.key === "hsn") {
                                             return (
                                               <div key={col.key}>
                                                 <Field name={`items.${index}.hsn_sac_code`}>
                                                   {({ field }) => (
                                                     <input
                                                       {...field}
                                                       type="text"
                                                       className={`w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-2 py-1.5 text-xs min-h-[32px] text-center text-[var(--text-primary)] ${ITEM_CELL_FOCUS}`}
                                                       onBlur={async (e) => {
                                                         field.onBlur(e);
                                                         await autofillTaxFromLearnedHsn(
                                                           e.target.value,
                                                           values.items[index]?.tax,
                                                           (rate) => setFieldValue(`items.${index}.tax`, rate)
                                                         );
                                                       }}
                                                     />
                                                   )}
                                                 </Field>
                                               </div>
                                             );
                                           }

                                           if (col.key === "batch") {
                                             return (
                                               <div key={col.key}>
                                                 <Field name={`items.${index}.batch`}>
                                                   {({ field }) => (
                                                     <select {...field} className={`w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-2 py-1.5 text-xs min-h-[32px] text-center text-[var(--text-primary)] ${ITEM_CELL_FOCUS}`} disabled={!item.product_id}>
                                                       <option value="">Auto (FEFO)</option>
                                                       {productBatches.map((b) => (
                                                         <option key={b.id} value={b.id}>{b.name} ({b.qty})</option>
                                                       ))}
                                                     </select>
                                                   )}
                                                 </Field>
                                               </div>
                                             );
                                           }

                                           if (col.key === "quantity") {
                                             const minQty = isProtectedProductLine(item) ? getProtectedMinQty(item) : 0;
                                             return (
                                               <div key={col.key}>
                                                 <Field
                                                   name={`items.${index}.quantity`}
                                                   type="number" step="any"
                                                   min={minQty}
                                                   className={`w-full text-center bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-2 py-1.5 text-xs min-h-[32px] font-mono font-tabular text-[var(--text-primary)] ${ITEM_CELL_FOCUS}`}
                                                   onChange={(e) => handleItemQuantityChange(index, e.target.value, setFieldValue, values)}
                                                 />
                                               </div>
                                             );
                                           }

                                           if (col.key === "free") {
                                             const matchedScheme = findMatchingScheme(item.product_id, item.quantity);
                                             const freeQtyNum = Number(values.items[index]?.free_quantity) || 0;
                                             return (
                                               <div key={col.key} className="relative">
                                                 <Field
                                                   name={`items.${index}.free_quantity`}
                                                   type="number"
                                                   min="0"
                                                   className={`w-full text-center bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-2 py-1.5 text-xs min-h-[32px] text-[var(--status-success)] font-bold ${ITEM_CELL_FOCUS}`}
                                                 />
                                                 {matchedScheme && matchedScheme.scheme_type === 'bogo' && freeQtyNum > 0 && (
                                                   <span
                                                     className="absolute -top-1.5 -right-1 bg-[var(--status-success)]/30 text-[var(--status-success)] text-xs font-black px-1 rounded border border-[var(--status-success)]/40 pointer-events-none"
                                                     title={`${matchedScheme.name}: Buy ${matchedScheme.min_qty} Get ${matchedScheme.free_qty} Free`}
                                                   >
                                                     +{freeQtyNum}
                                                   </span>
                                                 )}
                                               </div>
                                             );
                                           }

                                          if (col.key === "unit") {
                                            return (
                                              <div key={col.key}>
                                                <select
                                                  value={item.unit || "pcs"}
                                                  onChange={(e) => {
                                                    const val = e.target.value;
                                                    if (val === "__custom__") {
                                                      const custom = window.prompt("Enter custom unit name (e.g. roll, pkt, bundle):");
                                                      if (custom && custom.trim()) {
                                                        const clean = custom.trim().toLowerCase();
                                                        handleAddCustomUnit(clean);
                                                        setFieldValue(`items.${index}.unit`, clean);
                                                      }
                                                    } else {
                                                      setFieldValue(`items.${index}.unit`, val);
                                                    }
                                                  }}
                                                  className={`w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] appearance-none rounded px-1 py-1.5 min-w-[7ch] cursor-pointer text-xs min-h-[32px] text-center text-[var(--text-primary)] ${ITEM_CELL_FOCUS}`}
                                                >
                                                  {unitOptionsWith(availableUnits, item.unit).map((u) => <option key={u} value={u} className="bg-[var(--bg-surface)]">{u}</option>)}
                                                  <option value="__custom__" className="bg-[var(--bg-surface)] text-[var(--accent-primary)] font-bold">+ Custom Unit...</option>
                                                </select>
                                              </div>
                                            );
                                          }

                                          if (col.key === "purchase_price") {
                                            return (
                                              <div key={col.key}>
                                                <input
                                                  type="number"
                                                  readOnly
                                                  value={item.purchase_price ?? item.cost_price ?? 0}
                                                  title="Purchase / Cost Price (Internal Drafting Reference Only - Never Printed)"
                                                  className="w-full text-center bg-[var(--bg-primary)]/50 border border-[var(--border-subtle)] rounded px-2 py-1.5 text-xs min-h-[32px] font-mono text-[var(--text-muted)] cursor-not-allowed select-all"
                                                />
                                              </div>
                                            );
                                          }

                                          if (col.key === "price") {
                                            return (
                                              <div key={col.key}>
                                                <Field
                                                   name={`items.${index}.price`}
                                                   type="number"
                                                   min="0"
                                                   step="0.0001"
                                                   className={`w-full text-center bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-2 py-1.5 text-xs min-h-[32px] font-mono font-tabular text-[var(--text-primary)] ${ITEM_CELL_FOCUS}`}
                                                   onChange={(e) => {
                                                     const price = e.target.value;
                                                     setFieldValue(`items.${index}.price`, price);
                                                     const qty = parseFloat(values.items[index]?.quantity) || 0;
                                                     const actualPrice = Number(price) || 0;
                                                     const discount = Number(values.items[index]?.discount) || 0;
                                                     setFieldValue(`items.${index}.amount`, calculateLineAmount(qty, actualPrice, discount));
                                                     /* R21: no auto blank row after a product pick */
                                                   }}
                                                 />
                                              </div>
                                            );
                                          }

                                          if (col.key === "discount") {
                                            return (
                                              <div key={col.key}>
                                                <Field
                                                  name={`items.${index}.discount`}
                                                  type="number"
                                                  className={`w-full text-center bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-2 py-1.5 text-xs min-h-[32px] font-mono font-tabular text-[var(--text-primary)] ${ITEM_CELL_FOCUS}`}
                                                  onChange={(e) => {
                                                    const discount = e.target.value;
                                                    setFieldValue(`items.${index}.discount`, discount);
                                                    const qty = parseFloat(values.items[index]?.quantity) || 0;
                                                    const price = Number(values.items[index]?.price) || 0;
                                                    setFieldValue(`items.${index}.amount`, calculateLineAmount(qty, price, discount));
                                                  }}
                                                />
                                              </div>
                                            );
                                          }

                                          if (col.key === "tax") {
                                            const currentTaxVal = values.items[index]?.tax !== undefined ? Number(values.items[index]?.tax) : 0;
                                            return (
                                              <div key={col.key}>
                                                <Field
                                                  as="select"
                                                  name={`items.${index}.tax`}
                                                  disabled={gstTaxLocked}
                                                  title={gstTaxLocked ? documentTitle('', companyProfile) === 'BILL OF SUPPLY' ? 'Composition: no GST can be charged' : 'Not registered: no GST can be charged (s.32)' : undefined}
                                                  value={currentTaxVal}
                                                  onChange={(e) => {
                                                    const val = Number(e.target.value) || 0;
                                                    setFieldValue(`items.${index}.tax`, val);
                                                    setFieldValue(`items.${index}.tax_rate`, val);
                                                  }}
                                                  className={`w-full text-center bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-1 py-1.5 text-xs min-h-[32px] font-mono font-tabular text-[var(--text-primary)] cursor-pointer ${ITEM_CELL_FOCUS}`}
                                                  onKeyDown={(e) => {
                                                    if (e.key === "Tab" && !e.shiftKey) {
                                                      const isLastRow = index === values.items.length - 1;
                                                      if (isLastRow) {
                                                        e.preventDefault();
                                                        push({
                                                          _key: `item-${Math.random().toString(36).substring(2, 9)}`,
                                                          row_type: "item",
                                                          product: "",
                                                          product_name: "",
                                                          product_id: null,
                                                          description: "",
                                                          product_description: "",
                                                          quantity: 1,
                                                          free_quantity: 0,
                                                          batch: "",
                                                          unit: "pcs",
                                                          price: 0,
                                                          discount: 0,
                                                          tax: 0,
                                                          hsn_sac_code: "",
                                                          tax_rate: 0,
                                                          amount: 0,
                                                        });
                                                        setTimeout(() => {
                                                          const nextInput = document.querySelector(`input[name="items.${index + 1}.product"]`);
                                                          if (nextInput) {
                                                            nextInput.focus();
                                                            nextInput.select?.();
                                                          }
                                                        }, 60);
                                                      }
                                                    }
                                                  }}
                                                >
                                                  {gstRatesWithLegacy(currentTaxVal).map((rate) => (
                                                    <option key={rate.value} value={rate.value} className="bg-[var(--bg-surface)] text-[var(--text-primary)]">
                                                      {rate.value}%
                                                    </option>
                                                  ))}
                                                </Field>
                                              </div>
                                            );
                                          }

                                          if (col.key === "amount") {
                                            return (
                                              <div key={col.key} className="text-right px-2 py-1.5 font-mono font-bold font-tabular text-[var(--text-primary)] text-base">
                                                {item.amount?.toFixed(2) || "0.00"}
                                              </div>
                                            );
                                          }

                                          if (col.key === "action") {
                                            return (
                                              <div key={col.key} className="flex items-center justify-center gap-0.5">
                                                <button
                                                  type="button"
                                                  onClick={() => insert(index + 1, {
                                                    _key: `note-${Math.random().toString(36).substring(2, 9)}`,
                                                    row_type: 'note',
                                                    product: null,
                                                    product_name: 'Note',
                                                    description: '',
                                                    product_description: '',
                                                    quantity: 0,
                                                    free_quantity: 0,
                                                    batch: '',
                                                    unit: '',
                                                    price: 0,
                                                    discount: 0,
                                                    tax: 0,
                                                    amount: 0,
                                                  })}
                                                  className="p-1 text-[var(--text-muted)] hover:text-[var(--status-warning)] transition-colors"
                                                  title="Add Note Below"
                                                  tabIndex={-1}
                                                >
                                                  <DocumentPlusIcon className="w-3.5 h-3.5" />
                                                </button>
                                                {shouldShowCatalogAction(item, products, canAccessInventory) && (
                                                  <button
                                                    type="button"
                                                    onClick={() => setCatalogSyncModal(catalogSyncPayload(item, index))}
                                                    className="text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition-colors p-1"
                                                    title={item.product_id ? "Update Catalog Item" : "Save as New Product in Catalog"}
                                                    tabIndex={-1}
                                                  >
                                                    {item.product_id ? (
                                                      <ArrowPathIcon className="h-3.5 w-3.5" />
                                                    ) : (
                                                      <PlusIcon className="h-3.5 w-3.5" />
                                                    )}
                                                  </button>
                                                )}
                                                <button
                                                  type="button"
                                                  onClick={() => remove(index)}
                                                  disabled={values.items.length === 1 || isProtectedProductLine(item)}
                                                  className="text-[var(--text-muted)] hover:text-[var(--status-danger)] transition-colors p-1 disabled:opacity-30"
                                                  title={isProtectedProductLine(item) ? "Cannot remove items after a sales order has been created." : "Remove Item"}
                                                  tabIndex={-1}
                                                >
                                                  <TrashIcon className="h-3.5 w-3.5" />
                                                </button>
                                              </div>
                                            );
                                          }

                                          return null;
                                          })}
                                        </div>

                                      </div>
                                    );
                                  })}
                                </div>

                                <div className="lg:hidden space-y-4">
                                  {values.items.map((item, index) => {
                                    if (item.row_type === 'note') {
                                      return (
                                        <div
                                          key={item._key ? `mobile-${item._key}` : `mobile-${index}`}
                                          className="bg-[var(--status-warning)]/5 border border-[var(--status-warning)]/20 rounded-xl p-4 flex flex-col gap-3"
                                        >
                                          <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-[var(--status-warning)] flex items-center gap-1.5">
                                              <DocumentTextIcon className="w-4 h-4 text-[var(--status-warning)]" />
                                              Note Row #{index + 1}
                                            </span>
                                            <div className="flex items-center gap-1">
                                              <button
                                                type="button"
                                                onClick={() => remove(index)}
                                                disabled={values.items.length === 1}
                                                className="p-1.5 text-[var(--status-danger)] hover:opacity-80 disabled:opacity-20 transition-opacity"
                                                title="Remove Note"
                                              >
                                                <TrashIcon className="w-4 h-4" />
                                              </button>
                                            </div>
                                          </div>
                                          <Field
                                            as="textarea"
                                            name={`items.${index}.description`}
                                            rows={2}
                                            placeholder="Enter section header, remarks, or notes..."
                                            className="w-full bg-[var(--bg-primary)] border border-[var(--status-warning)]/30 rounded-xl p-2.5 text-[var(--text-primary)] placeholder-[var(--text-muted)] text-xs focus:ring-1 focus:ring-[var(--status-warning)] outline-none"
                                          />
                                        </div>
                                      );
                                    }

                                    const productBatches = getProductBatchesForItem(item);
                                    return (
                                      <div key={item._key ? `mobile-${item._key}` : `mobile-${index}`} className="bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-xl p-4 flex flex-col gap-4">
                                      {/* Row 1: Product */}
                                      <div className="w-full">
                                          <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-2">Line {index + 1} · Product Name</label>
                                          <ProductAutocomplete
                                            idx={index}
                                            values={values}
                                            setFieldValue={setFieldValue}
                                            products={products}
                                            onInputChange={() => { /* R21: no auto blank row on typing/pick; use + Add item or Tab */ }}
                                            showDescription={itemSettings.show_item_description}
                                            showManufacturer={itemSettings.show_item_manufacturer}
                                            onCreateNewProduct={canAccessInventory ? handleCreateInventoryProduct : undefined}
                                            onSelectProduct={(prod) => handleProductSelected(index, prod, setFieldValue, values)}
                                            activeDropdownIdx={activeProductIdx}
                                            setActiveDropdownIdx={setActiveProductIdx}
                                          />
                                                  {itemSettings.show_item_storage_condition && (
                                                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                                                      <span className="text-xs uppercase font-semibold text-[var(--text-muted)] select-none">Storage:</span>
                                                      <Field
                                                        name={`items.${index}.storage_condition`}
                                                        type="text"
                                                        placeholder="e.g. Store in cool, dry place"
                                                        className={`flex-1 bg-transparent border-0 border-b border-[var(--border-subtle)] px-1 py-0.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] transition-colors ${ITEM_CELL_FOCUS}`}
                                                      />
                                                    </div>
                                                  )}
                                          {(() => {
                                            const matchedScheme = findMatchingScheme(item.product_id, item.quantity);
                                            if (!matchedScheme) return null;
                                            return (
                                              <div className="mt-1 flex items-center gap-1 text-xs text-[var(--status-success)] font-bold bg-[var(--status-success)]/10 border border-[var(--status-success)]/20 px-1.5 py-0.5 rounded w-fit">
                                                <span>🎁</span>
                                                <span>{matchedScheme.name}</span>
                                                {matchedScheme.scheme_type === 'bogo' && (
                                                  <span className="opacity-90">(Buy {matchedScheme.min_qty} Get {matchedScheme.free_qty} Free)</span>
                                                )}
                                                {matchedScheme.scheme_type === 'percentage_discount' && (
                                                  <span className="opacity-90">({matchedScheme.discount_percent}% Off)</span>
                                                )}
                                              </div>
                                            );
                                          })()}
                                      </div>
                                      
                                       {/* Settings Optional Fields: Manufacturer & Internal Reference */}
                                       {(itemSettings.show_item_manufacturer || itemSettings.show_item_internal_reference) && (
                                           <div className="grid grid-cols-2 gap-4">
                                               {itemSettings.show_item_manufacturer && (
                                                 <div className="form-field">
                                                     <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-2">Manufacturer</label>
                                                     <Field name={`items.${index}.manufacturer`} type="text" placeholder="Manufacturer" className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] text-sm ${ITEM_CELL_FOCUS}`} />
                                                 </div>
                                               )}
                                               {itemSettings.show_item_internal_reference && (
                                                 <div className="form-field">
                                                     <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-2">Internal Ref</label>
                                                     <Field name={`items.${index}.internal_reference`} type="text" placeholder="Internal Ref" className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] text-sm ${ITEM_CELL_FOCUS}`} />
                                                 </div>
                                               )}
                                           </div>
                                       )}

                                      {/* Settings Optional Fields: HSN & Batch */}
                                      {(itemSettings.show_item_hsn || itemSettings.show_item_batch) && (
                                          <div className="grid grid-cols-2 gap-4">
                                              {itemSettings.show_item_hsn && (
                                                <div className="form-field">
                                                    <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-2">HSN/SAC Code</label>
                                                    <Field name={`items.${index}.hsn_sac_code`}>
                                                      {({ field }) => (
                                                        <input
                                                          {...field}
                                                          type="text"
                                                          className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] text-sm ${ITEM_CELL_FOCUS}`}
                                                          onBlur={async (e) => {
                                                            field.onBlur(e);
                                                            await autofillTaxFromLearnedHsn(
                                                              e.target.value,
                                                              values.items[index]?.tax,
                                                              (rate) => setFieldValue(`items.${index}.tax`, rate)
                                                            );
                                                          }}
                                                        />
                                                      )}
                                                    </Field>
                                                </div>
                                              )}
                                              {itemSettings.show_item_batch && (
                                                <div className="form-field">
                                                    <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-2">Batch</label>
                                                    <Field name={`items.${index}.batch`}>
                                                      {({ field }) => (
                                                        <select {...field} className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] text-sm ${ITEM_CELL_FOCUS}`} disabled={!item.product_id}>
                                                          <option value="">Auto (FEFO)</option>
                                                          {productBatches.map((b) => (
                                                            <option key={b.id} value={b.id}>{b.name} ({b.qty})</option>
                                                          ))}
                                                        </select>
                                                      )}
                                                    </Field>
                                                </div>
                                              )}
                                          </div>
                                      )}

                                      {/* Row 2: Qty, Unit, Price */}
                                      <div className="grid grid-cols-3 gap-4">
                                          <div className="form-field">
                                              <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-2">Qty</label>
                                              <Field
                                                name={`items.${index}.quantity`}
                                                type="number" step="any"
                                                min={isProtectedProductLine(item) ? getProtectedMinQty(item) : 0}
                                                className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] text-sm text-center font-bold ${ITEM_CELL_FOCUS}`}
                                                onChange={(e) => handleItemQuantityChange(index, e.target.value, setFieldValue, values)}
                                              />
                                          </div>
                                          <div className="form-field">
                                              <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-2">Unit</label>
                                              <select
                                                value={item.unit || "pcs"}
                                                onChange={(e) => {
                                                  const val = e.target.value;
                                                  if (val === "__custom__") {
                                                    const custom = window.prompt("Enter custom unit name (e.g. roll, pkt, bundle):");
                                                    if (custom && custom.trim()) {
                                                      const clean = custom.trim().toLowerCase();
                                                      handleAddCustomUnit(clean);
                                                      setFieldValue(`items.${index}.unit`, clean);
                                                    }
                                                  } else {
                                                    setFieldValue(`items.${index}.unit`, val);
                                                  }
                                                }}
                                                className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-2 py-2.5 text-[var(--text-primary)] text-sm text-center ${ITEM_CELL_FOCUS}`}
                                              >
                                                {unitOptionsWith(availableUnits, item.unit).map((u) => <option key={u} value={u} className="bg-[var(--bg-surface)]">{u}</option>)}
                                                <option value="__custom__" className="bg-[var(--bg-surface)] text-[var(--accent-primary)] font-bold">+ Custom Unit...</option>
                                              </select>
                                          </div>
                                          <div className="form-field">
                                              <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-2">Price</label>
                                              <Field
                                                 name={`items.${index}.price`}
                                                 type="number"
                                                 min="0"
                                                 step="0.0001"
                                                 className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] text-sm text-right font-mono ${ITEM_CELL_FOCUS}`}
                                                 onChange={(e) => {
                                                   const price = e.target.value;
                                                   setFieldValue(`items.${index}.price`, price);
                                                   const qty = parseFloat(values.items[index]?.quantity) || 0;
                                                   const actualPrice = Number(price) || 0;
                                                   const discount = Number(values.items[index]?.discount) || 0;
                                                   setFieldValue(`items.${index}.amount`, calculateLineAmount(qty, actualPrice, discount));
                                                   /* R21: no auto blank row after a product pick */
                                                 }}
                                               />
                                          </div>
                                      </div>

                                      {/* Row 3: Discounts and Taxes */}
                                      {(itemSettings.show_item_discount || itemSettings.show_item_tax || itemSettings.show_item_free_quantity) && (
                                          <div className="grid grid-cols-3 gap-4">
                                            {itemSettings.show_item_free_quantity && (
                                                <div className="relative form-field">
                                                    <div className="flex items-center justify-between mb-2">
                                                      <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)]">Free</label>
                                                      {(() => {
                                                        const matchedScheme = findMatchingScheme(item.product_id, item.quantity);
                                                        const freeQtyNum = Number(values.items[index]?.free_quantity) || 0;
                                                        if (matchedScheme && matchedScheme.scheme_type === 'bogo' && freeQtyNum > 0) {
                                                          return (
                                                            <span className="bg-[var(--status-success)]/30 text-[var(--status-success)] text-xs font-black px-1.5 py-0.5 rounded border border-[var(--status-success)]/40">
                                                              +{freeQtyNum} Free
                                                            </span>
                                                          );
                                                        }
                                                        return null;
                                                      })()}
                                                    </div>
                                                    <Field name={`items.${index}.free_quantity`} type="number" min="0" className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--status-success)] font-bold text-sm text-center ${ITEM_CELL_FOCUS}`} />
                                                </div>
                                            )}
                                            {itemSettings.show_item_discount && (
                                                <div className="form-field">
                                                    <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-2">Disc %</label>
                                                    <Field
                                                      name={`items.${index}.discount`}
                                                      type="number"
                                                      className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] text-sm text-center ${ITEM_CELL_FOCUS}`}
                                                      onChange={(e) => {
                                                        const discount = e.target.value;
                                                        setFieldValue(`items.${index}.discount`, discount);
                                                        const qty = parseFloat(values.items[index]?.quantity) || 0;
                                                        const price = Number(values.items[index]?.price) || 0;
                                                        setFieldValue(`items.${index}.amount`, calculateLineAmount(qty, price, discount));
                                                      }}
                                                    />
                                                </div>
                                            )}
                                            {itemSettings.show_item_tax && !gstTaxLocked && (
                                                <div className="form-field">
                                                    <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-2">Tax %</label>
                                                    <Field name={`items.${index}.tax`} type="number" disabled={gstTaxLocked} className={`w-full bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl px-4 py-2.5 text-[var(--text-primary)] text-sm text-center ${ITEM_CELL_FOCUS}`} />
                                                </div>
                                            )}
                                          </div>
                                      )}

                                      {/* Row 4: Amount & Actions */}
                                      <div className="flex items-center justify-between pt-4 border-t border-[var(--border-subtle)]">
                                          <div>
                                              <label className="block text-xs font-black uppercase tracking-widest text-[var(--text-secondary)] mb-1">{gstTaxLocked ? 'Amount' : 'Taxable'}</label>
                                              <div className="text-xl font-mono font-black text-[var(--accent-primary)]">
                                                  {getCurrencySymbol()}{Number(item.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                              </div>
                                          </div>
                                          <div className="flex items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() => insert(index + 1, {
                                                _key: `note-${Math.random().toString(36).substring(2, 9)}`,
                                                row_type: 'note',
                                                product: null,
                                                product_name: 'Note',
                                                description: '',
                                                product_description: '',
                                                quantity: 0,
                                                free_quantity: 0,
                                                batch: '',
                                                unit: '',
                                                price: 0,
                                                discount: 0,
                                                tax: 0,
                                                amount: 0,
                                              })}
                                              className="p-1.5 text-[var(--text-muted)] hover:text-[var(--status-warning)] transition-colors"
                                              title="Add Note Below"
                                            >
                                              <DocumentPlusIcon className="w-4 h-4" />
                                            </button>
                                            {shouldShowCatalogAction(item, products, canAccessInventory) && (
                                              <button
                                                type="button"
                                                onClick={() => setCatalogSyncModal(catalogSyncPayload(item, index))}
                                                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition-colors"
                                                title={item.product_id ? "Update Catalog Item" : "Save as New Product in Catalog"}
                                                tabIndex={-1}
                                              >
                                                {item.product_id ? (
                                                  <ArrowPathIcon className="w-4 h-4" />
                                                ) : (
                                                  <PlusIcon className="w-4 h-4" />
                                                )}
                                              </button>
                                            )}
                                            <button
                                              type="button"
                                              onClick={() => remove(index)}
                                              disabled={values.items.length === 1 || isProtectedProductLine(item)}
                                              className="px-3 py-1.5 bg-[var(--status-danger)]/10 text-[var(--status-danger)] border border-[var(--status-danger)]/20 rounded-xl transition-all hover:bg-[var(--status-danger)]/20 disabled:opacity-30 text-xs font-black uppercase tracking-widest"
                                              title={isProtectedProductLine(item) ? "Cannot remove items after a sales order has been created." : "Remove Item"}
                                              tabIndex={-1}
                                            >
                                              Remove
                                            </button>
                                          </div>
                                      </div>
                                     </div>
                                    );
                                  })}
                                </div>
                              </>
                            );
                          })()}
                        
                        <div className="mt-4 flex justify-start">
                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={() => push({
                                product: "",
                                product_id: null,
                                description: "",
                                product_description: "",
                                quantity: 1,
                                free_quantity: 0,
                                batch: "",
                                unit: "pcs",
                                price: 0,
                                discount: 0,
                                tax: 0,
                                hsn_sac_code: "",
                                tax_rate: 0,
                                amount: 0,
                                manufacturer: "",
                                internal_reference: "",
                                storage_condition: "",
                                isExistingProduct: false,
                              })}
                              data-counter-add-item="true"
                              className="btn-secondary flex items-center gap-2 px-4 py-2 text-sm"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                              </svg>
                              Add Item
                            </button>
                            <button
                              type="button"
                              onClick={() => push({
                                _key: `note-${Math.random().toString(36).substring(2, 9)}`,
                                row_type: 'note',
                                product: null,
                                product_name: 'Note',
                                description: '',
                                product_description: '',
                                quantity: 0,
                                free_quantity: 0,
                                batch: '',
                                unit: '',
                                price: 0,
                                discount: 0,
                                tax: 0,
                                amount: 0,
                              })}
                              className="px-4 py-2 border border-[var(--status-warning)]/30 hover:border-[var(--status-warning)]/50 bg-[var(--status-warning)]/10 hover:bg-[var(--status-warning)]/20 rounded-xl text-sm text-[var(--status-warning)] transition-colors flex items-center gap-2 cursor-pointer font-medium"
                            >
                              <DocumentPlusIcon className="w-4 h-4 text-[var(--status-warning)]" />
                              <span>+ Add Note</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowDocNote(!showDocNote)}
                              className="px-3.5 py-2 border border-[var(--border-subtle)] hover:border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] hover:bg-[var(--bg-primary)] rounded-xl text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <DocumentTextIcon className="w-4 h-4 text-[var(--accent-primary)]" />
                              <span>{showDocNote ? "Hide Document Terms" : "+ Terms & Remarks"}</span>
                            </button>
                          </div>

                          {(showDocNote || values.notes) && (
                            <div className="mt-3 p-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl">
                              <div className="flex items-center justify-between mb-2">
                                <label className="text-xs font-semibold text-[var(--text-primary)]">Document Notes & Terms</label>
                                <span className="text-xs text-[var(--text-muted)]">Will appear in the printed bill footer</span>
                              </div>
                              <Field
                                as="textarea"
                                name="notes"
                                rows={2}
                                placeholder="Enter delivery instructions, terms & conditions, client reference, or remarks..."
                                className="w-full bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded-lg p-2.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent-primary)] outline-none"
                              />
                            </div>
                          )}
                        </div>
                        </div>
                      );
                    }}
                  </FieldArray>
                </div>

                {/* Miscellaneous Expenses & Additional Charges */}
                <AdditionalChargesSection
                  charges={values.additional_charges || []}
                  onChange={(newCharges) => setFieldValue("additional_charges", newCharges)}
                  isTaxLocked={gstTaxLocked}
                  isInterstate={isIGST}
                  readOnly={isLocked}
                />

                {/* Totals */}
                <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6 sm:p-8 rounded-2xl shadow-xl">
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <span>Subtotal (Items)</span>
                      <span className="text-[var(--text-primary)] font-medium font-mono font-tabular">{getCurrencySymbol()}{subtotal.toFixed(2)}</span>
                    </div>
                    {chargesSubtotal > 0 && (
                      <div className="flex justify-between text-[var(--text-secondary)]">
                        <span>Miscellaneous Expenses (ex-GST)</span>
                        <span className="text-[var(--text-primary)] font-medium font-mono font-tabular">+{getCurrencySymbol()}{chargesSubtotal.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[var(--status-success)]">
                      <span>Total Discount</span>
                      <span className="font-mono font-tabular">-{getCurrencySymbol()}{totalDiscount.toFixed(2)}</span>
                    </div>
                    {!gstTaxLocked && (<>
                    <div className="flex justify-between text-[var(--text-secondary)]">
                      <span>Total Tax (GST)</span>
                      <span className="text-[var(--text-primary)] font-medium font-mono font-tabular">{getCurrencySymbol()}{combinedTax.toFixed(2)}</span>
                    </div>
                    {isIGST ? (
                      <div className="flex justify-between text-[var(--status-info)] text-xs pl-2 font-mono font-tabular">
                        <span>↳ IGST (Inter-state)</span>
                        <span>{getCurrencySymbol()}{combinedTax.toFixed(2)}</span>
                      </div>
                    ) : (() => {
                      const cgstTax = Math.floor((combinedTax * 100) / 2) / 100;
                      const sgstTax = Number((combinedTax - cgstTax).toFixed(2));
                      return (
                        <>
                          <div className="flex justify-between text-[var(--status-info)] text-xs pl-2 font-mono font-tabular">
                            <span>↳ CGST (Intra-state)</span>
                            <span>{getCurrencySymbol()}{cgstTax.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-[var(--status-info)] text-xs pl-2 font-mono font-tabular">
                            <span>↳ SGST (Intra-state)</span>
                            <span>{getCurrencySymbol()}{sgstTax.toFixed(2)}</span>
                          </div>
                        </>
                      );
                    })()}
                    </>)}
                    <div className="h-px bg-[var(--border-subtle)] my-3"></div>
                    {roundOffApplied && (
                      <div className="flex justify-between text-[var(--status-warning)] font-mono font-tabular">
                        <span>Round Off</span>
                        <span>{roundOffDelta >= 0 ? '+' : '-'}{getCurrencySymbol()}{Math.abs(roundOffDelta).toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-2xl font-mono font-tabular pt-1">
                      <span className="text-[var(--text-primary)]">Grand Total</span>
                      <span className="text-[var(--text-primary)]">{getCurrencySymbol()}{(roundOffApplied ? roundedGrandTotal : grandTotal).toFixed(2)}</span>
                    </div>
                    <div className="text-right">
                      {!roundOffApplied ? (
                        <button
                          type="button"
                          onClick={() => setRoundOffApplied(true)}
                          className="text-xs text-[var(--accent-primary)] hover:opacity-80 underline font-medium cursor-pointer"
                        >
                          Apply round off
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setRoundOffApplied(false)}
                          className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline"
                        >
                          Revert round off
                        </button>
                      )}
                    </div>
                    <div className="text-right text-xs text-[var(--text-muted)] mt-1 uppercase tracking-wide">
                      {grandTotal > 0 ? "Amount Payable" : ""}
                    </div>
                  </div>
                </div>
                </div>{/* End flex-1 scrollable */}

                {/* Actions */}
                <div className="flex-none p-6 sm:p-8 bg-[var(--bg-surface)] backdrop-blur-xl border-t border-[var(--border-subtle)] flex justify-end space-x-3 rounded-b-[24px] items-center z-40 relative">
                  {isLocked ? (
                    <>
                      <div className="text-[var(--status-warning)] text-xs flex-1 mr-4">
                        This document is read-only.
                      </div>
                      <button
                        type="button"
                        onClick={onClose}
                        className="btn-secondary px-6 py-3 rounded-[14px]"
                      >
                        Close
                      </button>
                    </>
                  ) : (
                    <>
                  <div className="text-[var(--text-muted)] text-xs flex-1 mr-4 hidden sm:block">
                    Close without changes to leave this document as-is. Unsaved edits are saved as a draft.
                  </div>
                  {!forceDraft && (
                    <button
                      type="button"
                      onClick={() => {
                          submitActionRef.current = 'draft';
                          handleSubmit();
                      }}
                      className="btn-secondary px-6 py-3 rounded-[14px] border-dashed text-sm"
                    >
                      Save Draft
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-secondary px-6 py-3 rounded-[14px] text-sm hover:text-[var(--status-danger)] hover:border-[var(--status-danger)]/30"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    onClick={() => {
                      submitActionRef.current = forceDraft ? 'draft' : 'final';
                    }}
                    className="btn-primary min-w-[150px] rounded-[14px] px-6 py-3 text-sm font-semibold"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-2">
                         <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                         Saving...
                      </span>
                    ) : isDeliveryChallan
                      ? (isEdit ? "Update Challan" : "Create Delivery Challan")
                      : isQuotation
                      ? (isEdit ? "Update Quotation" : "Create Quotation")
                      : isSalesOrder
                      ? (isEdit ? "Update Sales Order" : "Create Sales Order")
                      : forceDraft
                        ? (isEdit ? "Update Draft" : "Save Draft")
                        : (isEdit ? "Update Invoice" : "Create Invoice")}
                  </button>
                    </>
                  )}
                </div>
              </Form>
            );
          }}
        </Formik>
        )}

        {/* Missing products: ask HSN/SAC for each before creating them in the catalog */}
        {missingHsnModal && (() => {
          const isValidHsn = (v) => /^(\d{4}|\d{6}|\d{8})$/.test(String(v || '').trim());
          const allValid = missingHsnModal.rows.every((r) => isValidHsn(r.hsn));
          const close = (result) => { const { resolve } = missingHsnModal; setMissingHsnModal(null); resolve(result); };
          return (
            <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
              <div
                role="dialog"
                aria-modal="true"
                className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4"
              >
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">Create missing products?</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-1">
                    {missingHsnModal.rows.length} line(s) use a product that isn't in your catalog yet. Enter an HSN/SAC code (4, 6 or 8 digits) for each to create it and save the invoice.
                  </p>
                </div>
                <div className="space-y-3 max-h-[50vh] overflow-y-auto">
                  {missingHsnModal.rows.map((r, i) => {
                    const bad = r.hsn !== '' && !isValidHsn(r.hsn);
                    return (
                      <div key={r.key} className="form-field">
                        <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1">{r.name}</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoFocus={i === 0}
                          maxLength={8}
                          value={r.hsn}
                          placeholder="HSN/SAC code"
                          onChange={(e) => {
                            const v = e.target.value.replace(/\D/g, '').slice(0, 8);
                            setMissingHsnModal((cur) => cur && ({ ...cur, rows: cur.rows.map((x, j) => (j === i ? { ...x, hsn: v } : x)) }));
                          }}
                          className={`w-full px-3 py-2 text-sm rounded-lg bg-[var(--input-bg)] border ${bad ? 'border-red-500' : 'border-[var(--input-border)]'} text-[var(--text-primary)] ${HEADER_FIELD_FOCUS}`}
                        />
                        {bad && <p className="text-xs text-red-500 mt-1">HSN/SAC must be 4, 6 or 8 digits.</p>}
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-2 justify-end pt-2">
                  <button type="button" onClick={() => close(null)} className="btn-secondary py-2 px-4 text-xs rounded-xl">
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!allValid}
                    onClick={() => close(missingHsnModal.rows.map((r) => r.hsn.trim()))}
                    className="btn-primary py-2 px-4 text-xs rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Create products and save
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Catalog Sync Prompt Modal */}
        {catalogSyncModal && (
          <div
            className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={() => setCatalogSyncModal(null)}
          >
            <div
              className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[var(--accent-primary)]/10 border border-[var(--accent-primary)]/20 rounded-xl text-[var(--accent-primary)]">
                  <ArrowPathIcon className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)]">Sync Catalog Product</h3>
                  <p className="text-xs text-[var(--text-secondary)]">"{catalogSyncModal.name || 'Custom Product'}"</p>
                </div>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {catalogSyncModal.product_id
                  ? "You modified item details for this catalog line. Would you like to update the existing catalog master record or save this configuration as a new product in your inventory?"
                  : "This custom item is not yet in your inventory catalog. Would you like to save it as a new product in your catalog so you can reuse it in future invoices?"}
              </p>
              <div className="space-y-2 pt-2">
                {catalogSyncModal.product_id && (
                  <button
                    type="button"
                    onClick={handleUpdateCatalogItem}
                    className="w-full py-2.5 px-4 bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/30 hover:bg-[var(--accent-primary)]/25 text-[var(--text-primary)] font-semibold text-xs rounded-xl transition-colors text-left flex items-center justify-between"
                  >
                    <span>Update Catalog Item</span>
                    <span className="text-xs text-[var(--accent-primary)]">Overwrites master name/price/HSN/tax</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveAsNewCatalogItem}
                  className="w-full py-2.5 px-4 btn-primary text-xs rounded-xl transition-colors text-left flex items-center justify-between"
                >
                  <span>Save as New Product</span>
                  <span className="text-xs opacity-80">Creates new catalog master product</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogSyncModal(null)}
                  className="btn-secondary w-full py-2 px-4 text-xs rounded-xl transition-colors text-center"
                >
                  Keep For This Document Only
                </button>
              </div>
            </div>
          </div>
        )}

        {productCreationState && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setProductCreationState(null)}></div>
            <div className="relative w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl animate-fade-up">
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">Add Inventory Item</h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">Create the product first, then it will be inserted into this quotation row.</p>
                </div>
                <button type="button" onClick={() => setProductCreationState(null)} className="btn-secondary px-3 py-1 text-xs">
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="md:col-span-2 form-field">
                  <label className="form-label">Product Name</label>
                  <input
                    value={productCreationState.name || ""}
                    onChange={(e) => setProductCreationState((current) => ({ ...current, name: e.target.value }))}
                    className="form-input"
                    placeholder="Product name"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Manufacturer</label>
                  <input
                    value={productCreationState.manufacturer || ""}
                    onChange={(e) => setProductCreationState((current) => ({ ...current, manufacturer: e.target.value }))}
                    className="form-input"
                    placeholder="e.g. Acme Corp"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Internal Reference</label>
                  <input
                    value={productCreationState.internal_reference || ""}
                    onChange={(e) => setProductCreationState((current) => ({ ...current, internal_reference: e.target.value }))}
                    className="form-input"
                    placeholder="e.g. SKU-1234"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Sale Price</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={productCreationState.sale_price}
                    onChange={(e) => setProductCreationState((current) => ({ ...current, sale_price: e.target.value }))}
                    className="form-input"
                    placeholder="0.00"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Cost Price (Internal)</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={productCreationState.cost_price || ""}
                    onChange={(e) => setProductCreationState((current) => ({ ...current, cost_price: e.target.value }))}
                    className="form-input"
                    placeholder="Purchase / Cost price"
                  />
                </div>
                <div className="form-field">
                  <label className="form-label">Unit</label>
                  <select
                    value={productCreationState.unit || "pcs"}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === "__custom__") {
                        const custom = window.prompt("Enter custom unit name (e.g. roll, pkt, bundle):");
                        if (custom && custom.trim()) {
                          const clean = custom.trim().toLowerCase();
                          handleAddCustomUnit(clean);
                          setProductCreationState((current) => ({ ...current, unit: clean }));
                        }
                      } else {
                        setProductCreationState((current) => ({ ...current, unit: val }));
                      }
                    }}
                    className="form-input"
                  >
                    {unitOptionsWith(availableUnits, productCreationState.unit).map((u) => <option key={u} value={u} className="bg-[var(--bg-surface)]">{u}</option>)}
                    <option value="__custom__" className="bg-[var(--bg-surface)] text-[var(--accent-primary)] font-bold">+ Custom Unit...</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label">GST %</label>
                  <select
                    value={productCreationState.tax !== undefined ? String(productCreationState.tax) : "0"}
                    onChange={(e) => setProductCreationState((current) => ({ ...current, tax: e.target.value }))}
                    className="form-input"
                  >
                    {GST_RATES.map((rate) => (
                      <option key={rate.value} value={String(rate.value)} className="bg-[var(--bg-surface)]">
                        {rate.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label className="form-label">HSN/SAC Code</label>
                  <input
                    value={productCreationState.hsn_sac_code}
                    onChange={(e) => setProductCreationState((current) => ({ ...current, hsn_sac_code: e.target.value }))}
                    className="form-input"
                    placeholder="Optional"
                  />
                </div>
                <div className="md:col-span-2 form-field">
                  <label className="form-label">Description</label>
                  <textarea
                    rows={3}
                    value={productCreationState.description}
                    onChange={(e) => setProductCreationState((current) => ({ ...current, description: e.target.value }))}
                    className="form-input resize-none"
                    placeholder="Optional product description"
                  />
                </div>
              </div>
              <div className="mt-6 flex justify-end gap-3">
                <button type="button" onClick={() => setProductCreationState(null)} className="btn-secondary px-4 py-2 text-sm">
                  Cancel
                </button>
                <button type="button" onClick={handleSaveInventoryProduct} className="btn-primary px-4 py-2 text-sm font-medium">
                  Create Product
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Customer Edit Modal */}
        {editingCustomer && (
          <CustomerForm
            isOpen={!!editingCustomer}
            onClose={() => setEditingCustomer(null)}
            editData={editingCustomer}
            onSaved={(updatedCustomer) => {
              if (updatedCustomer && formikRef.current) {
                const prevBilling = formikRef.current.values?.customer_address || "";
                const prevDelivery = formikRef.current.values?.delivery_address || "";
                if (updatedCustomer.name) formikRef.current.setFieldValue('customer_name', updatedCustomer.name);
                if (updatedCustomer.address !== undefined) {
                  formikRef.current.setFieldValue('customer_address', updatedCustomer.address || "");
                  if (!prevDelivery.trim() || normalizeAddressText(prevDelivery) === normalizeAddressText(prevBilling)) {
                    formikRef.current.setFieldValue('delivery_address', updatedCustomer.address || "");
                  }
                }
                if (updatedCustomer.gstin !== undefined) formikRef.current.setFieldValue('customer_gstin', updatedCustomer.gstin || "");
                if (updatedCustomer.phone !== undefined) formikRef.current.setFieldValue('customer_phone', updatedCustomer.phone || "");
                if (updatedCustomer.email !== undefined) formikRef.current.setFieldValue('customer_email', updatedCustomer.email || "");
                {
                  const posCode = customerPosCode(updatedCustomer);
                  if (posCode) formikRef.current.setFieldValue('place_of_supply', posCode);
                  formikRef.current.setFieldValue('default_pos', posCode || '');
                }
              }
              setEditingCustomer(null);
            }}
          />
        )}

        {/* Challan Stock Reduction Warning Modal */}
        {challanStockModal && (
          <div className="fixed inset-0 z-[10010] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="w-full max-w-lg rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-2xl p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  Invoice Quantity Less Than Delivery Challan
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  The following item(s) have less quantity in this invoice than the linked Delivery Challan(s).
                  Continuing will restore the reduced quantity difference back to inventory stock while keeping the Delivery Challan content unchanged.
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] divide-y divide-[var(--border-subtle)] max-h-52 overflow-y-auto">
                {(challanStockModal.warnings || []).map((w, idx) => (
                  <div key={w.product_id || idx} className="px-3.5 py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-[var(--text-primary)]">{w.product_name}</div>
                      <div className="text-[var(--text-muted)] font-mono mt-0.5">
                        Challan: {w.challan_qty} → Invoice: {w.invoice_qty}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-[var(--status-warning)]/15 text-[var(--status-warning)] font-mono font-semibold">
                      +{w.difference ?? w.stock_restore_qty} stock
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    challanStockModal.resolve(false);
                    setChallanStockModal(null);
                  }}
                  className="btn-secondary px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    challanStockModal.resolve(true);
                    setChallanStockModal(null);
                  }}
                  className="btn-primary px-4 py-2 text-sm font-semibold"
                >
                  Continue & Adjust Stock
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
