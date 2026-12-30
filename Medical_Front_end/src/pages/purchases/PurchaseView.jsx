import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, ArrowLeft, Pencil, XCircle } from 'lucide-react';

const PurchaseView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const printRef = useRef();
  const [purchase, setPurchase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    const fetchPurchase = async () => {
      try {
        const res = await api.get(`/purchases/${id}`);
        setPurchase(res.data.purchase);
      } catch {
        navigate('/purchases');
      } finally {
        setLoading(false);
      }
    };

    fetchPurchase();
  }, [id, navigate]);

  const handlePrint = () => window.print();

  const handleCancel = async () => {
    if (!window.confirm(`Cancel purchase ${purchase?.purchaseNumber}? This will reverse stock and supplier balance.`)) return;
    setCancelling(true);
    try {
      const res = await api.put(`/purchases/${id}/cancel`);
      toast.success(res.message || 'Purchase cancelled');
      setPurchase(res.data.purchase);
    } catch {
      // Handled by interceptor
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <div className="py-20 text-center text-gray-400">Loading purchase invoice...</div>;
  if (!purchase) return null;

  const isCancelled = purchase.status === 'cancelled';
  const qrValue = purchase.signedQRCode || `${window.location.origin}/purchases/${purchase._id}`;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3 print:hidden">
        <Link to="/purchases" className="flex items-center text-gray-600 hover:text-gray-800 text-sm">
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to Purchases
        </Link>
        <div className="flex flex-wrap gap-2">
          {!isCancelled && (
            <>
              <Link
                to={`/purchases/${id}/edit`}
                className="flex items-center px-3 py-2 border border-amber-300 text-amber-700 rounded-md hover:bg-amber-50 text-sm"
              >
                <Pencil className="w-4 h-4 mr-1" /> Edit
              </Link>
              <button
                type="button"
                onClick={handleCancel}
                disabled={cancelling}
                className="flex items-center px-3 py-2 border border-red-300 text-red-600 rounded-md hover:bg-red-50 text-sm disabled:opacity-50"
              >
                <XCircle className="w-4 h-4 mr-1" /> {cancelling ? 'Cancelling...' : 'Cancel'}
              </button>
            </>
          )}
          <button onClick={handlePrint}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm">
            <Printer className="w-4 h-4 mr-2" /> Print
          </button>
        </div>
      </div>

      <div ref={printRef} className={`bg-white rounded-lg shadow-sm border p-4 sm:p-8 ${isCancelled ? 'opacity-65' : ''}`}>
        {isCancelled && (
          <div className="text-center text-red-600 font-bold text-xl border-2 border-red-600 rounded mb-4 py-1.5">
            CANCELLED
          </div>
        )}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-2 mb-6 sm:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-800">PURCHASE INVOICE</h1>
            <p className="text-gray-500 text-sm mt-1">#{purchase.purchaseNumber}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-sm text-gray-500">Date: {new Date(purchase.purchaseDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
          </div>
        </div>

        <div className="mb-6 flex flex-col sm:flex-row justify-between items-start gap-4">
          <div>
            <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Supplier</p>
            <p className="font-semibold text-gray-800">{purchase.supplierName}</p>
            {purchase.supplierGstin && <p className="text-sm text-gray-600">GSTIN: {purchase.supplierGstin}</p>}
            {purchase.supplierInvoiceNumber && <p className="text-sm text-gray-600">Vendor Bill: {purchase.supplierInvoiceNumber}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-gray-500 uppercase font-semibold mb-1">Payment Status</p>
            <p className="font-semibold text-gray-800 capitalize">{purchase.paymentStatus}</p>
          </div>
        </div>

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
            {purchase.items.map((item, idx) => (
              <tr key={idx} className="border-b border-gray-100">
                <td className="py-2 text-sm text-gray-500">{idx + 1}</td>
                <td className="py-2">
                  <p className="text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-gray-400">{item.sku}</p>
                </td>
                <td className="py-2 text-center text-xs text-gray-500">{item.hsnCode || '-'}</td>
                <td className="py-2 text-right text-sm">{item.quantity} {item.unit}</td>
                <td className="py-2 text-right text-sm">₹{Number(item.purchasePrice || 0).toFixed(2)}</td>
                <td className="py-2 text-right text-sm">{item.discount || 0}%</td>
                <td className="py-2 text-right text-xs text-gray-500">{item.gstRate || 0}%</td>
                <td className="py-2 text-right text-sm font-medium">₹{Number(item.total || 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>

        <div className="flex justify-end">
          <div className="w-full sm:w-64 space-y-1">
            <div className="flex justify-between text-sm"><span className="text-gray-500">Sub Total</span><span>₹{Number(purchase.subTotal || 0).toFixed(2)}</span></div>
            {purchase.totalDiscount > 0 && <div className="flex justify-between text-sm text-red-500"><span>Discount</span><span>-₹{Number(purchase.totalDiscount || 0).toFixed(2)}</span></div>}
            {purchase.totalCgst > 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">CGST</span><span>₹{Number(purchase.totalCgst || 0).toFixed(2)}</span></div>}
            {purchase.totalSgst > 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">SGST</span><span>₹{Number(purchase.totalSgst || 0).toFixed(2)}</span></div>}
            {purchase.totalIgst > 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">IGST</span><span>₹{Number(purchase.totalIgst || 0).toFixed(2)}</span></div>}
            {purchase.roundOff !== 0 && <div className="flex justify-between text-sm"><span className="text-gray-500">Round Off</span><span>₹{Number(purchase.roundOff || 0).toFixed(2)}</span></div>}
            <div className="flex justify-between font-bold text-lg border-t pt-2"><span>Grand Total</span><span>₹{Number(purchase.grandTotal || 0).toFixed(2)}</span></div>
            <div className="flex justify-between text-sm text-green-600"><span>Amount Paid</span><span>₹{Number(purchase.amountPaid || 0).toFixed(2)}</span></div>
            {purchase.amountDue > 0 && <div className="flex justify-between text-sm text-red-600 font-medium"><span>Amount Due</span><span>₹{Number(purchase.amountDue || 0).toFixed(2)}</span></div>}
          </div>
        </div>

        {purchase.notes && (
          <div className="mt-4 pt-4 border-t">
            <p className="text-xs text-gray-500 font-semibold uppercase mb-1">Notes</p>
            <p className="text-sm text-gray-600">{purchase.notes}</p>
          </div>
        )}

        <div className="mt-8 pt-6 border-t flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-4">
          <div className="sm:text-right text-[11px] text-gray-500">
            <p className="font-semibold uppercase tracking-wide text-gray-700">Scan to view bill</p>
            <p className="mt-1">Purchase: {purchase.purchaseNumber}</p>
          </div>
          <div className="bg-white border border-gray-200 rounded-md p-2 shadow-sm">
            <QRCodeSVG value={qrValue} size={110} bgColor="#ffffff" fgColor="#111827" />
          </div>
        </div>
      </div>
    </div>
  );
};
export default PurchaseView;