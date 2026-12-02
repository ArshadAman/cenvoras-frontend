import { documentTitle, documentDeclaration } from '../../../utils/gstStatus';
import React, { forwardRef } from 'react';
import PlaceOfSupplyLine from './PlaceOfSupplyLine';
import { amountInWords, formatLinkedChallanList, resolveTypography, resolveItemProductAndDesc, resolvePoAndOrderRefs } from '../../../utils/invoiceSettings';
import { getTaxType } from '../../../utils/taxUtils';
import { getCurrencySymbol, getCountryCode, formatCurrency } from '../../../utils/currency';
import { calculateInvoiceTotals } from '../../../utils/lineAmount';
import InvoicePrintShell from '../InvoicePrintShell';

// Bill To - Ship To Template (Flipkart Style)
const BillShipTemplate = forwardRef(({ 
  invoice = {}, template = {}, businessInfo = {}, invoiceSettings = {}, scale = 1, showWatermark = false,
}, ref) => {
  const colors = template.colors || {};
  const typography = template.typography || {};
  const type = resolveTypography(typography);
  const sections = template.sections || {};
  const content = template.content || {};
  const columns = template.columns || [];

  const companyName = template.branding?.useBusinessName !== false ? (businessInfo.business_name || 'Your Business Name') : (template.branding?.customName || 'Your Business Name');
  const companyAddress = businessInfo.business_address || businessInfo.address || '';
  const customerName = invoice.customer_name || 'Customer Name';
  const billingAddress = invoice.customer_address || '';
  const shippingAddress = invoice.delivery_address || invoice.shipping_address || invoice.customer_details?.delivery_address || billingAddress;
  const invoiceNumber = invoice.invoice_number || 'INV-001';
  const invoiceDate = invoice.invoice_date ? new Date(invoice.invoice_date).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');
  const poDate = invoice.po_date ? new Date(invoice.po_date).toLocaleDateString('en-IN') : '';
  const { showPONumber, challanPoNumber, challanSalesOrderNumber, invoicePoOrOrder } = resolvePoAndOrderRefs(invoice, sections);
  const showDueDate = sections.showDueDate !== false;
  const items = invoice.items || [];

  const bankName = businessInfo.bank_name || content.bankDetails?.bankName || '';
  const bankAccount = businessInfo.bank_account_number || content.bankDetails?.accountNumber || '';
  const bankIfsc = businessInfo.bank_ifsc_code || content.bankDetails?.ifscCode || '';
  const bankBranch = businessInfo.bank_branch || content.bankDetails?.branch || '';
  const bankUpi = businessInfo.bank_upi_id || '';
  const bankQr = businessInfo.bank_qr_code || '';
  const hasBankDetails = Boolean(bankName || bankAccount || bankIfsc || bankUpi || bankQr);
  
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

  const taxType = getTaxType(invoice, businessInfo);
  const isIGST = taxType === 'igst';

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

  const hasAnyDiscount = (items || []).some(item => Number(item?.discount || 0) > 0);
  const visibleColumns = columns
    .filter(col => col.show !== false)
    .filter(col => invoiceSettings.show_item_batch !== false || col.id !== 'batch')
    .filter(col => invoiceSettings.show_item_hsn !== false || col.id !== 'hsn')
    .filter(col => invoiceSettings.show_item_free_quantity !== false || col.id !== 'free_qty')
    .filter(col => (invoiceSettings.show_item_discount !== false && hasAnyDiscount) || col.id !== 'discount')
    .filter(col => invoiceSettings.show_item_tax !== false || col.id !== 'tax');

  return (
    <div 
      ref={ref}
      data-bill-template="true"
      className="bg-white invoice-sheet"
      style={{
        width: '210mm', minHeight: '297mm', margin: '0 auto', padding: '8mm', boxSizing: 'border-box',
        backgroundColor: colors.background || '#ffffff', color: colors.text || '#111827',
        fontFamily: type.fontFamily, fontSize: `${type.bodySize}px`, lineHeight: type.lineHeight,
        ...(scale && scale !== 1 ? { transform: `scale(${scale})`, transformOrigin: 'top left' } : {}),
        border: `4px solid ${colors.accent || '#3b82f6'}`, borderRadius: 0,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
      }}
    >
      <InvoicePrintShell
        theme="billship"
        headerProps={{
          companyName,
          companyAddress,
          companyPhone: businessInfo.phone || '',
          companyEmail: businessInfo.email || '',
          companyGST: businessInfo.gstin || '',
          companyPAN: businessInfo.pan_number || businessInfo.pan || '',
          companyGEM: businessInfo.gem_id || '',
          companyDL: businessInfo.dl_number || '',
          companyNameColor: colors.accent || colors.primary || '#d11f1f',
          primaryColor: colors.accent || colors.primary || '#d11f1f',
          companyNameSize: type.companyNameSize,
          companyAddressSize: type.companyAddressSize,
          fontFamily: type.headerFont,
          smallSize: type.smallSize,
          companyLogo: template.branding?.logo || '',
          showLogo: Boolean(sections.showLogo && template.branding?.logo),
        }}
      >
      {/* Header Strip */}
      <div className="flex justify-between items-start mb-6 border-b border-gray-300 pb-4">
        <div className="flex gap-4 items-center invoice-first-page-header">
           {sections.showLogo && template.branding?.logo && (
             <img src={template.branding.logo} alt="Logo" style={{ width: '80px', height: '80px', objectFit: 'contain' }} className="p-2 border border-gray-200 rounded-lg" />
           )}
           <div>
             <h1 className="font-extrabold mb-1" style={{ fontSize: `${type.companyNameSize}px` }}>{companyName}</h1>
             <div style={{ fontSize: `${type.companyAddressSize}px` }}>
             <p className="whitespace-pre-line text-gray-600 mb-1">{companyAddress}</p>
             {sections.showGST && businessInfo.gstin && <p className="font-bold uppercase text-gray-700">{getCountryCode() === 'IN' ? 'GSTIN:' : 'TRN:'} {businessInfo.gstin}</p>}
             {(businessInfo.pan_number || businessInfo.pan) && <p className="font-bold uppercase text-gray-700">PAN: {businessInfo.pan_number || businessInfo.pan}</p>}
             {sections.showGEMID && (businessInfo.gem_id || invoice.gem_id) && <p className="text-gray-700">GeM ID: {businessInfo.gem_id || invoice.gem_id}</p>}
             {(businessInfo.dl_number || invoice.dl_number) && <p className="text-gray-700">DL No: {businessInfo.dl_number || invoice.dl_number}</p>}
             </div>
             {invoice.customer_phone && <p className="font-bold text-xs text-gray-700 mt-1">Contact: {invoice.customer_phone}</p>}
           </div>
        </div>
        <div className="text-right">
           <h2 className="font-bold tracking-widest" style={{ fontSize: `${type.invoiceTitleSize}px` }}>{isDeliveryChallan ? (content.challanTitle || 'DELIVERY CHALLAN') : documentTitle(content.invoiceTitle, businessInfo, invoice)}</h2>
{!isDeliveryChallan && documentTitle(content.invoiceTitle, businessInfo, invoice) === 'BILL OF SUPPLY' && (<p className="text-[10px] italic text-gray-600 mt-1">{documentDeclaration(businessInfo)}</p>)}
           <p className="font-semibold text-gray-500 uppercase mt-1" style={{ fontSize: `${type.bodySize}px` }}>Original for Recipient</p>
           <p className="font-bold mt-3" style={{ fontSize: `${type.bodySize}px` }}>
             {isDeliveryChallan ? 'Challan #:' : isProforma ? 'Proforma Invoice #:' : isQuotation ? 'Quotation #:' : 'Invoice #:'} {isDeliveryChallan ? (invoice.challan_number || invoiceNumber) : invoiceNumber}
           </p>
           <p style={{ fontSize: `${type.bodySize}px` }}>
             {isDeliveryChallan ? 'Challan Date:' : isProforma ? 'Proforma Invoice Date:' : isQuotation ? 'Quotation Date:' : 'Invoice Date:'} {isDeliveryChallan ? (invoice.challan_date || invoiceDate) : invoiceDate}
           </p>
           {isDeliveryChallan ? (
             <>
               {challanPoNumber && (
                 <p className="text-sm text-gray-800 font-semibold mt-1">
                   PO / Order: {challanPoNumber}
                 </p>
               )}
               {showPONumber && poDate && (
                 <p className="text-sm text-gray-800 font-semibold mt-1">
                   PO Date: {poDate}
                 </p>
               )}
               {challanSalesOrderNumber && (
                 <p className="text-sm text-gray-800 font-semibold mt-1">
                   Ref Order: {challanSalesOrderNumber}
                 </p>
               )}
               {invoice.vehicle_number && (
                 <p className="text-sm font-mono font-bold text-gray-900 mt-1">
                   Vehicle: {invoice.vehicle_number}
                 </p>
               )}
             </>
           ) : (
             <>
               {invoicePoOrOrder && (
                 <p className="text-sm text-gray-800 font-semibold mt-1">
                   PO / Order: {invoicePoOrOrder}
                 </p>
               )}
               {showPONumber && poDate && (
                 <p className="text-sm text-gray-800 font-semibold mt-1">
                   PO Date: {poDate}
                 </p>
               )}
               {formatLinkedChallanList(invoice) && (
                 <p className="text-sm text-gray-800 font-semibold mt-1">
                   Challan: {formatLinkedChallanList(invoice)}
                 </p>
               )}
               {showDueDate && invoice.due_date && <p className="text-sm font-semibold text-red-600 mt-1">Due: {new Date(invoice.due_date).toLocaleDateString('en-IN')}</p>}
             </>
           )}
        </div>
      </div>

      {/* Bill To Ships To side by side precisely */}
      <div className="flex border-b border-gray-300 pb-6 mb-6">
        <div className="w-1/2 pr-6">
           <h3 className="font-bold text-gray-900 border-b border-gray-300 pb-1 mb-2" style={{ fontSize: `${type.sectionTitleSize}px` }}>{isDeliveryChallan ? 'Customer Address:' : 'Bill To:'}</h3>
           <p className="font-bold" style={{ fontSize: `${type.customerNameSize}px` }}>{customerName}</p>
           <p className="whitespace-pre-line text-gray-700 leading-snug mt-1" style={{ fontSize: `${type.addressSize}px` }}>{billingAddress}</p>
           {invoice.customer_gstin && <p className="font-bold text-xs mt-2">{getCountryCode() === 'IN' ? 'GSTIN:' : 'TRN:'} {invoice.customer_gstin}</p>}
        </div>
        <div className="w-1/2 pl-6 border-l border-gray-300">
           <h3 className="font-bold text-gray-900 border-b border-gray-300 pb-1 mb-2" style={{ fontSize: `${type.sectionTitleSize}px` }}>Ship To:</h3>
           <p className="font-bold" style={{ fontSize: `${type.customerNameSize}px` }}>{customerName}</p>
           <p className="whitespace-pre-line text-gray-700 leading-snug mt-1" style={{ fontSize: `${type.addressSize}px` }}>{shippingAddress}</p>
           <PlaceOfSupplyLine invoice={invoice} className="font-bold text-gray-800 mt-2 text-xs" />
        </div>
      </div>

      {/* Items Table */}
      <table className="w-full border-collapse mb-6" style={{ tableLayout: 'fixed' }}>
          <thead style={{ display: 'table-header-group' }}>
            <tr className="border-y border-gray-400 bg-gray-50 h-9" style={{ fontSize: `${type.tableHeaderSize}px` }}>
              {visibleColumns.map((col, idx) => {
                const isLast = idx === visibleColumns.length - 1;
                const isNum = ['price', 'amount'].includes(col.id);
                const isDesc = col.id === 'description';
                const colWidth = col.id === 'serial' ? '6%' : col.id === 'description' ? '28.5%' : col.id === 'batch' ? '10%' : col.id === 'hsn' ? '11.5%' : col.id === 'quantity' ? '8%' : col.id === 'free_qty' ? '7%' : col.id === 'unit' ? '7%' : col.id === 'make' ? '10%' : col.id === 'pack_size' ? '10%' : col.id === 'price' ? '14%' : col.id === 'discount' ? '7%' : col.id === 'tax' ? '8%' : '16%';
                return (
                  <th key={col.id} className={`py-2 font-bold uppercase tracking-widest text-gray-700 text-center px-2 ${!isLast ? 'border-r border-gray-300' : ''}`} style={{ width: colWidth, whiteSpace: 'nowrap', overflow: 'hidden', fontSize: `${type.tableHeaderSize}px` }}>
                    {col.id === 'serial' ? 'Sl.' : col.label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              if (item.row_type === 'note') {
                return (
                  <tr key={idx} className="border-b border-gray-300 bg-gray-50/50">
                    <td colSpan={visibleColumns.length} className="py-1.5 px-2 text-left text-gray-700 italic font-medium" style={{ fontSize: `${type.smallSize}px` }}>
                      Note: {item.description || item.product_description || item.product || ''}
                    </td>
                  </tr>
                );
              }
              const { productName, desc, hasVisibleDesc } = resolveItemProductAndDesc(item, invoiceSettings);
              return (
                <tr 
                  key={idx} 
                  style={{ 
                    paddingTop: hasVisibleDesc ? '2px' : '0.6px', 
                    paddingBottom: hasVisibleDesc ? '3px' : '0.6px', 
                    margin: 0, 
                    lineHeight: 1.2,
                    fontSize: `${type.tableBodySize}px`
                  }} 
                  className="border-b border-gray-300"
                >
                {visibleColumns.map((col, cIdx) => {
                  const isLast = cIdx === visibleColumns.length - 1;
                  const isNum = ['price', 'amount'].includes(col.id);
                  const isDesc = col.id === 'description';
                  const alignClass = isDesc ? 'text-left px-3' : isNum ? 'text-right px-3 font-mono' : 'text-center px-2';
                  let val = '';
                  if(col.id==='serial') val = items.slice(0, idx).filter((row) => row.row_type !== 'note').length + 1;
                  else if(col.id==='description') {
                    val = (
                      <div className={`py-0 ${hasVisibleDesc ? 'pb-1' : ''}`}>
                        <div className="font-normal text-gray-900 leading-tight" style={{ fontSize: `${type.tableBodySize}px` }}>{productName}</div>
                        {invoiceSettings.show_item_manufacturer !== false && (item.manufacturer || item.product_detail?.manufacturer) && (
                          <div 
                            className="text-gray-500 font-medium italic mt-0.5"
                            style={{ fontSize: `${type.manufacturerSize}px` }}
                          >
                            Mfr: {item.manufacturer || item.product_detail?.manufacturer}
                          </div>
                        )}
                        {hasVisibleDesc && (
                          <div 
                            className="text-gray-500 whitespace-pre-line mt-1 mb-0.5 leading-tight font-normal" 
                            style={{ fontSize: `${type.itemDescriptionSize}px`, wordBreak: 'break-word' }}
                          >
                            {desc}
                          </div>
                        )}
                        {invoiceSettings.show_item_storage_condition && (item.storage_condition || item.product_detail?.storage_condition || item.product_detail?.temperature) ? (
                          <div 
                            className="text-gray-500 mt-0.5 font-medium"
                            style={{ fontSize: `${type.smallSize}px` }}
                          >
                            {(item.storage_condition || item.product_detail?.storage_condition) ? `Storage: ${item.storage_condition || item.product_detail.storage_condition}` : ''}
                            {(item.storage_condition || item.product_detail?.storage_condition) && item.product_detail?.temperature ? ' | ' : ''}
                            {item.product_detail?.temperature ? `Temp: ${item.product_detail.temperature}` : ''}
                          </div>
                        ) : null}
                      </div>
                    );
                  }
                  else if(col.id==='quantity') val = item.quantity;
                  else if(col.id==='batch') val = item.batch_number || item.batch?.batch_number || item.batch || '-';
                  else if(col.id==='unit') val = item.unit || 'pcs';
                  else if(col.id==='free_qty') val = item.free_quantity || 0;
                  else if(col.id==='make') val = item.make || item.product_detail?.make || item.brand || item.product_detail?.brand || '-';
                  else if(col.id==='pack_size') val = item.pack_size || item.product_detail?.pack_size || item.packing || item.product_detail?.packing || item.unit || '-';
                  else if(col.id==='price') {
                    const p = parseFloat(item.price||0);
                    const pStr = p.toString();
                    const decCount = (pStr.split('.')[1] || '').length;
                    const decimals = Math.min(Math.max(2, decCount), 4);
                    val = p.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: decimals });
                  }
                  else if(col.id==='discount') {
                    const discNum = parseFloat(item.discount || 0);
                    val = discNum > 0 ? `${discNum}%` : '-';
                  }
                  else if(col.id==='tax') val = `${Math.round(item.tax||0)}%`;
                  else if(col.id==='amount') {
                    const qty = parseFloat(item.quantity||0);
                    const price = parseFloat(item.price||0);
                    const disc = parseFloat(item.discount||0);
                    const lineBase = qty * price;
                    val = (lineBase - (lineBase * disc) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                  }
                  else if(col.id==='hsn') val = item.hsn_sac_code || '-';
                const isHsn = col.id === 'hsn';
                return (
                  <td 
                    key={col.id} 
                    className={`align-middle ${!isLast ? 'border-r border-gray-200' : ''}`} 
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
                      overflow: 'hidden',
                      verticalAlign: 'middle',
                    }}
                  >
                    {val}
                  </td>
                );
              })}
              </tr>
            );
          })}
          </tbody>
        </table>

      {/* Totals & Notes Section (Hidden for Delivery Challans). Keep-together: never split across pages. */}
      {!isDeliveryChallan && (
        <div className="invoice-totals-block flex justify-between border-t border-gray-400 pt-6">
          <div className="w-1/2 pr-6 border-r border-gray-200">
             {sections.showBankDetails && hasBankDetails && (
               <div className="mb-6">
                  <p className="font-bold uppercase tracking-wider mb-2 text-gray-900 underline underline-offset-4 decoration-gray-300" style={{ fontSize: `${type.sectionTitleSize}px` }}>Bank Details:</p>
                  <div className="flex items-start justify-between gap-3 text-gray-700 bg-gray-50/70 p-2.5 rounded border border-gray-100" style={{ fontSize: `${type.bankDetailsSize}px` }}>
                    <div className="space-y-0.5">
                      {bankName && <p><span className="font-semibold inline-block w-20">Bank:</span> {bankName}</p>}
                      {bankAccount && <p><span className="font-semibold inline-block w-20">Account #:</span> <span className="font-mono">{bankAccount}</span></p>}
                      {bankIfsc && <p><span className="font-semibold inline-block w-20">IFSC:</span> <span className="font-mono">{bankIfsc}</span></p>}
                      {bankBranch && <p><span className="font-semibold inline-block w-20">Branch:</span> {bankBranch}</p>}
                      {bankUpi && <p><span className="font-semibold inline-block w-20">UPI / VPA:</span> <span className="font-mono">{bankUpi}</span></p>}
                    </div>
                    {sections.showQRCode !== false && bankQr && (
                      <div className="text-center flex-shrink-0">
                        <img 
                          src={bankQr} 
                          alt="Scan & Pay" 
                          className="w-16 h-16 object-contain rounded border border-gray-200 p-0.5 bg-white shadow-sm"
                        />
                        <span className="text-xs text-gray-500 block mt-0.5">Scan to Pay</span>
                      </div>
                    )}
                  </div>
               </div>
             )}
             <div className="text-xs">
                <p className="font-medium text-gray-600 mb-1">Total items / qty : {items.filter((row) => row.row_type !== 'note').length} / {items.reduce((acc, curr) => acc + (parseFloat(curr.quantity)||0), 0)}</p>
                <p className="text-sm font-medium text-gray-800">Total amount (in words): <em>INR {amountInWords(finalTotal)}</em></p>
             </div>
          </div>

          <div className="w-1/2 pl-6 flex flex-col justify-between" style={{ fontSize: `${type.totalsSize}px`, fontVariantNumeric: 'tabular-nums' }}>
             <div>
               <div className="flex justify-between font-medium text-gray-700 mb-1.5 items-center" style={{ fontSize: `${type.totalsSize}px` }}>
                 <span>{charges && charges.length > 0 ? "Items Taxable" : "Taxable Amount"}</span>
                 <span className="font-bold text-gray-900">{getCurrencySymbol()}{(itemsSubtotal !== undefined ? itemsSubtotal : subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
               </div>
               {charges?.map((c, i) => (
                 <div key={i} className="flex justify-between text-sm font-medium text-gray-700 mb-1.5 items-center">
                   <span>{c.name} {c.tax_rate > 0 ? `(${c.tax_rate}% GST)` : ''}</span>
                   <span className="font-bold text-gray-900">{getCurrencySymbol()}{Number(c.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                 </div>
               ))}
               {isIGST ? (
                 <div className="flex justify-between text-sm font-medium text-gray-700 mb-1.5 items-center">
                   <span>IGST</span>
                   <span className="font-bold text-gray-900">{getCurrencySymbol()}{taxTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                 </div>
               ) : (
                 <>
                   <div className="flex justify-between text-sm font-medium text-gray-700 mb-1.5 items-center">
                     <span>CGST</span>
                     <span className="font-bold text-gray-900">{getCurrencySymbol()}{cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                   </div>
                   <div className="flex justify-between text-sm font-medium text-gray-700 mb-1.5 items-center">
                     <span>SGST</span>
                     <span className="font-bold text-gray-900">{getCurrencySymbol()}{sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                   </div>
                 </>
               )}
               {roundOff !== 0 && (
                 <div className="flex justify-between text-sm font-medium text-gray-700 mb-1.5 items-center">
                   <span>Round Off</span>
                   <span className="font-bold text-gray-900">{roundOff >= 0 ? '+' : '-'}{getCurrencySymbol()}{Math.abs(roundOff).toFixed(2)}</span>
                 </div>
               )}
               <div className="flex justify-between text-sm font-bold text-gray-900 py-2.5 border-t-2 border-b-2 border-gray-800 mt-2">
                 <span className="whitespace-nowrap">Grand Total</span>
                 <span className="font-mono whitespace-nowrap">{getCurrencySymbol()}{finalTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
               </div>
             </div>

          </div>
        </div>
      )}

      {/* Pinned last-page footer: terms + signatory + Made with Cenvora */}
      <div className="mt-2 invoice-page-footer">
        <div className="flex justify-between gap-6 pt-6 border-t border-gray-200">
          {sections.showTerms && (
            <div className="flex-1 pr-4">
              {content.footerNote && (
                <>
                  <p className="font-bold text-gray-900 tracking-wider" style={{ fontSize: `${type.sectionTitleSize}px` }}>Notes:</p>
                  <p className="text-gray-700 mb-4" style={{ fontSize: `${type.footerSize}px` }}>{content.footerNote}</p>
                </>
              )}
              <p className="font-bold text-gray-900 tracking-wider" style={{ fontSize: `${type.sectionTitleSize}px` }}>Terms and Conditions:</p>
              <ol className="text-gray-600 list-decimal pl-4 space-y-1 mt-1" style={{ fontSize: `${type.footerSize}px` }}>
                {content.termsAndConditions?.map((t, i) => <li key={i}>{t}</li>)}
              </ol>
            </div>
          )}
          {sections.showSignature !== false && (
            <div className="text-right ml-auto">
              <p className="font-bold text-gray-600 mb-12" style={{ fontSize: `${type.footerSize}px` }}>For {companyName}</p>
              <div className="border-t border-gray-400 inline-block pt-1 px-4" style={{ fontSize: `${type.footerSize}px` }}>
                {content.signatureLabel || (isDeliveryChallan ? 'Received By / Signatory' : 'Authorized Signatory')}
              </div>
            </div>
          )}
        </div>
        <div className="mt-4 text-center text-gray-500 font-medium" style={{ fontSize: `${type.footerSize}px` }}>
          {isDeliveryChallan
            ? 'This is a computer generated delivery challan and does not require a signature.'
            : 'This is a computer generated digital invoice and does not require a signature.'}
        </div>
        
        {showWatermarkFooter && (
          <div className="mt-2 text-center text-xs text-gray-400 print-watermark w-full">
            Made with Cenvora: Built for Modern Businesses<br />
            <a href="https://cenvora.co.in" className="text-blue-500 font-medium" target="_blank" rel="noreferrer">https://cenvora.co.in</a>
          </div>
        )}
      </div>
      </InvoicePrintShell>
    </div>
  );
});

BillShipTemplate.displayName = 'BillShipTemplate';
export default BillShipTemplate;
