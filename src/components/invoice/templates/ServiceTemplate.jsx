import { documentTitle, documentDeclaration } from '../../../utils/gstStatus';
import React, { forwardRef } from 'react';
import PlaceOfSupplyLine from './PlaceOfSupplyLine';
import { amountInWords, formatLinkedChallanList, resolveTypography, resolveItemProductAndDesc, resolvePoAndOrderRefs } from '../../../utils/invoiceSettings';
import { getTaxType } from '../../../utils/taxUtils';
import { getCurrencySymbol, getCountryCode, formatCurrency } from '../../../utils/currency';
import { calculateInvoiceTotals } from '../../../utils/lineAmount';
import InvoicePrintShell from '../InvoicePrintShell';

// Service Template (LTIMindtree Style)
const ServiceTemplate = forwardRef(({ 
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
  const invoiceNumber = invoice.invoice_number || 'INV-001';
  const invoiceDate = invoice.invoice_date ? new Date(invoice.invoice_date).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');
  const poDate = invoice.po_date ? new Date(invoice.po_date).toLocaleDateString('en-IN') : '';
  const { showPONumber, challanPoNumber, challanSalesOrderNumber, invoicePoOrOrder } = resolvePoAndOrderRefs(invoice, sections);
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

  const primaryColor = colors.primary || '#174A82';

  const preferredWidths = {
    serial: '6%',
    description: 'auto',
    batch: '10%',
    hsn: '12%',
    quantity: '8%',
    free_qty: '7%',
    unit: '8%',
    make: '10%',
    pack_size: '10%',
    price: '15%',
    discount: '8%',
    tax: '10%',
    amount: '18%',
  };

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
        border: `3px solid ${primaryColor}`, borderRadius: 0,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
      }}
    >
      <InvoicePrintShell
        theme="service"
        headerProps={{
          companyName,
          companyAddress,
          companyPhone: businessInfo.phone || '',
          companyEmail: businessInfo.email || '',
          companyGST: businessInfo.gstin || '',
          companyPAN: businessInfo.pan_number || businessInfo.pan || '',
          companyGEM: businessInfo.gem_id || '',
          companyDL: businessInfo.dl_number || businessInfo.drug_license_number || '',
          companyNameColor: primaryColor || '#d11f1f',
          primaryColor: primaryColor || '#d11f1f',
          companyNameSize: type.companyNameSize,
          companyAddressSize: type.companyAddressSize,
          fontFamily: type.headerFont,
          smallSize: type.smallSize,
          companyLogo: template.branding?.logo || '',
          showLogo: Boolean(sections.showLogo && template.branding?.logo),
        }}
      >
      <div className="flex justify-between items-start mb-6">
        <div className="invoice-first-page-header">
          {sections.showLogo && template.branding?.logo && (
             <img src={template.branding.logo} alt="Logo" style={{ maxHeight: 50 }} className="mb-4" />
          )}
          <h1 className="font-bold mb-1 uppercase tracking-tight" style={{ color: primaryColor, fontSize: `${type.companyNameSize}px` }}>{companyName}</h1>
          <div style={{ fontSize: `${type.companyAddressSize}px` }}>
          {sections.showGST && businessInfo.gstin && <p className="font-bold text-gray-700">{getCountryCode() === 'IN' ? 'GSTIN:' : 'TRN:'} {businessInfo.gstin}</p>}
          {businessInfo.pan_number && <p className="font-bold text-gray-700">PAN: {businessInfo.pan_number}</p>}
          {businessInfo.gem_id && <p className="font-bold text-gray-700">GeM ID: {businessInfo.gem_id}</p>}
          {businessInfo.drug_license_number && <p className="font-bold text-gray-700">DL No: {businessInfo.drug_license_number}</p>}
          </div>
          <p className="whitespace-pre-line text-gray-600 mt-2 leading-relaxed" style={{ maxWidth: '300px', fontSize: `${type.companyAddressSize}px` }}>{companyAddress}</p>
          {(businessInfo.phone || businessInfo.email) && (
            <p className="text-gray-600 mt-1 font-medium" style={{ fontSize: `${type.companyAddressSize}px` }}>
              {businessInfo.phone ? `Mobile: +91 ${businessInfo.phone}` : ''}
              {businessInfo.email ? ` | Email: ${businessInfo.email}` : ''}
            </p>
          )}
        </div>
        <div className="text-right">
          <h2 className="font-black tracking-tighter mb-1" style={{ color: primaryColor, fontSize: `${type.invoiceTitleSize}px` }}>
            {isDeliveryChallan ? (content.challanTitle || 'DELIVERY CHALLAN') : documentTitle(content.invoiceTitle, businessInfo, invoice)}
          </h2>
{!isDeliveryChallan && documentTitle(content.invoiceTitle, businessInfo, invoice) === 'BILL OF SUPPLY' && (<p className="text-[10px] italic text-gray-600 mt-1">{documentDeclaration(businessInfo)}</p>)}
          <p className="text-gray-900 font-bold text-sm">
            {isDeliveryChallan ? 'Challan #:' : isProforma ? 'Proforma Invoice #:' : isQuotation ? 'Quotation #:' : 'Invoice #:'} {isDeliveryChallan ? (invoice.challan_number || invoiceNumber) : invoiceNumber}
          </p>
        </div>
      </div>

      <div className="flex mb-8 border-y-2 py-6" style={{ borderColor: '#f3f4f6' }}>
        <div className="w-1/2">
          <h3 className="font-bold text-gray-700 uppercase tracking-widest mb-2" style={{ fontSize: `${type.sectionTitleSize}px` }}>{isDeliveryChallan ? 'Customer Address:' : 'Bill To:'}</h3>
          <p className="font-bold text-gray-900 leading-none mb-1" style={{ fontSize: `${type.customerNameSize}px` }}>{customerName}</p>
          <p className="whitespace-pre-line text-gray-600 leading-relaxed" style={{ fontSize: `${type.addressSize}px` }}>{billingAddress}</p>
          {invoice.customer_gstin && <p className="text-xs font-bold text-gray-800 mt-2">{getCountryCode() === 'IN' ? 'GSTIN:' : 'TRN:'} {invoice.customer_gstin}</p>}
          <PlaceOfSupplyLine invoice={invoice} showDelivery className="text-xs text-gray-800 mt-1" />
        </div>
        <div className="w-1/2 space-y-2 pl-12 border-l border-gray-100" style={{ fontSize: `${type.bodySize}px` }}>
          <div className="flex justify-between">
            <span className="font-bold text-gray-700 uppercase text-xs tracking-widest">
              {isDeliveryChallan ? 'Challan Date:' : isProforma ? 'Proforma Invoice Date:' : isQuotation ? 'Quotation Date:' : 'Invoice Date:'}
            </span>{' '}
            <span className="font-semibold text-gray-900">{isDeliveryChallan ? (invoice.challan_date || invoiceDate) : invoiceDate}</span>
          </div>
          {isDeliveryChallan ? (
            <>
              {challanPoNumber && (
                <div className="flex justify-between">
                  <span className="font-bold text-gray-700 uppercase text-xs tracking-widest">PO / Order #:</span>{' '}
                  <span className="font-semibold text-gray-900">{challanPoNumber}</span>
                </div>
              )}
              {showPONumber && poDate && (
                <div className="flex justify-between">
                  <span className="font-bold text-gray-700 uppercase text-xs tracking-widest">PO Date:</span>{' '}
                  <span className="font-semibold text-gray-900">{poDate}</span>
                </div>
              )}
              {challanSalesOrderNumber && (
                <div className="flex justify-between">
                  <span className="font-bold text-gray-700 uppercase text-xs tracking-widest">Ref Order:</span>{' '}
                  <span className="font-semibold text-gray-900">{challanSalesOrderNumber}</span>
                </div>
              )}
              {invoice.vehicle_number && (
                <div className="flex justify-between">
                  <span className="font-bold text-gray-700 uppercase text-xs tracking-widest">Vehicle No:</span>{' '}
                  <span className="font-mono font-bold text-gray-900">{invoice.vehicle_number}</span>
                </div>
              )}
              {invoice.transport_mode && (
                <div className="flex justify-between">
                  <span className="font-bold text-gray-700 uppercase text-xs tracking-widest">Mode:</span>{' '}
                  <span className="font-semibold text-gray-900">{invoice.transport_mode}</span>
                </div>
              )}
            </>
          ) : (
            <>
              {sections.showDueDate !== false && invoice.due_date && <div className="flex justify-between"><span className="font-bold text-gray-700 uppercase text-xs tracking-widest">Due Date:</span> <span className="font-semibold text-gray-900">{new Date(invoice.due_date).toLocaleDateString('en-IN')}</span></div>}
              {invoicePoOrOrder && <div className="flex justify-between"><span className="font-bold text-gray-700 uppercase text-xs tracking-widest">PO / Order #:</span> <span className="font-semibold text-gray-900">{invoicePoOrOrder}</span></div>}
              {showPONumber && poDate && <div className="flex justify-between"><span className="font-bold text-gray-700 uppercase text-xs tracking-widest">PO Date:</span> <span className="font-semibold text-gray-900">{poDate}</span></div>}
              {formatLinkedChallanList(invoice) && <div className="flex justify-between gap-3"><span className="font-bold text-gray-700 uppercase text-xs tracking-widest">Challan #:</span> <span className="font-semibold text-gray-900 text-right">{formatLinkedChallanList(invoice)}</span></div>}
            </>
          )}
        </div>
      </div>

      {/* Items Table */}
      <table className="w-full text-left mb-8 border-collapse" style={{ tableLayout: 'fixed' }}>
          <thead style={{ display: 'table-header-group' }}>
            <tr className="border-b-2 border-gray-900" style={{ fontSize: `${type.tableHeaderSize}px` }}>
              {visibleColumns.map(col => (
                <th 
                  key={col.id} 
                  className="py-3 px-2 font-black text-gray-900 uppercase tracking-widest text-center"
                  style={{ width: preferredWidths[col.id] || '10%', whiteSpace: 'nowrap', overflow: 'hidden', fontSize: `${type.tableHeaderSize}px` }}
                >
                  {col.id === 'serial' ? 'Sl.' : col.label}
                </th>
              ))}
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
                className="border-b border-gray-300 hover:bg-gray-50/50"
              >
                {visibleColumns.map(col => {
                  let val = '';
                  let isNumeric = false;
                  if(col.id==='serial') val = items.slice(0, idx).filter((row) => row.row_type !== 'note').length + 1;
                  else if(col.id==='description') {
                    val = (
                      <div className={`py-0 ${hasVisibleDesc ? 'pb-1' : ''}`}>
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
                          <div 
                            className="text-gray-500 mt-1 mb-0.5 whitespace-pre-line leading-tight font-normal" 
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
                  else if(col.id==='hsn') val = item.hsn_sac_code || item.hsn_code || '-';
                  else if(col.id==='quantity') { val = item.quantity; isNumeric = true; }
                  else if(col.id==='batch') val = item.batch_number || item.batch?.batch_number || item.batch || '-';
                  else if(col.id==='unit') val = item.unit || 'pcs';
                  else if(col.id==='free_qty') { val = item.free_quantity || 0; isNumeric = true; }
                  else if(col.id==='make') val = item.make || item.product_detail?.make || item.brand || item.product_detail?.brand || '-';
                  else if(col.id==='pack_size') val = item.pack_size || item.product_detail?.pack_size || item.packing || item.product_detail?.packing || item.unit || '-';
                  else if(col.id==='price') {
                    const p = parseFloat(item.price||0);
                    const pStr = p.toString();
                    const decCount = (pStr.split('.')[1] || '').length;
                    const decimals = Math.min(Math.max(2, decCount), 4);
                    val = `${getCurrencySymbol()}${p.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: decimals })}`;
                    isNumeric = true;
                  }
                  else if(col.id==='discount') {
                    const discNum = parseFloat(item.discount || 0);
                    val = discNum > 0 ? `${discNum}%` : '-';
                    isNumeric = true;
                  }
                  else if(col.id==='tax') { val = `${Math.round(item.tax||0)}%`; isNumeric = true; }
                  else if(col.id==='amount') {
                    const qty = parseFloat(item.quantity||0);
                    const price = parseFloat(item.price||0);
                    const disc = parseFloat(item.discount||0);
                    const lineBase = qty * price;
                    const amt = lineBase - (lineBase * disc) / 100;
                    val = `${getCurrencySymbol()}${amt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
                    isNumeric = true;
                  }
                  
                  const isNum = ['price', 'amount'].includes(col.id);
                  const isDesc = col.id === 'description';
                  return (
                    <td 
                      key={col.id} 
                      className="align-middle font-medium text-gray-700"
                      style={{ 
                        paddingTop: '0.6px',
                        paddingBottom: '0.6px',
                        paddingLeft: isDesc ? '8px' : '6px',
                        paddingRight: isDesc ? '8px' : '6px',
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
      {!isDeliveryChallan ? (
        <div className="invoice-totals-block flex justify-between mt-auto pt-6">
          <div className="w-1/2 pr-8">
            {sections.showBankDetails && hasBankDetails && (
              <div className="mb-4 flex items-start gap-4">
                <div className="text-gray-700 leading-relaxed flex-1" style={{ fontSize: `${type.bankDetailsSize}px` }}>
                  <p className="font-bold text-gray-900 mb-1" style={{ fontSize: `${type.sectionTitleSize}px` }}>Bank Details:</p>
                  {bankName && <p>Bank: {bankName}</p>}
                  {bankAccount && <p>Account #: {bankAccount}</p>}
                  {bankIfsc && <p>IFSC: {bankIfsc}</p>}
                  {bankBranch && <p>Branch: {bankBranch}</p>}
                  {bankUpi && <p>UPI/VPA: {bankUpi}</p>}
                </div>
                {bankQr && (
                  <div className="flex flex-col items-center">
                    <img src={bankQr} alt="Payment QR" className="w-16 h-16 object-contain rounded border border-gray-200 p-0.5" />
                    <span className="text-xs text-gray-500 mt-0.5 font-medium">Scan & Pay</span>
                  </div>
                )}
              </div>
            )}
            
            <div className="border border-gray-300 p-2 text-sm bg-gray-50 border-dashed rounded">
               <span className="font-bold">Total amount (in words): </span>
               <span className="italic font-medium">{amountInWords(finalTotal)}</span>
            </div>
          </div>

          <div className="w-[40%]">
            <table className="w-full text-right" style={{ fontSize: `${type.totalsSize}px`, fontVariantNumeric: 'tabular-nums' }}>
              <tbody>
                <tr><td className="py-1 font-semibold text-gray-700">{charges && charges.length > 0 ? "Items Taxable" : "Taxable Amount"}</td><td className="py-1">{getCurrencySymbol()}{(itemsSubtotal !== undefined ? itemsSubtotal : subtotal).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>
                {charges?.map((c, i) => (
                  <tr key={i}><td className="py-1 font-semibold text-gray-700">{c.name} {c.tax_rate > 0 ? `(${c.tax_rate}% GST)` : ''}</td><td className="py-1">{getCurrencySymbol()}{Number(c.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>
                ))}
                {isIGST ? (
                  <tr><td className="py-1 font-semibold text-gray-700">IGST</td><td className="py-1">{getCurrencySymbol()}{taxTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>
                ) : (
                  <>
                    <tr><td className="py-1 font-semibold text-gray-700">CGST</td><td className="py-1">{getCurrencySymbol()}{cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>
                    <tr><td className="py-1 font-semibold text-gray-700">SGST</td><td className="py-1">{getCurrencySymbol()}{sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td></tr>
                  </>
                )}
                {roundOff !== 0 && (
                  <tr>
                    <td className="py-1 font-semibold text-gray-700">Round Off</td>
                    <td className="py-1">{roundOff >= 0 ? '+' : '-'}{getCurrencySymbol()}{Math.abs(roundOff).toFixed(2)}</td>
                  </tr>
                )}
                <tr className="border-t-2 border-b-2 border-gray-900 text-base">
                  <td className="py-2 font-bold text-gray-900">Total</td>
                  <td className="py-2 font-bold text-gray-900">{getCurrencySymbol()}{finalTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
      
      {/* Pinned last-page footer: terms + signatory + Made with Cenvora */}
      <div className="mt-2 invoice-page-footer">
        <div className="flex justify-between gap-6 mt-8 border-t border-gray-300 pt-4">
          {sections.showTerms && (
            <div className="flex-1 pr-4">
              <p className="font-bold text-gray-900 mb-1" style={{ fontSize: `${type.sectionTitleSize}px` }}>Notes:</p>
              <p className="text-gray-700 mb-3" style={{ fontSize: `${type.footerSize}px` }}>{content.footerNote || 'Thank you for the Business!'}</p>
              <p className="font-bold text-gray-900 mb-1" style={{ fontSize: `${type.sectionTitleSize}px` }}>Terms and Conditions:</p>
              <ol className="text-gray-600 pl-4 list-decimal space-y-0.5" style={{ fontSize: `${type.footerSize}px` }}>
                {content.termsAndConditions?.map((t, i) => <li key={i}>{t}</li>)}
              </ol>
            </div>
          )}
          {sections.showSignature !== false && (
            <div className="text-right ml-auto pt-2">
              <p className="font-bold text-gray-600 mb-8" style={{ fontSize: `${type.footerSize}px` }}>For {companyName}</p>
              <p className="text-gray-700 font-semibold border-t border-gray-400 inline-block w-48 text-center pt-1" style={{ fontSize: `${type.footerSize}px` }}>
                {content.signatureLabel || (isDeliveryChallan ? 'Received By / Signatory' : 'Authorized Signatory')}
              </p>
            </div>
          )}
        </div>
        <div className="w-full text-center mt-6 text-gray-700 font-medium" style={{ fontSize: `${type.footerSize}px` }}>
          {isDeliveryChallan
            ? 'This is a computer generated delivery challan and does not require a signature.'
            : 'This is a computer generated digital invoice and does not require a signature.'}
        </div>
        
        {showWatermarkFooter && (
          <div className="mt-2 text-center text-xs text-gray-600 print-watermark w-full">
            Made with Cenvora: Built for Modern Businesses<br />
            <a href="https://cenvora.co.in" className="text-blue-500 font-medium" target="_blank" rel="noreferrer">https://cenvora.co.in</a>
          </div>
        )}
      </div>
      </InvoicePrintShell>
    </div>
  );
});

ServiceTemplate.displayName = 'ServiceTemplate';
export default ServiceTemplate;
