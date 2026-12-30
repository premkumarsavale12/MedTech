import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from '../../utils/axios';
import toast from 'react-hot-toast';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import { SlidersHorizontal, X, IndianRupee } from 'lucide-react';

const StockHistory = () => {
  const { id } = useParams();
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalValuation, setTotalValuation] = useState(null);

  // Manual Adjustment modal
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [products, setProducts] = useState([]);
  const [godowns, setGodowns] = useState([]);
  const [adjustForm, setAdjustForm] = useState({
    productId: id || '',
    godownId: '',
    type: 'ADJUSTMENT_ADD',
    quantity: '',
    notes: ''
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      const res = await axios.get('/inventory/history', {
        params: { productId: id, page, limit: 15 }
      });
      setMovements(res.data.movements || []);
      setTotalPages(res.data.totalPages || 1);
    } catch {
      setMovements([]);
    } finally {
      setLoading(false);
    }
  }, [id, page]);

  const fetchValuation = useCallback(async () => {
    try {
      const res = await axios.get('/inventory/valuation');
      setTotalValuation(Number(res.data?.totalValuation || 0));
    } catch {
      setTotalValuation(null);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
    fetchValuation();
  }, [fetchHistory, fetchValuation]);

  useEffect(() => {
    if (!showAdjustModal) return;
    Promise.all([
      axios.get('/products', { params: { limit: 200 } }),
      axios.get('/inventory/godowns')
    ])
      .then(([prodRes, godownRes]) => {
        setProducts(prodRes.data?.products || []);
        setGodowns(godownRes.data?.godowns || []);
      })
      .catch(() => {});
  }, [showAdjustModal]);

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    const qty = Number(adjustForm.quantity);
    if (!adjustForm.productId) {
      toast.error('Please select a product');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      toast.error('Quantity must be greater than 0');
      return;
    }

    setSubmitting(true);
    try {
      const res = await axios.post('/inventory/adjust', {
        productId: adjustForm.productId,
        godownId: adjustForm.godownId || undefined,
        type: adjustForm.type,
        quantity: qty,
        notes: adjustForm.notes.trim() || 'Manual adjustment'
      });
      toast.success(res.message || 'Stock adjusted successfully');
      setShowAdjustModal(false);
      setAdjustForm({
        productId: id || '',
        godownId: '',
        type: 'ADJUSTMENT_ADD',
        quantity: '',
        notes: ''
      });
      fetchHistory();
      fetchValuation();
    } catch {
      // Handled by axios interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      header: 'Medicine Name',
      cell: (row) => {
        const product = row.productId;
        if (!product) return '-';
        return (
          <div className="flex flex-col">
            <span className="font-medium text-gray-800">{product.name || '-'}</span>
            {product.sku && <span className="text-xs text-gray-500">SKU: {product.sku}</span>}
          </div>
        );
      }
    },
    { header: 'Date', cell: (row) => new Date(row.createdAt).toLocaleString() },
    {
      header: 'Type', cell: (row) => {
        let color = 'text-gray-600';
        if (['IN', 'OPENING', 'ADJUSTMENT_ADD', 'RETURN'].includes(row.type)) color = 'text-green-600';
        if (['OUT', 'SALE', 'ADJUSTMENT_SUBTRACT', 'PURCHASE_RETURN'].includes(row.type)) color = 'text-red-600';
        return <span className={`font-semibold ${color}`}>{row.type}</span>;
      }
    },
    { header: 'Quantity', cell: (row) => row.quantity },
    { header: 'Before', cell: (row) => row.previousStock },
    { header: 'After', cell: (row) => row.newStock },
    { header: 'Notes', cell: (row) => row.notes || '-' },
    { header: 'User', cell: (row) => row.performedBy?.name || '-' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Stock Movement History</h1>
          {totalValuation !== null && (
            <p className="text-xs text-gray-500 mt-1 inline-flex items-center gap-1">
              <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
              Total Purchase Valuation:{' '}
              <span className="font-bold text-emerald-700">
                ₹{totalValuation.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setAdjustForm((prev) => ({ ...prev, productId: id || '' }));
              setShowAdjustModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Adjust Stock
          </button>
          <Link to="/inventory/products" className="text-sm text-blue-600 hover:text-blue-800 font-medium">
            Back to Products
          </Link>
        </div>
      </div>

      <div className="bg-white shadow-sm border border-gray-100 rounded-lg">
        {loading ? (
          <div className="p-10 text-center text-gray-500">Loading history...</div>
        ) : (
          <Table columns={columns} data={movements} />
        )}
      </div>

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      {showAdjustModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-gray-100 bg-gray-50">
              <h2 className="text-sm font-bold text-gray-900">Manual Stock Adjustment</h2>
              <button type="button" onClick={() => setShowAdjustModal(false)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleAdjustSubmit} className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block text-gray-600 font-medium mb-1">Product *</label>
                <select
                  required
                  value={adjustForm.productId}
                  onChange={(e) => setAdjustForm({ ...adjustForm, productId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                >
                  <option value="">-- Select Product --</option>
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} (Stock: {p.currentStock})
                    </option>
                  ))}
                </select>
              </div>

              {godowns.length > 0 && (
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Godown / Location (Optional)</label>
                  <select
                    value={adjustForm.godownId}
                    onChange={(e) => setAdjustForm({ ...adjustForm, godownId: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="">-- Auto / Default Location --</option>
                    {godowns.map((g) => (
                      <option key={g._id} value={g._id}>{g.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Adjustment Type *</label>
                  <select
                    value={adjustForm.type}
                    onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="ADJUSTMENT_ADD">Add Stock (+)</option>
                    <option value="ADJUSTMENT_SUBTRACT">Reduce Stock (-)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Quantity *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={adjustForm.quantity}
                    onChange={(e) => setAdjustForm({ ...adjustForm, quantity: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-600 font-medium mb-1">Reason / Notes</label>
                <input
                  type="text"
                  value={adjustForm.notes}
                  onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
                  placeholder="e.g. Damaged stock write-off or physical audit correction"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-gray-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdjustModal(false)}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Applying...' : 'Apply Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default StockHistory;
