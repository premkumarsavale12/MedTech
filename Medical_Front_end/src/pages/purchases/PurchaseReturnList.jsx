import React, { useCallback, useEffect, useState } from 'react';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import { RotateCcw, X } from 'lucide-react';

const PurchaseReturnList = () => {
  const [returns, setReturns] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [purchaseId, setPurchaseId] = useState('');
  const [items, setItems] = useState([]);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchReturns = useCallback(async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const res = await api.get('/purchases/returns', { params: { page, limit: 15 } });
      setReturns(res.data.returns || []);
      setTotalPages(res.data.totalPages || 1);
    } catch {
      setReturns([]);
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => { fetchReturns(); }, [fetchReturns]);

  const openCreateModal = async () => {
    try {
      const res = await api.get('/purchases', { params: { page: 1, limit: 100 } });
      setPurchases((res.data.purchases || []).filter(p => p.status !== 'cancelled'));
      setPurchaseId('');
      setItems([]);
      setReason('');
      setShowModal(true);
    } catch {
      toast.error('Could not load purchases');
    }
  };

  const selectPurchase = (id) => {
    setPurchaseId(id);
    const purchase = purchases.find(p => p._id === id);
    setItems((purchase?.items || []).map((item, index) => ({
      ...item,
      rowId: `${item.productId}-${index}`,
      selected: false,
      returnQuantity: 1
    })));
  };

  const updateItem = (index, changes) => {
    setItems(current => current.map((item, itemIndex) => (
      itemIndex === index ? { ...item, ...changes } : item
    )));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const selected = items.filter(item => item.selected && Number(item.returnQuantity) > 0);
    if (!purchaseId) {
      toast.error('Select a purchase to return');
      return;
    }
    if (!selected.length) {
      toast.error('Select at least one item to return');
      return;
    }

    const purchase = purchases.find(p => p._id === purchaseId);
    setSubmitting(true);
    try {
      const res = await api.post('/purchases/returns', {
        purchaseId,
        supplierId: purchase.supplierId?._id || purchase.supplierId,
        items: selected.map(item => ({
          productId: item.productId?._id || item.productId,
          quantity: Number(item.returnQuantity),
          purchasePrice: Number(item.purchasePrice),
          gstRate: Number(item.gstRate) || 0
        })),
        reason
      });
      toast.success(res.message || 'Purchase return processed');
      setShowModal(false);
      fetchReturns(true);
    } catch {
      // The API reports validation and inventory errors.
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { header: 'Return #', cell: row => <span className="font-mono font-semibold text-blue-600">{row.returnNumber}</span> },
    { header: 'Date', cell: row => new Date(row.returnDate || row.createdAt).toLocaleDateString('en-IN') },
    { header: 'Purchase #', cell: row => row.purchaseNumber || '-' },
    { header: 'Supplier', cell: row => row.supplierName || '-' },
    { header: 'Credit (₹)', cell: row => <span className="font-bold">₹{Number(row.grandTotal || 0).toFixed(2)}</span> },
    { header: 'Reason', cell: row => <span className="text-xs text-gray-500">{row.reason || '-'}</span> }
  ];

  const selectedPurchase = purchases.find(p => p._id === purchaseId);
  const selectedTotal = items.reduce((sum, item) => (
    sum + (item.selected ? Number(item.returnQuantity || 0) * Number(item.purchasePrice || 0) : 0)
  ), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Purchase Returns</h1>
          <p className="text-xs text-gray-500 mt-0.5">Return purchased stock and adjust supplier payables</p>
        </div>
        <button onClick={openCreateModal} className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm">
          <RotateCcw className="w-3.5 h-3.5" /> Create Purchase Return
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400">Loading purchase returns...</div>
      ) : (
        <Table columns={columns} data={returns} />
      )}
      {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={nextPage => { setLoading(true); setPage(nextPage); }} />}

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b bg-gray-50 shrink-0">
              <h2 className="text-sm font-bold text-gray-900">Create Purchase Return</h2>
              <button type="button" onClick={() => setShowModal(false)} aria-label="Close"><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div>
                <label className="block text-gray-600 font-medium mb-1">Purchase to return</label>
                <select value={purchaseId} onChange={event => selectPurchase(event.target.value)} required className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white">
                  <option value="">Select a purchase invoice</option>
                  {purchases.map(purchase => (
                    <option key={purchase._id} value={purchase._id}>
                      {purchase.purchaseNumber} — {purchase.supplierName} — {new Date(purchase.purchaseDate).toLocaleDateString('en-IN')}
                    </option>
                  ))}
                </select>
              </div>

              {selectedPurchase && (
                <>
                  <div className="rounded-lg bg-blue-50 p-3 text-blue-900">
                    <span className="font-semibold">{selectedPurchase.purchaseNumber} · {selectedPurchase.supplierName}</span>
                    <span className="block text-[11px] mt-1">Return quantities are checked against the original invoice and current stock.</span>
                  </div>
                  <div className="space-y-2">
                    {items.map((item, index) => (
                      <div key={item.rowId} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 border border-gray-100 rounded-lg p-2.5">
                        <label className="flex items-start gap-2 min-w-0">
                          <input type="checkbox" checked={item.selected} onChange={event => updateItem(index, { selected: event.target.checked })} />
                          <span className="min-w-0">
                            <span className="block font-medium text-gray-800 truncate">{item.name}</span>
                            <span className="text-[10px] text-gray-400">Purchased {item.quantity} · ₹{Number(item.purchasePrice || 0).toFixed(2)} each</span>
                          </span>
                        </label>
                        <div className="flex items-center justify-between sm:justify-end gap-2 pl-6 sm:pl-0 shrink-0">
                          <span className="text-gray-500">Qty</span>
                          <input
                            type="number"
                            min="1"
                            max={item.quantity}
                            value={item.returnQuantity}
                            onChange={event => updateItem(index, { returnQuantity: event.target.value })}
                            disabled={!item.selected}
                            className="w-20 px-2 py-1 border border-gray-200 rounded text-right disabled:bg-gray-50"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div>
                    <label className="block text-gray-600 font-medium mb-1">Reason</label>
                    <input value={reason} onChange={event => setReason(event.target.value)} placeholder="Optional reason for return" className="w-full px-3 py-2 border border-gray-200 rounded-lg" />
                  </div>
                  <div className="flex justify-between border-t pt-3 font-semibold">
                    <span>Return value (before tax)</span><span>₹{selectedTotal.toFixed(2)}</span>
                  </div>
                </>
              )}
              <div className="pt-3 border-t flex justify-end gap-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600">Cancel</button>
                <button type="submit" disabled={submitting || !selectedPurchase} className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold disabled:opacity-50">
                  {submitting ? 'Processing...' : 'Confirm Return'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PurchaseReturnList;
