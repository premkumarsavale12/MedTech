import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import api from '../../utils/axios';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import {
  Printer,
  ArrowLeft,
  XCircle,
  Pencil,
  Download,
  Share2,
  Mail,
  MessageCircle,
  Copy,
  X,
  Receipt,
  FileText
} from 'lucide-react';
import { downloadInvoicePdf } from '../../utils/invoicePdf';

const buildInvoiceShareText = (sale, business, publicUrl) => {
  const shopName = business?.medicalName || business?.businessName || 'Medicare Pharmacy';
  const dateText = new Date(sale.invoiceDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  const itemLines = (sale.items || [])
    .slice(0, 6)
    .map((item, idx) => `${idx + 1}. ${item.name} (${item.quantity} ${item.unit || ''}) - Rs.${Number(item.total || 0).toFixed(2)}`);

  if ((sale.items || []).length > 6) {
    itemLines.push(`...and ${sale.items.length - 6} more item(s)`);
  }

  return [
    `*${shopName}*`,
    `Invoice: #${sale.invoiceNumber}`,
    `Date: ${dateText}`,
    `Customer: ${sale.customerName || 'Walk-in Customer'}`,
    '',
    ...itemLines,
    '',
    `Grand Total: Rs.${Number(sale.grandTotal || 0).toFixed(2)}`,
    `Paid: Rs.${Number(sale.amountPaid || 0).toFixed(2)}`,
    sale.amountDue > 0 ? `Balance Due: Rs.${Number(sale.amountDue || 0).toFixed(2)}` : null,
    '',
    `View Invoice: ${publicUrl}`
  ]
    .filter((line) => line !== null)
    .join('\n');
};

const formatWhatsAppPhone = (rawMobile) => {
  const digits = String(rawMobile || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

const ThermalReceiptView = ({ sale, business, qrValue, widthMode }) => {
  const shopName = business?.medicalName || business?.businessName || 'Medicare Pharmacy';
  const shopAddress = [business?.address, business?.city, business?.state, business?.pincode]
    .filter(Boolean)
    .join(', ');
  const is58 = widthMode === 'thermal-58';
  const isCancelled = sale.status === 'cancelled';

  return (
    <div
      className={`thermal-receipt mx-auto bg-white border border-gray-200 rounded-lg shadow-sm text-gray-900 ${
        is58 ? 'thermal-receipt--58mm p-3 text-[11px]' : 'thermal-receipt--80mm p-4 text-xs'
      } ${isCancelled ? 'opacity-70' : ''}`}
    >
      {isCancelled && (
        <div className="text-center font-bold text-red-600 border border-red-600 py-0.5 mb-2">
          *** CANCELLED ***
        </div>
      )}

      {/* Shop Header */}
      <div className="text-center space-y-0.5 border-b border-dashed border-gray-400 pb-2 mb-2">
        <p className={`font-bold uppercase tracking-wide ${is58 ? 'text-xs' : 'text-sm'}`}>
          {shopName}
        </p>
        {shopAddress && <p className="text-[10px] leading-snug text-gray-600">{shopAddress}</p>}
        {business?.mobile && <p className="text-[10px] text-gray-600">Ph: {business.mobile}</p>}
        {business?.gstin && <p className="text-[10px] font-semibold">GSTIN: {business.gstin}</p>}
      </div>

      {/* Invoice Meta */}
      <div className="space-y-0.5 border-b border-dashed border-gray-400 pb-2 mb-2 text-[10px]">
        <div className="flex justify-between gap-2">
          <span className="font-bold">INV: {sale.invoiceNumber}</span>
          <span>{new Date(sale.invoiceDate).toLocaleDateString('en-IN')}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="truncate">Cust: {sale.customerName || 'Walk-in'}</span>
          {(sale.customerMobile || sale.customerId?.mobile) && (
            <span>{sale.customerMobile || sale.customerId?.mobile}</span>
          )}
        </div>
        {sale.doctorName && <p>Dr: {sale.doctorName}</p>}
      </div>

      {/* Items */}
      <div className="border-b border-dashed border-gray-400 pb-2 mb-2">
        <div className="flex justify-between font-bold text-[10px] border-b border-gray-300 pb-1 mb-1">
          <span>ITEM</span>
          <span>AMT</span>
        </div>
        <div className="space-y-1.5">
          {(sale.items || []).map((item, idx) => (
            <div key={idx} className="text-[10px]">
              <p className="font-semibold leading-tight break-words">{item.name}</p>
              <div className="flex justify-between text-gray-700">
                <span>
                  {item.quantity} {item.unit || ''} x {Number(item.rate || 0).toFixed(2)}
                  {item.gstRate > 0 ? ` (${item.gstRate}% GST)` : ''}
                </span>
                <span className="font-semibold text-gray-900">₹{Number(item.total || 0).toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Totals */}
      <div className="space-y-0.5 text-[10px] border-b border-dashed border-gray-400 pb-2 mb-2">
        <div className="flex justify-between">
          <span>Sub Total</span>
          <span>₹{Number(sale.subTotal || 0).toFixed(2)}</span>
        </div>
        {sale.totalDiscount > 0 && (
          <div className="flex justify-between">
            <span>Discount</span>
            <span>-₹{Number(sale.totalDiscount || 0).toFixed(2)}</span>
          </div>
        )}
        {sale.totalCgst > 0 && (
          <div className="flex justify-between">
            <span>CGST</span>
            <span>₹{Number(sale.totalCgst || 0).toFixed(2)}</span>
          </div>
        )}
        {sale.totalSgst > 0 && (
          <div className="flex justify-between">
            <span>SGST</span>
            <span>₹{Number(sale.totalSgst || 0).toFixed(2)}</span>
          </div>
        )}
        {sale.totalIgst > 0 && (
          <div className="flex justify-between">
            <span>IGST</span>
            <span>₹{Number(sale.totalIgst || 0).toFixed(2)}</span>
          </div>
        )}
        {sale.roundOff !== 0 && (
          <div className="flex justify-between">
            <span>Round Off</span>
            <span>₹{Number(sale.roundOff || 0).toFixed(2)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-xs border-t border-gray-400 pt-1 mt-1">
          <span>GRAND TOTAL</span>
          <span>₹{Number(sale.grandTotal || 0).toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Paid</span>
          <span>₹{Number(sale.amountPaid || 0).toFixed(2)}</span>
        </div>
        {sale.amountDue > 0 && (
          <div className="flex justify-between font-bold">
            <span>Due</span>
            <span>₹{Number(sale.amountDue || 0).toFixed(2)}</span>
          </div>
        )}
      </div>

      {/* Payment Modes */}
      {sale.payments?.length > 0 && (
        <div className="text-[10px] border-b border-dashed border-gray-400 pb-2 mb-2">
          <p className="font-semibold">Payment:</p>
          {sale.payments.map((p, i) => (
            <div key={i} className="flex justify-between uppercase">
              <span>{p.mode}{p.reference ? ` (${p.reference})` : ''}</span>
              <span>₹{Number(p.amount || 0).toFixed(2)}</span>
            </div>
          ))}
        </div>
      )}

      {/* QR & Footer */}
      <div className="flex flex-col items-center text-center space-y-1.5 pt-1">
        <QRCodeSVG value={qrValue} size={is58 ? 56 : 68} bgColor="#ffffff" fgColor="#111827" />
        <p className="text-[10px] font-semibold">Thank you! Get well soon.</p>
        {business?.termsAndConditions && (
          <p className="text-[9px] text-gray-500 leading-tight">{business.termsAndConditions}</p>
        )}
      </div>
    </div>
  );
};

const InvoiceView = ({ publicView = false }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const printRef = useRef();
  const [sale, setSale] = useState(null);
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [printFormat, setPrintFormat] = useState('a4'); // 'a4' | 'thermal-80' | 'thermal-58'

  // Share Modal state
  const [shareModal, setShareModal] = useState(null); // null | 'whatsapp' | 'email'
  const [sharePhone, setSharePhone] = useState('');
  const [shareEmail, setShareEmail] = useState('');
  const [shareMessage, setShareMessage] = useState('');
  const [emailSubject, setEmailSubject] = useState('');

  useEffect(() => {
    const fetchSale = async () => {
      try {
        const tenantDatabaseName = publicView
          ? new URLSearchParams(location.search).get('tenant')
          : user?.tenantDatabaseName;
        const config = publicView && tenantDatabaseName
          ? { params: { tenant: tenantDatabaseName } }
          : undefined;
        const res = await api.get(`/sales/${publicView ? 'public/' : ''}${id}`, config);
        setSale(res.data.sale);
        setBusiness(res.data.business || null);
      } catch {
        navigate('/sales');
      } finally {
        setLoading(false);
      }
    };
    fetchSale();
  }, [id, location.search, navigate, publicView, user?.tenantDatabaseName]);

  const handlePrint = () => window.print();

  const handleCancel = async () => {
    const reason = window.prompt('Enter cancellation reason:');
    if (reason === null) return;
    setCancelling(true);
    try {
      const res = await api.put(`/sales/${id}/cancel`, { cancelReason: reason });
      toast.success(res.message);
      setSale(res.data.sale);
    } catch {
      // Handled by interceptor
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <div className="py-20 text-center text-gray-400">Loading invoice...</div>;
  if (!sale) return null;

  const isCancelled = sale.status === 'cancelled';
  const tenantDatabaseName = publicView
    ? new URLSearchParams(location.search).get('tenant')
    : user?.tenantDatabaseName;
  const qrValue = `${window.location.origin}/public/sales/${sale._id}${
    tenantDatabaseName ? `?tenant=${encodeURIComponent(tenantDatabaseName)}` : ''
  }`;
  const shopName = business?.medicalName || business?.businessName || 'Medicare Pharmacy';
  const shopAddress = [business?.address, business?.city, business?.state, business?.pincode]
    .filter(Boolean)
    .join(', ');

  const openShareModal = (channel) => {
    const defaultMsg = buildInvoiceShareText(sale, business, qrValue);
    setSharePhone(sale.customerMobile || sale.customerId?.mobile || '');
    setShareEmail(sale.customerEmail || sale.customerId?.email || '');
    setEmailSubject(`Invoice #${sale.invoiceNumber} from ${shopName}`);
    setShareMessage(defaultMsg);
    setShareModal(channel);
  };

  const handleWhatsAppSend = () => {
    const formattedPhone = formatWhatsAppPhone(sharePhone);
    const url = formattedPhone
      ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(shareMessage)}`
      : `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleEmailSend = () => {
    const recipient = shareEmail.trim();
    const mailtoUrl = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(shareMessage)}`;
    window.location.href = mailtoUrl;
  };

  const handleCopyShareText = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      toast.success('Invoice message copied');
    } catch {
      toast.error('Unable to copy message');
    }
  };

  return (
    <div className="invoice-print-wrapper max-w-4xl mx-auto space-y-4">
      {/* Action Toolbar */}
      <div className="flex flex-col gap-3 print:hidden bg-white p-3 sm:p-4 rounded-xl border border-gray-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!publicView ? (
            <Link to="/sales" className="flex items-center text-gray-600 hover:text-gray-800 text-sm font-medium">
              <ArrowLeft className="w-4 h-4 mr-1" /> Back to Sales
            </Link>
          ) : (
            <span className="text-sm font-bold text-gray-800">{shopName} — Invoice #{sale.invoiceNumber}</span>
          )}

          {/* Format Toggle */}
          <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-lg text-xs font-medium">
            <button
              type="button"
              onClick={() => setPrintFormat('a4')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md transition-all ${
                printFormat === 'a4' ? 'bg-white text-blue-600 font-bold shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> A4
            </button>
            <button
              type="button"
              onClick={() => setPrintFormat('thermal-80')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md transition-all ${
                printFormat === 'thermal-80' ? 'bg-white text-blue-600 font-bold shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" /> 80mm
            </button>
            <button
              type="button"
              onClick={() => setPrintFormat('thermal-58')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md transition-all ${
                printFormat === 'thermal-58' ? 'bg-white text-blue-600 font-bold shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" /> 58mm
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
          <div className="flex flex-wrap gap-2">
            {!publicView && !isCancelled && (
              <Link
                to={`/sales/${id}/edit`}
                className="flex items-center px-3 py-1.5 border border-amber-300 text-amber-700 rounded-lg hover:bg-amber-50 text-xs font-semibold"
              >
                <Pencil className="w-3.5 h-3.5 mr-1" /> Edit
              </Link>
            )}
            {!publicView && !isCancelled && (
              <button
                type="button"
                onClick={handleCancel}
                disabled={cancelling}
                className="flex items-center px-3 py-1.5 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 text-xs font-semibold"
              >
                <XCircle className="w-3.5 h-3.5 mr-1" /> Cancel
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openShareModal('whatsapp')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-100 text-xs font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
            </button>
            <button
              type="button"
              onClick={() => openShareModal('email')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg hover:bg-indigo-100 text-xs font-semibold"
            >
              <Mail className="w-3.5 h-3.5" /> Email
            </button>
            <button
              type="button"
              onClick={() => downloadInvoicePdf(sale, business, printFormat)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 text-white rounded-lg hover:bg-black text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5" /> Download PDF
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-xs font-semibold"
            >
              <Printer className="w-3.5 h-3.5" /> Print ({printFormat === 'a4' ? 'A4' : printFormat.replace('thermal-', '') + 'mm'})
            </button>
          </div>
        </div>
      </div>

      {/* Invoice Body */}
      <div ref={printRef}>
        {printFormat !== 'a4' ? (
          <ThermalReceiptView
            sale={sale}
            business={business}
            qrValue={qrValue}
            widthMode={printFormat}
          />
        ) : (
          <div className={`bg-white rounded-lg shadow-sm border p-4 sm:p-8 ${isCancelled ? 'opacity-60' : ''}`}>
            {isCancelled && (
              <div className="text-center text-red-600 font-bold text-xl sm:text-2xl border-2 border-red-600 rounded mb-4 py-2">
                CANCELLED
              </div>
            )}

            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6 sm:mb-8 pb-4 border-b border-gray-200">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{shopName}</h1>
                {shopAddress && <p className="text-xs text-gray-500 mt-0.5 max-w-md">{shopAddress}</p>}
                <div className="flex flex-wrap gap-3 text-xs text-gray-600 mt-1">
                  {business?.mobile && <span>Mob: {business.mobile}</span>}
                  {business?.gstin && <span className="font-mono">GSTIN: {business.gstin}</span>}
                </div>
              </div>

              <div className="flex items-start justify-between sm:justify-end gap-4 w-full sm:w-auto">
                <div className="sm:text-right">
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-600">Tax Invoice</p>
                  <p className="text-base font-bold text-gray-800">#{sale.invoiceNumber}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Date: {new Date(sale.invoiceDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </p>
                </div>
                <div className="bg-white border border-gray-200 rounded-md p-2 shadow-sm shrink-0">
                  <QRCodeSVG value={qrValue} size={74} bgColor="#ffffff" fgColor="#111827" />
                </div>
              </div>
            </div>

            {/* Bill To & Doctor Prescribed By */}
            <div className="mb-6 flex flex-col sm:flex-row justify-between items-start gap-4">
              <div>
                <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Patient / Customer</p>
                <p className="font-semibold text-gray-800">{sale.customerName}</p>
                {(sale.customerMobile || sale.customerId?.mobile) && (
                  <p className="text-sm text-gray-600">Mob: {sale.customerMobile || sale.customerId?.mobile}</p>
                )}
                {(sale.customerEmail || sale.customerId?.email) && (
                  <p className="text-sm text-gray-600">Email: {sale.customerEmail || sale.customerId?.email}</p>
                )}
                {sale.customerGstin && <p className="text-sm text-gray-600">GSTIN: {sale.customerGstin}</p>}
              </div>
              {sale.doctorName && (
                <div className="sm:text-right">
                  <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Prescribed By</p>
                  <p className="font-semibold text-gray-800">{sale.doctorName}</p>
                </div>
              )}
            </div>

            {/* Items Table */}
            <div className="overflow-x-auto mb-6 print:overflow-visible">
              <table className="w-full min-w-[540px] border-collapse">
                <thead>
                  <tr className="border-b-2 border-gray-800">
                    <th className="py-2 text-left text-sm">#</th>
                    <th className="py-2 text-left text-sm">Description</th>
                    <th className="py-2 text-center text-sm">HSN</th>
                    <th className="py-2 text-right text-sm">Qty</th>
                    <th className="py-2 text-right text-sm">Rate</th>
                    <th className="py-2 text-right text-sm">Disc%</th>
                    <th className="py-2 text-right text-sm">Tax</th>
                    <th className="py-2 text-right text-sm">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {sale.items.map((item, idx) => (
                    <tr key={idx} className="border-b border-gray-100">
                      <td className="py-2 text-sm text-gray-500">{idx + 1}</td>
                      <td className="py-2">
                        <p className="text-sm font-medium">{item.name}</p>
                        <p className="text-xs text-gray-400">{item.sku}</p>
                      </td>
                      <td className="py-2 text-center text-xs text-gray-500">{item.hsnCode || '-'}</td>
                      <td className="py-2 text-right text-sm">{item.quantity} {item.unit}</td>
                      <td className="py-2 text-right text-sm">₹{item.rate.toFixed(2)}</td>
                      <td className="py-2 text-right text-sm">{item.discount}%</td>
                      <td className="py-2 text-right text-xs text-gray-500">{item.gstRate}%</td>
                      <td className="py-2 text-right text-sm font-medium">₹{item.total.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="flex justify-end">
              <div className="w-full sm:w-64 space-y-1">
                <div className="flex justify-between text-sm"><span className="text-gray-500">Sub Total</span><span>₹{sale.subTotal.toFixed(2)}</span></div>
                {sale.totalDiscount > 0 && <div className="flex justify-between text-sm text-red-500"><span>Discount</span><span>-₹{sale.totalDiscount.toFixed(2)}</span></div>}
                {sale.totalCgst > 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">CGST</span><span>₹{sale.totalCgst.toFixed(2)}</span></div>}
                {sale.totalSgst > 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">SGST</span><span>₹{sale.totalSgst.toFixed(2)}</span></div>}
                {sale.totalIgst > 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">IGST</span><span>₹{sale.totalIgst.toFixed(2)}</span></div>}
                {sale.roundOff !== 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">Round Off</span><span>₹{sale.roundOff.toFixed(2)}</span></div>}
                <div className="flex justify-between font-bold text-lg border-t pt-2"><span>Grand Total</span><span>₹{sale.grandTotal.toFixed(2)}</span></div>
                <div className="flex justify-between text-sm text-green-600"><span>Amount Paid</span><span>₹{sale.amountPaid.toFixed(2)}</span></div>
                {sale.amountDue > 0 && <div className="flex justify-between text-sm text-red-600 font-medium"><span>Amount Due</span><span>₹{sale.amountDue.toFixed(2)}</span></div>}
              </div>
            </div>

            {/* Payment Modes */}
            {sale.payments?.length > 0 && (
              <div className="mt-6 pt-4 border-t">
                <p className="text-xs text-gray-500 font-semibold uppercase mb-2">Payment Details</p>
                <div className="flex flex-wrap gap-2">
                  {sale.payments.map((p, i) => (
                    <span key={i} className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs capitalize">
                      {p.mode}: ₹{p.amount.toFixed(2)}{p.reference ? ` (${p.reference})` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {sale.notes && (
              <div className="mt-4 pt-4 border-t">
                <p className="text-xs text-gray-500 font-semibold uppercase mb-1">Notes</p>
                <p className="text-sm text-gray-600">{sale.notes}</p>
              </div>
            )}

            {business?.termsAndConditions && (
              <div className="mt-4 pt-4 border-t">
                <p className="text-xs text-gray-500 font-semibold uppercase mb-1">Terms & Conditions</p>
                <p className="text-xs text-gray-500">{business.termsAndConditions}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* WhatsApp / Email Share Modal */}
      {shareModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4 print:hidden">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50">
              <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <Share2 className="w-4 h-4 text-blue-600" />
                {shareModal === 'whatsapp' ? 'Share Invoice via WhatsApp' : 'Share Invoice via Email'}
              </h2>
              <button type="button" onClick={() => setShareModal(null)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              {shareModal === 'whatsapp' ? (
                <div>
                  <label className="block text-gray-600 font-medium mb-1">
                    Customer WhatsApp Number (10 digits or with country code)
                  </label>
                  <input
                    type="tel"
                    value={sharePhone}
                    onChange={(e) => setSharePhone(e.target.value)}
                    placeholder="e.g. 9876543210 (leave blank to pick contact in WhatsApp)"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-gray-600 font-medium mb-1">Recipient Email</label>
                    <input
                      type="email"
                      value={shareEmail}
                      onChange={(e) => setShareEmail(e.target.value)}
                      placeholder="customer@example.com"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-600 font-medium mb-1">Email Subject</label>
                    <input
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-gray-600 font-medium mb-1">Message</label>
                <textarea
                  rows={6}
                  value={shareMessage}
                  onChange={(e) => setShareMessage(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg resize-none font-mono text-[11px]"
                />
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleCopyShareText}
                  className="inline-flex items-center gap-1 px-3 py-2 border border-gray-200 rounded-lg text-gray-700 hover:bg-gray-50 font-medium"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy Message
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShareModal(null)}
                    className="px-3.5 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  {shareModal === 'whatsapp' ? (
                    <button
                      type="button"
                      onClick={handleWhatsAppSend}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Open WhatsApp
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleEmailSend}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold"
                    >
                      <Mail className="w-3.5 h-3.5" /> Open Email App
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default InvoiceView;
