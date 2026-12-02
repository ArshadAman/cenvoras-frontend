import { documentTitle, documentDeclaration } from '../../../utils/gstStatus';
import React, { forwardRef } from 'react';
import PlaceOfSupplyLine from './PlaceOfSupplyLine';
import { amountInWords, formatLinkedChallanList, resolveTypography, resolveItemProductAndDesc, resolvePoAndOrderRefs } from '../../../utils/invoiceSettings';
import { getTaxType, splitTax } from '../../../utils/taxUtils';
import { getCurrencySymbol, getCountryCode, formatCurrency } from '../../../utils/currency';
import { calculateInvoiceTotals } from '../../../utils/lineAmount';
import InvoicePrintShell from '../InvoicePrintShell';

// Beautiful Invoice Preview Component
// Renders invoice based on template settings with dynamic styling

const InvoicePreview = forwardRef(({ 
  invoice = {}, 
  template = {}, 
  businessInfo = {},
  invoiceSettings = {},
  scale = 1,
  showWatermark = false,
}, ref) => {
  
  // Merge with defaults
  const colors = template.colors || {};
  const typography = template.typography || {};
  const sections = template.sections || {};
  const { showPONumber, challanPoNumber, challanSalesOrderNumber, invoicePoOrOrder } = resolvePoAndOrderRefs(invoice, sections);
  const content = template.content || {};
  const columns = template.columns || [];
  const styles = template.styles || {};
  const branding = template.branding || {};
  
  // Get business info
  const companyName = branding.useBusinessName !== false 
    ? (businessInfo.business_name || businessInfo.businessName || 'Your Business Name')
    : (branding.customName || 'Your Business Name');
  
  const companyAddress = businessInfo.business_address || businessInfo.address || '';
  const companyPhone = businessInfo.phone || '';
  const companyEmail = businessInfo.email || '';
  const companyGST = businessInfo.gstin || businessInfo.gst || '';
  const companyPAN = businessInfo.pan_number || businessInfo.pan || '';
  const companyGEM = businessInfo.gem_id || '';
  const companyDL = businessInfo.dl_number || '';

  const bankName = businessInfo.bank_name || content.bankDetails?.bankName || '';
  const bankAccount = businessInfo.bank_account_number || content.bankDetails?.accountNumber || '';
  const bankIfsc = businessInfo.bank_ifsc_code || content.bankDetails?.ifscCode || '';
  const bankBranch = businessInfo.bank_branch || content.bankDetails?.branch || '';
  const bankUpi = businessInfo.bank_upi_id || '';
  const bankQr = businessInfo.bank_qr_code || '';
  const hasBankDetails = Boolean(bankName || bankAccount || bankIfsc || bankUpi || bankQr);
  
  // Invoice data
  const items = invoice.items || [];
  const customerName = invoice.customer_name || 'Customer Name';
  const billingAddress = invoice.customer_address || invoice.customer?.address || invoice.customer_details?.address || '';
  const shippingAddress = invoice.delivery_address || invoice.shipping_address || invoice.customer?.delivery_address || invoice.customer_details?.delivery_address || '';
  const customerGST = invoice.customer_gstin || invoice.gstin || '';
  const invoiceNumber = invoice.invoice_number || 'INV-0001';
  const invoiceDate = invoice.invoice_date ? new Date(invoice.invoice_date).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');
  const dueDate = invoice.due_date ? new Date(invoice.due_date).toLocaleDateString('en-IN') : '';
  const poDate = invoice.po_date ? new Date(invoice.po_date).toLocaleDateString('en-IN') : '';
  const challanNumber = invoice.challan_number || invoice.delivery_challan_number || '';
  const challanDate = invoice.challan_date ? new Date(invoice.challan_date).toLocaleDateString('en-IN') : '';
  const challanListText = formatLinkedChallanList(invoice);
  const customerAddress = billingAddress;
  const hasSeparateShipping = Boolean(
    shippingAddress && shippingAddress.trim() !== billingAddress.trim()
  );
  const shippingLines = hasSeparateShipping
    ? shippingAddress.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    : [];
  const type = resolveTypography(typography);
  const sectionHeadingSize = type.sectionTitleSize;
  const addressBodySize = type.addressSize;
  const customerNameSize = type.customerNameSize;
  const docTitleSize = type.invoiceTitleSize;
  
  // Tax type determination
  const taxType = getTaxType(invoice, businessInfo);
  const isIGST = taxType === 'igst';
  
  // Calculate totals factoring in discounts
  const {
    itemsSubtotal,
    subtotal,
    taxTotal,
    cgst,
    sgst,
    roundOff,
    finalTotal,
    charges,
  } = calculateInvoiceTotals(items, invoice);
  
  // Forced footer chrome — always shown regardless of template/settings/plan
  const showWatermarkFooter = true;
  
  const isDeliveryChallan = 
    invoice.document_type === 'delivery_challan' || 
    invoice.is_delivery_challan || 
    content.invoiceTitle === 'DELIVERY CHALLAN' || 
    Boolean(invoice.challan_number && !invoice.invoice_number);

  const isProforma =
    invoice.document_type === 'sales_order' ||
    invoice.document_type === 'proforma' ||
    content.invoiceTitle === 'PROFORMA INVOICE';

  const isQuotation =
    invoice.document_type === 'quotation' ||
    content.invoiceTitle === 'QUOTATION';

  // Dynamic styles
  const paperStyle = {
    fontFamily: type.fontFamily,
    fontSize: `${type.bodySize}px`,
    lineHeight: type.lineHeight,
    backgroundColor: colors.background || '#ffffff',
    color: colors.text || '#333333',
    ...(scale && scale !== 1 ? { transform: `scale(${scale})`, transformOrigin: 'top left' } : {}),
    display: 'flex',
    flexDirection: 'column',
    width: '210mm',
    minHeight: '297mm',
    boxSizing: 'border-box',
    margin: '0 auto',
  };
  
  const headerStyle = {
    color: colors.primary || '#1a1a2e',
    fontSize: `${type.companyNameSize}px`,
    fontFamily: type.headerFont,
  };
  
  const tableHeaderStyle = {
    backgroundColor: colors.tableHeader || '#f8fafc',
    borderColor: colors.tableBorder || '#e5e7eb',
    fontSize: `${type.tableHeaderSize}px`,
  };
  
  const totalRowStyle = {
    backgroundColor: '#e5e7eb',
    color: '#111827',
  };
  
  const hasAnyDiscount = (items || []).some(item => Number(item?.discount || 0) > 0);

  // Get visible columns
  const visibleColumns = columns
    .filter(col => col.show !== false)
    .filter(col => invoiceSettings.show_item_batch !== false || col.id !== 'batch')
    .filter(col => invoiceSettings.show_item_hsn !== false || col.id !== 'hsn')
    .filter(col => invoiceSettings.show_item_free_quantity !== false || col.id !== 'free_qty')
    .filter(col => (invoiceSettings.show_item_discount !== false && hasAnyDiscount) || col.id !== 'discount')
    .filter(col => invoiceSettings.show_item_tax !== false || col.id !== 'tax');

  // Dynamic column width calculation for Price and Amount
  // Normal maintained widths (baseline): Price = 9%, Amount = 10%
  // Fits standard formatted numbers up to 8 chars (Price) and 9 chars (Amount).
  // If content exceeds standard length, extra width is allocated to prevent wrapping,
  // and the entire remaining width is dynamically assigned to Description.
  const BASE_PRICE_WIDTH = 9;
  const BASE_AMOUNT_WIDTH = 10;
  const BASE_PRICE_CHARS = 8;
  const BASE_AMOUNT_CHARS = 9;

  let maxPriceLen = 0;
  let maxAmountLen = 0;

  for (const item of items) {
    if (item.row_type === 'note') continue;
    const qty = parseFloat(item.quantity || 0);
    const price = parseFloat(item.price || 0);
    const discount = parseFloat(item.discount || 0);
    const lineBase = qty * price;
    const amount = lineBase - (lineBase * discount) / 100;

    const pStr = price.toString();
    const decCount = (pStr.split('.')[1] || '').length;
    const decimals = Math.min(Math.max(2, decCount), 4);
    const priceStr = `${getCurrencySymbol()}${price.toFixed(decimals)}`;
    const amountStr = `${getCurrencySymbol()}${amount.toFixed(2)}`;

    if (priceStr.length > maxPriceLen) maxPriceLen = priceStr.length;
    if (amountStr.length > maxAmountLen) maxAmountLen = amountStr.length;
  }

  const extraPriceWidth = maxPriceLen > BASE_PRICE_CHARS ? (maxPriceLen - BASE_PRICE_CHARS) * 0.9 : 0;
  const extraAmountWidth = maxAmountLen > BASE_AMOUNT_CHARS ? (maxAmountLen - BASE_AMOUNT_CHARS) * 0.9 : 0;

  const dynamicPriceWidth = BASE_PRICE_WIDTH + extraPriceWidth;
  const dynamicAmountWidth = BASE_AMOUNT_WIDTH + extraAmountWidth;

  const dynamicWidths = {
    serial: 4,
    description: 0,
    batch: 9,
    hsn: 11.5,
    quantity: 6,
    free_qty: 5,
    unit: 6,
    make: 10,
    pack_size: 10,
    price: dynamicPriceWidth,
    discount: 6,
    tax: 6,
    amount: dynamicAmountWidth,
  };

  const nonDescriptionWidth = visibleColumns
    .filter((col) => col.id !== 'description')
    .reduce((sum, col) => sum + (dynamicWidths[col.id] || 10), 0);
  const descriptionWidth = Math.max(100 - nonDescriptionWidth, 20);

  const getColumnWidth = (columnId) => {
    if (columnId === 'description') return `${descriptionWidth}%`;
    return `${dynamicWidths[columnId] || 10}%`;
  };

  const getColumnLabel = (col) => {
    if (col.id === 'serial') return 'Sl.';
    if (col.id === 'price') return 'Price';
    return col.label;
  };
  
  return (
    <div 
      ref={ref}
      data-bill-template="true"
      className="bg-white invoice-sheet"
      style={{
        ...paperStyle,
        width: '210mm',
        minHeight: '297mm',
        /* Full-bleed letterhead in thead; 7mm body inset is on the print-shell cell. */
        padding: '0 0 10mm 0',
        boxSizing: 'border-box',
        margin: '0 auto',
        position: 'relative',
        overflow: 'visible',
      }}
    >
      {/* Watermark */}
      {showWatermark && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-5">
          <span className="text-8xl font-bold text-gray-500 rotate-[-30deg]">PREVIEW</span>
        </div>
      )}

      <InvoicePrintShell
        theme="classic"
        headerProps={{
          companyName,
          companyAddress,
          companyPhone,
          companyEmail,
          companyGST,
          companyPAN,
          companyGEM,
          companyDL,
          companyNameColor: '#d11f1f',
          companyNameSize: type.companyNameSize,
          fontFamily: type.headerFont,
          companyAddressSize: type.companyAddressSize,
          smallSize: type.smallSize,
          showGST: sections.showGST !== false,
          showGEMID: Boolean(sections.showGEMID),
        }}
      >

      {/* Address Section */}
      <div className="flex justify-between items-start mb-1 gap-8">
        <div className="flex-1 rounded-lg border border-white/10 bg-white/60 px-2 pt-0.5 pb-1">
          <div className="font-bold mb-2 uppercase tracking-wide" style={{ color: colors.secondary, fontSize: `${sectionHeadingSize}px` }}>
            {isDeliveryChallan ? 'Customer Address' : 'Billing Address'}
          </div>
          <div className="space-y-0.5" style={{ color: colors.text }}>
            <div className="font-bold" style={{ fontSize: `${customerNameSize}px` }}>{customerName}</div>
            {billingAddress && (
              <p className="whitespace-pre-line font-normal" style={{ fontSize: `${addressBodySize}px` }}>{billingAddress}</p>
            )}
            {customerGST && (
              <p className="font-normal" style={{ fontSize: `${addressBodySize}px` }}>
                {getCountryCode() === 'IN' ? 'GSTIN:' : 'TRN:'} {customerGST}
              </p>
            )}
            <PlaceOfSupplyLine invoice={invoice} />
          </div>
        </div>

        {hasSeparateShipping ? (
          <div className="flex-1 rounded-lg border border-white/10 bg-white/60 px-2 pt-0.5 pb-1">
            <div className="font-bold mb-2 uppercase tracking-wide" style={{ color: colors.secondary, fontSize: `${sectionHeadingSize}px` }}>
              Shipping Address
            </div>
            <div className="space-y-0.5" style={{ color: colors.text }}>
              {shippingLines.length > 0 ? (
                <>
                  <div className="font-bold" style={{ fontSize: `${customerNameSize}px` }}>{shippingLines[0]}</div>
                  {shippingLines.slice(1).map((line, i) => (
                    <p key={i} className="font-normal" style={{ fontSize: `${addressBodySize}px` }}>{line}</p>
                  ))}
                </>
              ) : (
                <div className="whitespace-pre-line font-normal" style={{ fontSize: `${addressBodySize}px` }}>{shippingAddress}</div>
              )}
            </div>
          </div>
        ) : null}
      </div>

      {/* Legacy Header Hidden For New A4 Layout */}
      <div className="hidden">
        <div className="flex justify-between items-start mb-3 pb-2" style={{ borderBottom: `1px solid ${colors.accent || '#0f3460'}` }}>
          <div className="flex-1">
          {/* Logo */}
          {sections.showLogo && branding.logo && (
            <img 
              src={branding.logo} 
              alt="Logo" 
              className="mb-3"
              style={{ 
                maxWidth: branding.logoSize?.width || 120,
                maxHeight: branding.logoSize?.height || 60,
              }}
            />
          )}
          
          {/* Company Name */}
          <h1 className="font-bold mb-2" style={headerStyle}>
            {companyName}
          </h1>
          
          {/* Tagline */}
          {sections.showTagline && branding.tagline && (
            <p className="text-sm italic mb-2" style={{ color: colors.lightText }}>
              {branding.tagline}
            </p>
          )}
          
          {/* Company Details */}
          <div className="space-y-0.5" style={{ color: colors.lightText, fontSize: `${type.companyAddressSize}px` }}>
            {companyAddress && <p className="whitespace-pre-line">{companyAddress}</p>}
            {companyPhone && <p>Ph: {companyPhone}</p>}
            {companyEmail && <p>Email: {companyEmail}</p>}
            {sections.showGST && companyGST && <p className="font-medium">{getCountryCode() === 'IN' ? 'GSTIN:' : 'TRN:'} {companyGST}</p>}
            {sections.showGEMID && companyGEM && <p>GEM ID: {companyGEM}</p>}
            {companyDL && <p>DL No: {companyDL}</p>}
          </div>
          </div>
          <div className="text-right flex-1">
          <div className="mb-2" style={{ color: colors.secondary, fontSize: `${type.sectionTitleSize}px` }}>
            <span className="font-semibold">BILL TO</span>
          </div>
          <div className="font-bold text-base mb-1" style={{ color: colors.primary }}>
            {customerName}
          </div>
          <div className="space-y-0.5" style={{ color: colors.lightText, fontSize: `${type.addressSize}px` }}>
            {customerAddress && <p className="whitespace-pre-line">{customerAddress}</p>}
            {customerGST && <p className="font-medium">{getCountryCode() === 'IN' ? 'GSTIN:' : 'TRN:'} {customerGST}</p>}
            <PlaceOfSupplyLine invoice={invoice} showDelivery />
          </div>
          </div>
        </div>
      </div>
      
      {/* Invoice Title */}
      <div className="text-center mb-2">
        <h2 
          className="font-bold tracking-wide"
          style={{ 
            fontSize: `${docTitleSize}px`,
            color: '#111827',
            letterSpacing: '1px',
          }}
        >
          {isDeliveryChallan ? (content.challanTitle || 'DELIVERY CHALLAN') : documentTitle(content.invoiceTitle, businessInfo, invoice)}
        </h2>
{!isDeliveryChallan && documentTitle(content.invoiceTitle, businessInfo, invoice) === 'BILL OF SUPPLY' && (<p className="text-[10px] italic text-gray-600 mt-1">{documentDeclaration(businessInfo)}</p>)}
        {content.invoiceSubtitle && (
          <p className="mt-1" style={{ color: colors.lightText, fontSize: `${type.bodySize}px` }}>
            {content.invoiceSubtitle}
          </p>
        )}
      </div>
      
      {/* Invoice / Challan Details Row */}
      {isDeliveryChallan ? (
        <div className="flex justify-between mb-2" style={{ fontSize: `${type.bodySize}px` }}>
          <div className="space-y-1">
            <div>
              <span className="font-medium">Challan #:</span>{' '}
              <span className="font-bold" style={{ color: colors.primary }}>
                {challanNumber || invoiceNumber}
              </span>
            </div>
            <div>
              <span className="font-medium">Challan Date:</span>{' '}
              {challanDate || invoiceDate}
            </div>
            {challanPoNumber && (
              <div>
                <span className="font-medium">PO No. :</span>{' '}
                <span className="font-bold" style={{ color: colors.primary }}>{challanPoNumber}</span>
              </div>
            )}
            {showPONumber && poDate && (
              <div>
                <span className="font-medium">PO Date:</span> {poDate}
              </div>
            )}
            {challanSalesOrderNumber && (
              <div>
                <span className="font-medium">Ref Order:</span>{' '}
                {challanSalesOrderNumber}
              </div>
            )}
          </div>
          <div className="text-right space-y-1">
            {invoice.vehicle_number && (
              <div>
                <span className="font-medium">Vehicle No:</span>{' '}
                <span className="font-mono font-bold text-gray-800">{invoice.vehicle_number}</span>
              </div>
            )}
            {invoice.transport_mode && (
              <div>
                <span className="font-medium">Transport Mode:</span> {invoice.transport_mode}
              </div>
            )}
            {invoice.transporter_name && (
              <div>
                <span className="font-medium">Transporter:</span> {invoice.transporter_name}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="mb-2 space-y-1" style={{ fontSize: `${type.bodySize}px` }}>
          <div className="flex justify-between gap-4 items-baseline">
            <div>
              <span className="font-medium">{isProforma ? 'Proforma Invoice #:' : isQuotation ? 'Quotation #:' : 'Invoice No. :'}</span>{' '}
              <span className="font-bold" style={{ color: colors.primary }}>{invoiceNumber}</span>
            </div>
            <div className="text-right whitespace-nowrap">
              <span className="font-medium">{isProforma ? 'Proforma Invoice Date:' : isQuotation ? 'Quotation Date:' : 'Date:'}</span> {invoiceDate}
            </div>
          </div>
          {invoicePoOrOrder ? (
            <div className="flex justify-between gap-4 items-baseline">
              <div>
                <span className="font-medium">PO No. :</span>{' '}
                <span className="font-bold" style={{ color: colors.primary }}>{invoicePoOrOrder}</span>
              </div>
              <div className="text-right whitespace-nowrap">
                <span className="font-medium">Date:</span> {poDate || '—'}
              </div>
            </div>
          ) : null}
          {challanListText ? (
            <div className="flex justify-between gap-4 items-baseline">
              <div className="min-w-0 flex-1">
                <span className="font-medium">Challan No. :</span>{' '}
                <span>{challanListText}</span>
              </div>
            </div>
          ) : null}
          {sections.showDueDate && dueDate ? (
            <div className="flex justify-end">
              <div className="text-right whitespace-nowrap">
                <span className="font-medium">Due Date:</span> {dueDate}
              </div>
            </div>
          ) : null}
        </div>
      )}

      <div className="mb-4" style={{ height: '7px', backgroundColor: '#ece8e8', borderRadius: '999px' }} />
      
      {/* Items Table */}
      <div className="mb-5">
        <table 
            className="w-full border-collapse"
            style={{ 
              borderRadius: styles.borderRadius || 0,
              overflow: 'hidden',
              tableLayout: 'fixed',
            }}
          >
            <colgroup>
              {visibleColumns.map((col) => (
                <col key={col.id} data-col-id={col.id} style={{ width: getColumnWidth(col.id) }} />
              ))}
            </colgroup>
            <thead style={{ display: 'table-header-group' }}>
              <tr style={tableHeaderStyle}>
                {visibleColumns.map(col => {
                  const isDesc = col.id === 'description';
                  return (
                  <th 
                    key={col.id}
                    className="py-2 font-bold border"
                    style={{ 
                      width: getColumnWidth(col.id),
                      textAlign: 'center',
                      borderColor: colors.tableBorder,
                      fontSize: `${type.tableHeaderSize}px`,
                      paddingLeft: isDesc ? '8px' : '6px',
                      paddingRight: isDesc ? '8px' : '6px',
                      whiteSpace: isDesc ? 'normal' : 'nowrap',
                      overflow: 'hidden',
                    }}
                  >
                    {getColumnLabel(col)}
                  </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {items.length > 0 ? items.map((item, index) => {
                if (item.row_type === 'note') {
                  return (
                    <tr key={index} style={{ backgroundColor: '#fbfbfb' }}>
                      <td
                        colSpan={visibleColumns.length}
                        className="border px-2 py-1.5 text-slate-700 italic text-left font-medium"
                        style={{ borderColor: colors.tableBorder, fontSize: `${type.smallSize}px` }}
                      >
                        Note: {item.description || item.product_description || item.product || ''}
                      </td>
                    </tr>
                  );
                }
                const qty = parseFloat(item.quantity || 0);
                const price = parseFloat(item.price || 0);
                const tax = parseFloat(item.tax || 0);
                const discount = parseFloat(item.discount || 0);
                const lineBase = qty * price;
                const amount = lineBase - (lineBase * discount) / 100;
                const { productName, desc, hasVisibleDesc } = resolveItemProductAndDesc(item, invoiceSettings);
                
                return (
                  <tr 
                    key={index}
                    style={{
                      backgroundColor: styles.tableStyle === 'striped' && index % 2 === 1 
                        ? colors.tableStripe 
                        : 'transparent',
                      paddingTop: hasVisibleDesc ? '2px' : '0.6px',
                      paddingBottom: hasVisibleDesc ? '3px' : '0.6px',
                      margin: 0,
                      lineHeight: 1.2,
                      fontSize: `${type.tableBodySize}px`,
                    }}
                  >
                    {visibleColumns.map(col => {
                      let value = '';
                      switch(col.id) {
                        case 'serial': value = items.slice(0, index).filter((row) => row.row_type !== 'note').length + 1; break;
                        case 'description': value = productName; break;
                        case 'batch': value = item.batch_number || item.batch?.batch_number || item.batch || '-'; break;
                        case 'hsn': value = item.hsn_sac_code || item.hsn_code || ''; break;
                        case 'quantity': value = qty; break;
                        case 'free_qty': value = item.free_quantity || 0; break;
                        case 'unit': value = item.unit || 'pcs'; break;
                        case 'make': value = item.make || item.product_detail?.make || item.brand || item.product_detail?.brand || '-'; break;
                        case 'pack_size': value = item.pack_size || item.product_detail?.pack_size || item.packing || item.product_detail?.packing || item.unit || '-'; break;
                        case 'price': {
                          const pStr = price.toString();
                          const decCount = (pStr.split('.')[1] || '').length;
                          const decimals = Math.min(Math.max(2, decCount), 4);
                          value = `${getCurrencySymbol()}${price.toFixed(decimals)}`;
                          break;
                        }
                        case 'discount': value = discount > 0 ? `${discount}%` : '-'; break;
                        case 'tax': value = `${Math.round(tax)}%`; break;
                        case 'amount': value = `${getCurrencySymbol()}${amount.toFixed(2)}`; break;
                        default: value = '';
                      }
                      
                      const isDesc = col.id === 'description';
                      const isNum = col.id === 'price' || col.id === 'amount';
                      const isHsn = col.id === 'hsn';
                      return (
                        <td 
                          key={col.id}
                          className="border align-middle"
                          style={{ 
                            paddingTop: '0.6px',
                            paddingBottom: '0.6px',
                            paddingLeft: isDesc ? '8px' : isHsn ? '4px' : '6px',
                            paddingRight: isDesc ? '8px' : isHsn ? '4px' : '6px',
                            margin: 0,
                            lineHeight: 1.2,
                            fontSize: `${type.tableBodySize}px`,
                            textAlign: isDesc ? 'left' : isNum ? 'right' : 'center',
                            fontVariantNumeric: !isDesc ? 'tabular-nums' : 'normal',
                            borderColor: colors.tableBorder,
                            wordBreak: isDesc ? 'break-word' : 'normal',
                            whiteSpace: isDesc ? 'normal' : 'nowrap',
                            overflow: 'hidden',
                            verticalAlign: 'middle',
                          }}
                        >
                          {col.id === 'description' ? (
                            <div>
                              <div className="font-normal text-gray-900" style={{ fontSize: `${type.tableBodySize}px` }}>{productName}</div>
                              {invoiceSettings.show_item_manufacturer !== false && (item.manufacturer || item.product_detail?.manufacturer) && (
                                <div 
                                  className="text-gray-500 font-medium italic mt-0.5"
                                  style={{ fontSize: `${type.manufacturerSize}px` }}
                                >
                                  Mfr: {item.manufacturer || item.product_detail?.manufacturer}
                                </div>
                              )}
                              {hasVisibleDesc && (
                                <div className="whitespace-pre-line" style={{ fontSize: `${type.itemDescriptionSize}px`, color: colors.lightText || '#666', marginTop: '1px', lineHeight: 1.15, wordBreak: 'break-word' }}>
                                  {desc}
                                </div>
                              )}
                              {invoiceSettings.show_item_storage_condition && (item.storage_condition || item.product_detail?.storage_condition || item.product_detail?.temperature) ? (
                                <div style={{ fontSize: `${type.smallSize}px`, color: colors.lightText || '#666', marginTop: '1px', lineHeight: 1.15, fontWeight: 500 }}>
                                  {(item.storage_condition || item.product_detail?.storage_condition) ? `Storage: ${item.storage_condition || item.product_detail.storage_condition}` : ''}
                                  {(item.storage_condition || item.product_detail?.storage_condition) && item.product_detail?.temperature ? ' | ' : ''}
                                  {item.product_detail?.temperature ? `Temp: ${item.product_detail.temperature}` : ''}
                                </div>
                              ) : null}
                            </div>
                          ) : value}
                        </td>
                      );
                    })}
                  </tr>
                );
              }) : (
                <tr>
                  <td 
                    colSpan={visibleColumns.length}
                    className="text-center py-8 text-gray-400"
                  >
                    No items added yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
      </div>
      
      {/* Bottom Section - Bank Details & Totals (Hidden for Delivery Challans). Keep-together: never split across pages. */}
      {!isDeliveryChallan && (
        <div className="invoice-totals-block flex justify-between gap-6 mb-2">
          {/* Bank Details - Left */}
          {sections.showBankDetails && hasBankDetails && (
            <div className="flex-1 mr-8">
              <h4 
                className="font-bold mb-1 pb-0.5"
                style={{ 
                  color: colors.secondary,
                  fontSize: `${type.sectionTitleSize}px`,
                  borderBottom: `1px solid ${colors.tableBorder}`,
                }}
              >
                Our Bank Details:
              </h4>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1" style={{ color: colors.lightText, fontSize: `${type.bankDetailsSize}px` }}>
                  {bankName && (
                    <p><span className="font-medium">Bank Name:</span> {bankName}</p>
                  )}
                  {bankAccount && (
                    <p><span className="font-medium">Account Number:</span> <span className="font-mono">{bankAccount}</span></p>
                  )}
                  {bankIfsc && (
                    <p><span className="font-medium">NEFT/IFSC Code:</span> <span className="font-mono">{bankIfsc}</span></p>
                  )}
                  {bankBranch && (
                    <p><span className="font-medium">Branch:</span> {bankBranch}</p>
                  )}
                  {bankUpi && (
                    <p><span className="font-medium">UPI / VPA:</span> <span className="font-mono">{bankUpi}</span></p>
                  )}
                </div>
                {sections.showQRCode !== false && bankQr && (
                  <div className="text-center flex-shrink-0">
                    <img 
                      src={bankQr} 
                      alt="Scan to Pay" 
                      className="w-16 h-16 object-contain rounded border border-gray-200 p-0.5 bg-white shadow-sm"
                    />
                    <span className="text-xs text-gray-500 block mt-0.5">Scan to Pay</span>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {/* Totals - Right */}
          <div className="w-80">
            <table className="w-full border-collapse" style={{ fontSize: `${type.totalsSize}px`, fontVariantNumeric: 'tabular-nums' }}>
              <tbody>
                <tr>
                  <td className="px-3 py-1 border font-medium" style={{ borderColor: colors.tableBorder }}>
                    {charges && charges.length > 0 ? "Items Subtotal" : "Untaxed Amount"}
                  </td>
                  <td className="px-3 py-1 border text-right" style={{ borderColor: colors.tableBorder }}>
                    {getCurrencySymbol()}{(itemsSubtotal !== undefined ? itemsSubtotal : subtotal).toFixed(2)}
                  </td>
                </tr>
                {charges?.map((c, i) => (
                  <tr key={i}>
                    <td className="px-3 py-1 border font-medium" style={{ borderColor: colors.tableBorder }}>
                      {c.name} {c.tax_rate > 0 ? `(${c.tax_rate}% GST)` : ''}
                    </td>
                    <td className="px-3 py-1 border text-right" style={{ borderColor: colors.tableBorder }}>
                      {getCurrencySymbol()}{Number(c.amount || 0).toFixed(2)}
                    </td>
                  </tr>
                ))}
                {isIGST ? (
                  <tr>
                    <td className="px-3 py-1 border font-medium" style={{ borderColor: colors.tableBorder }}>IGST</td>
                    <td className="px-3 py-1 border text-right" style={{ borderColor: colors.tableBorder }}>{getCurrencySymbol()}{taxTotal.toFixed(2)}</td>
                  </tr>
                ) : (
                  <>
                    <tr>
                      <td className="px-3 py-1 border font-medium" style={{ borderColor: colors.tableBorder }}>CGST</td>
                      <td className="px-3 py-1 border text-right" style={{ borderColor: colors.tableBorder }}>{getCurrencySymbol()}{cgst.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-1 border font-medium" style={{ borderColor: colors.tableBorder }}>SGST</td>
                      <td className="px-3 py-1 border text-right" style={{ borderColor: colors.tableBorder }}>{getCurrencySymbol()}{sgst.toFixed(2)}</td>
                    </tr>
                  </>
                )}
                {roundOff !== 0 && (
                  <tr>
                    <td className="px-3 py-1 border font-medium" style={{ borderColor: colors.tableBorder }}>
                      Round Off
                    </td>
                    <td className="px-3 py-1 border text-right" style={{ borderColor: colors.tableBorder }}>
                      {roundOff >= 0 ? '+' : '-'}{getCurrencySymbol()}{Math.abs(roundOff).toFixed(2)}
                    </td>
                  </tr>
                )}
                <tr style={totalRowStyle}>
                  <td className="px-3 py-1.5 border font-bold">
                    Grand Total
                  </td>
                  <td className="px-3 py-1.5 border text-right font-bold">
                    {getCurrencySymbol()}{finalTotal.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>
            
            {/* Amount in Words */}
            {sections.showAmountInWords && (
              <div className="mt-1 text-right" style={{ color: colors.lightText, fontSize: `${type.totalsSize}px` }}>
                <span className="font-medium">Total amount in words:</span>
                <br />
                <span className="font-medium italic" style={{ color: colors.text }}>
                  {amountInWords(finalTotal)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* Footer sits under totals (not pinned to page bottom) */}
      <div className="mt-2 invoice-page-footer">
        <div className="flex justify-between gap-4 pt-2" style={{ borderTop: `1px solid ${colors.tableBorder}` }}>
          {sections.showTerms && content.termsAndConditions?.length > 0 && (
            <div className="flex-1">
              <h4
                className="font-bold mb-1"
                style={{
                  color: colors.secondary,
                  fontSize: `${type.sectionTitleSize}px`,
                }}
              >
                Terms & Conditions
              </h4>
              <ul className="space-y-1" style={{ color: colors.lightText, fontSize: `${type.footerSize}px` }}>
                {content.termsAndConditions.map((term, i) => (
                  <li key={i}>• {term}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="w-48 text-center ml-auto">
            <div
              className="border-b-2 mb-1 h-10"
              style={{ borderColor: colors.text }}
            />
            <p className="font-medium" style={{ color: colors.secondary, fontSize: `${type.footerSize}px` }}>
              {content.signatureLabel || (isDeliveryChallan ? 'Received By / Signatory' : 'Authorized Signatory')}
            </p>
          </div>
        </div>

        {content.footerNote && (
          <div
            className="text-center mt-3 pt-2"
            style={{
              color: colors.lightText,
              borderTop: `1px dashed ${colors.tableBorder}`,
              fontSize: `${type.footerSize}px`,
            }}
          >
            {content.footerNote}
          </div>
        )}

        <div className="mt-3 pt-2 text-center text-gray-500 font-medium" style={{ fontSize: `${type.footerSize}px` }}>
          {isDeliveryChallan
            ? 'This is a computer generated delivery challan and does not require a signature.'
            : 'This is a computer generated digital invoice and does not require a signature.'}
        </div>

        {showWatermarkFooter && (
          <div className="mt-1 text-center text-xs text-gray-400 print-watermark">
            Made with Cenvora: Built for Modern Businesses<br />
            <a href="https://cenvora.co.in" className="text-blue-500 font-medium" target="_blank" rel="noreferrer">https://cenvora.co.in</a>
          </div>
        )}
      </div>
      </InvoicePrintShell>
    </div>
  );
});

InvoicePreview.displayName = 'InvoicePreview';

export default InvoicePreview;
