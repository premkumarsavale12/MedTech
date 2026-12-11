import React, { useEffect, useState } from 'react';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import { RotateCcw, X } from 'lucide-react';

const SalesReturnList = () => {
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Return modal
  const [showModal, setShowModal] = useState(false);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceData, setInvoiceData] = useState(null);
  const [returnItems, setReturnItems] = useState([]);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchReturns = async () => {
    try {
      setLoading(true);
      const res = await api.get('/sales/returns', { params: { page, limit: 15 } });
      setReturns(res.data.returns || []);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReturns();
  }, [page]);

  const searchInvoice = async () => {
    if (!invoiceNumber.trim()) return;
    try {
      const res = await api.get('/sales', { params: { search: invoiceNumber.trim(), limit: 1 } });
      const sale = res.data.sales?.[0];
      if (!sale) {
        toast.error('Invoice not found');
        return;
      }
      setInvoiceData(sale);
      setReturnItems(sale.items.map(i => ({
        productId: i.productId,
        name: i.name,
        sku: i.sku,
        originalQty: i.quantity,
        quantity: 1,
        rate: i.rate,
        gstRate: i.gstRate || 0,
        selected: true
      })));
    } catch {
      toast.error('Could not fetch invoice details');
    }
  };

  const handleProcessReturn = async (e) => {
    e.preventDefault();
    const selected = returnItems.filter(i => i.selected && i.quantity > 0);
    if (selected.length === 0) {
      toast.error('Select at least one item to return');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        saleId: invoiceData?._id,
        invoiceNumber: invoiceData?.invoiceNumber,
        customerId: invoiceData?.customerId?._id || invoiceData?.customerId,
        customerName: invoiceData?.customerName,
        items: selected.map(s => ({
          productId: s.productId,
          quantity: s.quantity,
          rate: s.rate,
          gstRate: s.gstRate
        })),
        reason
      };

      const res = await api.post('/sales/returns', payload);
      toast.success(res.message || 'Sales Return processed and stock restored');
      setShowModal(false);
      setInvoiceNumber('');
      setInvoiceData(null);
      setReturnItems([]);
      fetchReturns();
    } catch (err) { } finally { setSubmitting(false); }
  };

  const columns = [
    { header: 'Return #', cell: r => <span className="font-mono font-semibold text-blue-600">{r.returnNumber}</span> },
    { header: 'Date', cell: r => new Date(r.returnDate || r.createdAt).toLocaleDateString('en-IN') },
    { header: 'Invoice Ref', cell: r => r.invoiceNumber || '-' },
    { header: 'Customer', cell: r => r.customerName || 'Walk-in Customer' },
    { header: 'Refund / Credit (₹)', cell: r => <span className="font-bold text-gray-900">₹{r.grandTotal?.toFixed(2)}</span> },
    { header: 'Reason', cell: r => <span className="text-gray-500 text-xs">{r.reason || 'Customer Return'}</span> }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Sales Returns & Credit Notes</h1>
          <p className="text-xs text-gray-500 mt-0.5">Process customer returns, restore stock, and credit customer balances</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Process Sales Return
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400">Loading sales returns...</div>
      ) : (
        <Table columns={columns} data={returns} />
      )}

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      {/* Return Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 shrink-0">
              <h2 className="text-sm font-bold text-gray-900">Create Sales Return</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>

            <form onSubmit={handleProcessReturn} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div>
                <label className="block text-gray-600 font-medium mb-1">Invoice Number to Return</label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={invoiceNumber}
                    onChange={e => setInvoiceNumber(e.target.value)}
                    placeholder="e.g. INV-1"
                    className="flex-1 px-3 py-2 border border-gray-200 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={searchInvoice}
                    className="px-4 py-2 bg-gray-900 text-white rounded-lg font-semibold hover:bg-black"
                  >
                    Fetch Bill
                  </button>
                </div>
              </div>

              {invoiceData && (
                <div className="space-y-3">
                  <div className="p-3 bg-blue-50 rounded-xl flex justify-between items-center text-blue-900">
                    <div>
                      <p className="font-bold">{invoiceData.invoiceNumber} — {invoiceData.customerName}</p>
                      <p className="text-[11px] text-blue-700">Total Billed: ₹{invoiceData.grandTotal}</p>
                    </div>
                  </div>

                  <p className="font-semibold text-gray-700">Select items to return & restore to stock:</p>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {returnItems.map((item, idx) => (
                      <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 border border-gray-100 rounded-lg">
                        <label className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={e => {
                              const copy = [...returnItems];
                              copy[idx].selected = e.target.checked;
                              setReturnItems(copy);
                            }}
                          />
                          <span className="font-medium text-gray-800 truncate">{item.name}</span>
                        </label>
                        <div className="flex items-center justify-between sm:justify-end gap-2 pl-6 sm:pl-0">
                          <span className="text-gray-400">Qty:</span>
                          <input
                            type="number"
                            min="1"
                            max={item.originalQty}
                            value={item.quantity}
                            onChange={e => {
                              const copy = [...returnItems];
                              copy[idx].quantity = parseInt(e.target.value) || 1;
                              setReturnItems(copy);
                            }}
                            className="w-14 px-2 py-0.5 border border-gray-200 rounded text-center"
                          />
                          <span className="font-bold text-gray-900">₹{(item.quantity * item.rate).toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="block text-gray-600 font-medium mb-1">Reason for Return</label>
                    <input
                      type="text"
                      value={reason}
                      onChange={e => setReason(e.target.value)}
                      placeholder="e.g. Expired product, damaged batch, customer changed mind"
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                    />
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-gray-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !invoiceData}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Processing...' : 'Confirm Return & Restore Stock ✓'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default SalesReturnList;