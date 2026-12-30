import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import { ArrowLeft, Trash2, Search } from 'lucide-react';

const PurchaseForm = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const fromDocumentId = searchParams.get('fromDocument');
  const isEditMode = Boolean(id);
  const [suppliers, setSuppliers] = useState([]);
  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [loadingPurchase, setLoadingPurchase] = useState(isEditMode);

  // Product search
  const [productSearch, setProductSearch] = useState('');
  const [productResults, setProductResults] = useState([]);
  const [items, setItems] = useState([]);

  // Payment
  const [amountPaid, setAmountPaid] = useState(0);
  const [paymentMode, setPaymentMode] = useState('cash');
  const [submitting, setSubmitting] = useState(false);

  const generateVendorInvoiceNumber = (selectedSupplierId, selectedDate) => {
    const supplier = suppliers.find(s => s._id === selectedSupplierId);
    const supplierCode = supplier?.name?.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || 'SUP';
    const dateCode = (selectedDate || new Date().toISOString().split('T')[0]).replace(/-/g, '');
    return `VIN-${supplierCode}-${dateCode}-${String(Date.now()).slice(-5)}`;
  };

  useEffect(() => {
    const fetchSuppliers = async () => {
      try {
        const res = await api.get('/suppliers', { params: { limit: 100 } });
        setSuppliers(res.data.suppliers || []);
      } catch { }
    };
    fetchSuppliers();
  }, []);

  useEffect(() => {
    if (!id) return;
    const loadPurchase = async () => {
      try {
        const res = await api.get(`/purchases/${id}`);
        const purchase = res.data.purchase;
        if (purchase.status !== 'active') {
          toast.error('Only active purchases can be edited');
          navigate(`/purchases/${id}`);
          return;
        }
        setSupplierId(purchase.supplierId?._id || purchase.supplierId || '');
        setSupplierInvoiceNumber(purchase.supplierInvoiceNumber || '');
        setPurchaseDate(purchase.purchaseDate ? new Date(purchase.purchaseDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
        setAmountPaid(Number(purchase.amountPaid) || 0);
        if (purchase.payments?.[0]?.mode) setPaymentMode(purchase.payments[0].mode);
        setItems((purchase.items || []).map((item) => ({
          productId: item.productId?._id || item.productId,
          name: item.name,
          sku: item.sku,
          quantity: Number(item.quantity) || 1,
          purchasePrice: Number(item.purchasePrice) || 0,
          sellingPrice: Number(item.sellingPrice) || 0,
          mrp: Number(item.mrp) || 0,
          gstRate: Number(item.gstRate) || 0,
          batchNumber: item.batchNumber || '',
          expiryDate: item.expiryDate ? new Date(item.expiryDate).toISOString().split('T')[0] : '',
          discount: Number(item.discount) || 0
        })));
      } catch {
        navigate('/purchases');
      } finally {
        setLoadingPurchase(false);
      }
    };
    loadPurchase();
  }, [id, navigate]);

  useEffect(() => {
    if (!fromDocumentId || isEditMode) return;
    const loadFromDoc = async () => {
      try {
        const res = await api.get(`/documents/${fromDocumentId}`);
        const doc = res.data.document;
        if (doc?.partyId) setSupplierId(doc.partyId);
        const mapped = (doc?.items || [])
          .filter((it) => it.productId)
          .map((it) => ({
            productId: it.productId,
            name: it.name,
            sku: it.sku || '',
            quantity: Number(it.quantity) || 1,
            purchasePrice: Number(it.rate) || 0,
            sellingPrice: 0,
            mrp: 0,
            gstRate: Number(it.gstRate) || 0,
            batchNumber: '',
            expiryDate: '',
            discount: Number(it.discount) || 0
          }));
        if (mapped.length > 0) {
          setItems(mapped);
          toast.success(`Loaded ${mapped.length} item(s) from ${doc.documentNumber}`);
        } else {
          toast('Document items have no linked products. Search and add products below.');
        }
      } catch {
        // Handled by interceptor
      }
    };
    loadFromDoc();
  }, [fromDocumentId, isEditMode]);

  const handleSupplierChange = (selectedSupplierId) => {
    setSupplierId(selectedSupplierId);
    setSupplierInvoiceNumber(
      selectedSupplierId ? generateVendorInvoiceNumber(selectedSupplierId, purchaseDate) : ''
    );
  };

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (productSearch.trim().length < 1) { setProductResults([]); return; }
      try {
        const res = await api.get('/products', { params: { search: productSearch, limit: 10 } });
        setProductResults(res.data.products || []);
      } catch { setProductResults([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [productSearch]);

  const addItem = (prod) => {
    if (items.some(i => i.productId === prod._id)) {
      toast.error('Item already in purchase list');
      return;
    }
    setItems([...items, {
      productId: prod._id,
      name: prod.name,
      sku: prod.sku,
      quantity: 1,
      purchasePrice: prod.purchasePrice || 0,
      sellingPrice: prod.sellingPrice || 0,
      mrp: prod.mrp || 0,
      gstRate: prod.gstRate || 0,
      batchNumber: '',
      expiryDate: '',
      discount: 0
    }]);
    setProductSearch('');
    setProductResults([]);
  };

  const updateItem = (index, field, val) => {
    const updated = [...items];
    updated[index][field] = field === 'quantity' || field === 'purchasePrice' || field === 'gstRate' || field === 'discount'
      ? parseFloat(val) || 0
      : val;
    setItems(updated);
  };

  const removeItem = (index) => {
    setItems(items.filter((_, idx) => idx !== index));
  };

  // Calculations
  const subTotal = items.reduce((s, i) => s + (i.quantity * i.purchasePrice), 0);
  const totalTax = items.reduce((s, i) => {
    const lineSub = i.quantity * i.purchasePrice;
    return s + (lineSub * (i.gstRate / 100));
  }, 0);
  const grandTotal = parseFloat((subTotal + totalTax).toFixed(2));
  const amountDue = Math.max(0, grandTotal - parseFloat(amountPaid || 0));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supplierId) {
      toast.error('Please select a supplier');
      return;
    }
    if (items.length === 0) {
      toast.error('Add at least one item to purchase');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        supplierId,
        supplierInvoiceNumber,
        purchaseDate,
        items,
        payments: parseFloat(amountPaid) > 0 ? [{
          mode: paymentMode,
          amount: parseFloat(amountPaid)
        }] : []
      };

      const res = isEditMode
        ? await api.put(`/purchases/${id}`, payload)
        : await api.post('/purchases', payload);

      if (!isEditMode && fromDocumentId && res.data?.purchase?.purchaseNumber) {
        await api.put(`/documents/${fromDocumentId}/status`, {
          status: 'converted',
          convertedToInvoice: res.data.purchase.purchaseNumber
        }).catch(() => {});
      }

      toast.success(res.message || (isEditMode ? 'Purchase updated successfully' : 'Purchase recorded successfully'));
      navigate(isEditMode ? `/purchases/${id}` : '/purchases');
    } catch {
      // handled
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingPurchase) {
    return <div className="py-16 text-center text-xs text-gray-400">Loading purchase...</div>;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/purchases" className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 font-medium">
          <ArrowLeft className="w-4 h-4" /> Back to Purchases
        </Link>
        <h1 className="text-xl font-bold text-gray-900">
          {isEditMode ? 'Edit Inward Purchase' : 'Record Inward Purchase'}
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Supplier & Invoice Header */}
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block text-gray-600 font-medium mb-1">Select Supplier *</label>
            <select
              required
              disabled={isEditMode}
              value={supplierId}
              onChange={e => handleSupplierChange(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100"
            >
              <option value="">-- Choose Vendor --</option>
              {suppliers.map(s => (
                <option key={s._id} value={s._id}>{s.name} ({s.companyName || 'Vendor'})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-gray-600 font-medium mb-1">Vendor Invoice #</label>
            <input
              type="text"
              placeholder="e.g. BILL-9821"
              value={supplierInvoiceNumber}
              onChange={e => setSupplierInvoiceNumber(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-gray-600 font-medium mb-1">Purchase Date</label>
            <input
              type="date"
              value={purchaseDate}
              onChange={e => setPurchaseDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Product Search */}
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm relative">
          <label className="block text-xs text-gray-600 font-medium mb-1">Search & Add Products</label>
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={productSearch}
              onChange={e => setProductSearch(e.target.value)}
              placeholder="Type product name, SKU or barcode to add..."
              className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {productResults.length > 0 && (
            <div className="absolute top-full left-4 right-4 z-30 bg-white border border-gray-200 rounded-xl shadow-xl mt-1 max-h-56 overflow-y-auto">
              {productResults.map(p => (
                <button
                  type="button"
                  key={p._id}
                  onClick={() => addItem(p)}
                  className="w-full px-4 py-2.5 hover:bg-blue-50 text-left border-b last:border-0 flex justify-between items-center text-xs"
                >
                  <div>
                    <p className="font-semibold text-gray-800">{p.name}</p>
                    <p className="text-gray-400 text-[10px]">SKU: {p.sku} | Stock: {p.currentStock}</p>
                  </div>
                  <span className="font-bold text-blue-600">Buy: ₹{p.purchasePrice}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Items Table */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-500 border-b border-gray-100 uppercase">
                <tr>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-2">Batch #</th>
                  <th className="py-2.5 px-2">Expiry</th>
                  <th className="py-2.5 px-2 w-20">Qty</th>
                  <th className="py-2.5 px-2 w-24">Buy Price</th>
                  <th className="py-2.5 px-2 w-16">GST%</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 px-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {items.length > 0 ? (
                  items.map((it, idx) => (
                    <tr key={idx} className="hover:bg-gray-50/50">
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-gray-800">{it.name}</p>
                        <p className="text-[10px] text-gray-400">{it.sku}</p>
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          placeholder="Batch"
                          value={it.batchNumber}
                          onChange={e => updateItem(idx, 'batchNumber', e.target.value)}
                          className="w-20 px-2 py-1 border border-gray-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="date"
                          value={it.expiryDate}
                          onChange={e => updateItem(idx, 'expiryDate', e.target.value)}
                          className="w-28 px-2 py-1 border border-gray-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          min="1"
                          value={it.quantity}
                          onChange={e => updateItem(idx, 'quantity', e.target.value)}
                          className="w-16 px-2 py-1 border border-gray-200 rounded text-xs text-center font-bold"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          step="0.01"
                          value={it.purchasePrice}
                          onChange={e => updateItem(idx, 'purchasePrice', e.target.value)}
                          className="w-20 px-2 py-1 border border-gray-200 rounded text-xs text-right font-medium"
                        />
                      </td>
                      <td className="py-2.5 px-2">
                        <input
                          type="number"
                          value={it.gstRate}
                          onChange={e => updateItem(idx, 'gstRate', e.target.value)}
                          className="w-14 px-2 py-1 border border-gray-200 rounded text-xs text-center"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-gray-900">
                        ₹{(it.quantity * it.purchasePrice * (1 + it.gstRate / 100)).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        <button type="button" onClick={() => removeItem(idx)} className="text-red-400 hover:text-red-600">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-gray-400">
                      No items added yet. Search above to add products.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals and Immediate Payment */}
        <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
          {/* Payment Details */}
          <div className="space-y-3">
            <h3 className="font-bold text-gray-800 uppercase tracking-wider text-[11px]">Payment Recorded Now</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-gray-500 mb-1">Payment Mode</label>
                <select
                  value={paymentMode}
                  onChange={e => setPaymentMode(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                >
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank">Bank Transfer</option>
                  <option value="card">Card</option>
                </select>
              </div>
              <div>
                <label className="block text-gray-500 mb-1">Amount Paid Now (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  disabled={isEditMode}
                  value={amountPaid}
                  onChange={e => setAmountPaid(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-right font-bold disabled:bg-gray-100"
                />
              </div>
            </div>
            {amountDue > 0 && (
              <p className="text-rose-600 font-medium">
                Remaining ₹{amountDue.toFixed(2)} will be added to Supplier's Payable Account.
              </p>
            )}
          </div>

          {/* Invoice Summary */}
          <div className="space-y-1.5 text-right flex flex-col justify-end">
            <div className="flex justify-between text-gray-500">
              <span>Sub Total</span><span>₹{subTotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-gray-500">
              <span>Total Tax (GST)</span><span>₹{totalTax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between font-bold text-base text-gray-900 pt-2 border-t border-gray-100">
              <span>Grand Total</span><span>₹{grandTotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-rose-600 font-bold">
              <span>Amount Due (Payable)</span><span>₹{amountDue.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Submit */}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <Link to="/purchases" className="px-5 py-2.5 border border-gray-200 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-50">
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting || items.length === 0}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm disabled:opacity-50"
          >
            {submitting
              ? (isEditMode ? 'Updating Purchase...' : 'Recording Purchase...')
              : (isEditMode ? 'Update Purchase ✓' : 'Complete Inward Purchase ✓')}
          </button>
        </div>
      </form>
    </div>
  );
};
export default PurchaseForm;