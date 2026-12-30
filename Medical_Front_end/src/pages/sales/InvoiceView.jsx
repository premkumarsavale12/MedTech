import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import api from '../../utils/axios';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, ArrowLeft, XCircle, Pencil } from 'lucide-react';

const InvoiceView = ({ publicView = false }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const printRef = useRef();
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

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
      } catch { navigate('/sales'); }
      finally { setLoading(false); }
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
    } catch { } finally { setCancelling(false); }
  };

  if (loading) return <div className="py-20 text-center text-gray-400">Loading invoice...</div>;
  if (!sale) return null;

  const isCancelled = sale.status === 'cancelled';
  const tenantDatabaseName = publicView
    ? new URLSearchParams(location.search).get('tenant')
    : user?.tenantDatabaseName;
  const qrValue = `${window.location.origin}/public/sales/${sale._id}${tenantDatabaseName ? `?tenant=${encodeURIComponent(tenantDatabaseName)}` : ''}`;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {!publicView && <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 print:hidden">
        <Link to="/sales" className="flex items-center text-gray-600 hover:text-gray-800 text-sm">
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to Sales
        </Link>
        <div className="flex flex-wrap gap-2">
          {!isCancelled && (
            <Link to={`/sales/${id}/edit`} className="flex items-center px-3 py-2 border border-amber-300 text-amber-700 rounded-md hover:bg-amber-50 text-sm">
              <Pencil className="w-4 h-4 mr-1" /> Edit Invoice
            </Link>
          )}
          {!isCancelled && (
            <button onClick={handleCancel} disabled={cancelling}
              className="flex items-center px-3 py-2 border border-red-300 text-red-600 rounded-md hover:bg-red-50 text-sm">
              <XCircle className="w-4 h-4 mr-1" /> Cancel Invoice
            </button>
          )}
          <button onClick={handlePrint}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm">
            <Printer className="w-4 h-4 mr-2" /> Print
          </button>
        </div>
      </div>}

      {/* Invoice Body */}
      <div ref={printRef} className={`bg-white rounded-lg shadow-sm border p-4 sm:p-8 ${isCancelled ? 'opacity-60' : ''}`}>
        {isCancelled && (
          <div className="text-center text-red-600 font-bold text-xl sm:text-2xl border-2 border-red-600 rounded mb-4 py-2">
            CANCELLED
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6 sm:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-800">TAX INVOICE</h1>
            <p className="text-gray-500 text-sm mt-1">#{sale.invoiceNumber}</p>
          </div>

          <div className="flex items-start justify-between sm:justify-end gap-4 w-full sm:w-auto">
            <div className="sm:text-right">
              <p className="text-sm text-gray-500">Date: {new Date(sale.invoiceDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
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
            {sale.customerGstin && <p className="text-sm text-gray-600">GSTIN: {sale.customerGstin}</p>}
          </div>
          {sale.doctorName && (
            <div className="sm:text-right">
              <p className="text-xs text-gray-500 uppercase font-semibold mb-1"></p>
              <p className="font-semibold text-gray-800"> {sale.doctorName}</p>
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

      </div>
    </div>
  );
};
export default InvoiceView;