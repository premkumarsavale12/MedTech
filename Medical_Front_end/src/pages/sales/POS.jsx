import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import { Search, X, Plus, Minus, Trash2, ShoppingCart, User, Tag, Printer, Phone } from 'lucide-react';

// ─── Cart Item Row ──────────────────────────────────────────────────────────
const CartItem = ({ item, onQtyChange, onRateChange, onDiscountChange, onRemove }) => (
  <tr className="border-b border-gray-100">
    <td className="py-2 px-3">
      <p className="font-medium text-gray-800 text-sm">{item.name}</p>
      <p className="text-xs text-gray-400">{item.sku}</p>
    </td>
    <td className="py-2 px-2">
      <div className="flex items-center space-x-1">
        <button onClick={() => onQtyChange(item.productId, item.quantity - 1)} className="w-6 h-6 rounded bg-gray-100 hover:bg-gray-200 flex items-center justify-center"><Minus className="w-3 h-3" /></button>
        <input
          type="number"
          min="1"
          value={item.quantity}
          onChange={e => onQtyChange(item.productId, parseInt(e.target.value) || 1)}
          className="w-14 text-center border border-gray-200 rounded text-sm py-0.5"
        />
        <button onClick={() => onQtyChange(item.productId, item.quantity + 1)} className="w-6 h-6 rounded bg-gray-100 hover:bg-gray-200 flex items-center justify-center"><Plus className="w-3 h-3" /></button>
      </div>
    </td>
    <td className="py-2 px-2">
      <input
        type="number"
        step="0.01"
        value={item.rate}
        onChange={e => onRateChange(item.productId, parseFloat(e.target.value) || 0)}
        className="w-20 border border-gray-200 rounded text-sm py-0.5 px-2 text-right"
      />
    </td>
    <td className="py-2 px-2">
      <div className="flex items-center">
        <input
          type="number"
          min="0"
          max="100"
          value={item.discount}
          onChange={e => onDiscountChange(item.productId, parseFloat(e.target.value) || 0)}
          className="w-14 border border-gray-200 rounded text-sm py-0.5 px-2 text-right"
        />
        <span className="text-xs text-gray-400 ml-1">%</span>
      </div>
    </td>
    <td className="py-2 px-3 text-right font-medium text-gray-800 text-sm">
      ₹{item.total.toFixed(2)}
    </td>
    <td className="py-2 px-2">
      <button onClick={() => onRemove(item.productId)} className="text-red-400 hover:text-red-600">
        <Trash2 className="w-4 h-4" />
      </button>
    </td>
  </tr>
);

// ─── Payment Modal ──────────────────────────────────────────────────────────
const PaymentModal = ({ total, onConfirm, onClose }) => {
  const [payments, setPayments] = useState([{ mode: 'cash', amount: total, reference: '' }]);
  const amountPaid = payments.reduce((s, p) => s + (parseFloat(p.amount) || 0), 0);
  const balance = amountPaid - total;

  const addPaymentRow = () => setPayments([...payments, { mode: 'cash', amount: 0, reference: '' }]);
  const updatePayment = (i, field, val) => {
    const updated = [...payments];
    updated[i][field] = field === 'amount' ? (parseFloat(val) || 0) : val;
    setPayments(updated);
  };
  const removePayment = (i) => setPayments(payments.filter((_, idx) => idx !== i));

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-lg font-bold text-gray-800">Collect Payment</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-500" /></button>
        </div>
        <div className="p-4 space-y-3">
          <div className="bg-blue-50 rounded-lg p-3 flex justify-between">
            <span className="text-blue-700 font-medium">Grand Total</span>
            <span className="text-blue-700 font-bold text-lg">₹{total.toFixed(2)}</span>
          </div>

          {payments.map((p, i) => (
            <div key={i} className="flex items-center space-x-2">
              <select value={p.mode} onChange={e => updatePayment(i, 'mode', e.target.value)}
                className="flex-1 border border-gray-300 rounded-lg px-2 py-2 text-sm">
                <option value="cash">💵 Cash</option>
                <option value="upi">📱 UPI</option>
                <option value="card">💳 Card</option>
                <option value="bank">🏦 Bank</option>
                <option value="credit">📋 Credit</option>
              </select>
              <input type="number" step="0.01" value={p.amount} onChange={e => updatePayment(i, 'amount', e.target.value)}
                className="w-28 border border-gray-300 rounded-lg px-2 py-2 text-sm text-right" />
              <input type="text" placeholder="Ref." value={p.reference} onChange={e => updatePayment(i, 'reference', e.target.value)}
                className="w-20 border border-gray-300 rounded-lg px-2 py-2 text-sm" />
              {payments.length > 1 && (
                <button onClick={() => removePayment(i)}><X className="w-4 h-4 text-red-400" /></button>
              )}
            </div>
          ))}

          <button onClick={addPaymentRow} className="text-blue-600 text-sm hover:underline">+ Add payment mode</button>

          <div className="flex justify-between py-2 border-t text-sm">
            <span>Amount Paid</span><span className="font-bold">₹{amountPaid.toFixed(2)}</span>
          </div>
          {balance >= 0 ? (
            <div className="flex justify-between text-green-600 text-sm font-medium">
              <span>Change Return</span><span>₹{balance.toFixed(2)}</span>
            </div>
          ) : (
            <div className="flex justify-between text-red-600 text-sm font-medium">
              <span>Balance Due</span><span>₹{Math.abs(balance).toFixed(2)}</span>
            </div>
          )}
        </div>
        <div className="p-4 border-t flex space-x-3">
          <button onClick={onClose} className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50">Cancel</button>
          <button onClick={() => onConfirm(payments)} className="flex-1 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium">
            Confirm Sale ✓
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Main POS Component ─────────────────────────────────────────────────────
const POS = () => {
  const navigate = useNavigate();
  const searchRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState(null);
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [customerResults, setCustomerResults] = useState([]);
  const [invoiceDiscount, setInvoiceDiscount] = useState(0);
  const [isIGST, setIsIGST] = useState(false);
  const [roundOff, setRoundOff] = useState(0);
  const [notes, setNotes] = useState('');
  const [showPayModal, setShowPayModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Auto focus search
  useEffect(() => { searchRef.current?.focus(); }, []);

  // Product search
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim().length < 1) { setSearchResults([]); return; }
      try {
        const res = await api.get('/sales/products/search', { params: { q: searchQuery } });
        setSearchResults(res.data.products);
      } catch { setSearchResults([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Customer search triggered when typing customer name
  useEffect(() => {
    if (customer) {
      setCustomerResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      if (customerName.trim().length < 2) { setCustomerResults([]); return; }
      try {
        const res = await api.get('/customers', { params: { search: customerName.trim(), limit: 5 } });
        setCustomerResults(res.data.customers || []);
      } catch { setCustomerResults([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [customerName, customer]);

  const selectCustomer = (c) => {
    setCustomer(c);
    setCustomerName(c.name);
    setCustomerMobile(c.mobile || '');
    setCustomerResults([]);
  };

  const clearCustomer = () => {
    setCustomer(null);
    setCustomerName('');
    setCustomerMobile('');
    setDoctorName('');
    setCustomerResults([]);
  };

  const addToCart = (product) => {
    setCart(prev => {
      const existing = prev.find(i => i.productId === product._id);
      if (existing) {
        return prev.map(i => i.productId === product._id
          ? { ...i, quantity: i.quantity + 1, total: calcItemTotal(i.rate, i.quantity + 1, i.discount, i.gstRate) }
          : i);
      }
      const newItem = {
        productId: product._id,
        name: product.name,
        sku: product.sku,
        rate: product.sellingPrice,
        mrp: product.mrp,
        gstRate: product.gstRate || 0,
        quantity: 1,
        discount: 0,
        total: product.sellingPrice
      };
      return [...prev, newItem];
    });
    setSearchQuery('');
    setSearchResults([]);
    searchRef.current?.focus();
  };

  const calcItemTotal = (rate, qty, disc, gst) => {
    const sub = rate * qty;
    const discAmt = sub * (disc / 100);
    const taxable = sub - discAmt;
    const tax = (taxable * gst) / 100;
    return parseFloat((taxable + tax).toFixed(2));
  };

  const updateQty = (productId, qty) => {
    if (qty < 1) return;
    setCart(prev => prev.map(i => i.productId === productId
      ? { ...i, quantity: qty, total: calcItemTotal(i.rate, qty, i.discount, i.gstRate) }
      : i));
  };

  const updateRate = (productId, rate) => {
    setCart(prev => prev.map(i => i.productId === productId
      ? { ...i, rate, total: calcItemTotal(rate, i.quantity, i.discount, i.gstRate) }
      : i));
  };

  const updateDiscount = (productId, disc) => {
    setCart(prev => prev.map(i => i.productId === productId
      ? { ...i, discount: disc, total: calcItemTotal(i.rate, i.quantity, disc, i.gstRate) }
      : i));
  };

  const removeFromCart = (productId) => setCart(prev => prev.filter(i => i.productId !== productId));

  // Totals calculation
  const subTotal = cart.reduce((s, i) => s + (i.rate * i.quantity), 0);
  const itemDiscountTotal = cart.reduce((s, i) => s + (i.rate * i.quantity * (i.discount / 100)), 0);
  const invoiceDiscountAmt = parseFloat(invoiceDiscount) || 0;
  const taxableAmount = subTotal - itemDiscountTotal - invoiceDiscountAmt;
  const totalTax = cart.reduce((s, i) => {
    const taxableAmt = (i.rate * i.quantity) * (1 - i.discount / 100);
    return s + (taxableAmt * (i.gstRate || 0)) / 100;
  }, 0);
  const grandTotal = parseFloat((taxableAmount + totalTax + (parseFloat(roundOff) || 0)).toFixed(2));

  const handleCompleteSale = async (payments) => {
    if (cart.length === 0) { toast.error('Cart is empty'); return; }
    setSubmitting(true);
    try {
      const payload = {
        customerId: customer?._id || null,
        customerName: customerName.trim() || 'Walk-in Customer',
        customerMobile: customerMobile.trim(),
        doctorName: doctorName.trim(),
        customerGstin: customer?.gstin || '',
        items: cart.map(i => ({
          productId: i.productId,
          quantity: i.quantity,
          rate: i.rate,
          discount: i.discount,
          gstRate: i.gstRate,
          hsnCode: i.hsnCode || ''
        })),
        invoiceDiscount: invoiceDiscountAmt,
        roundOff: parseFloat(roundOff) || 0,
        payments,
        notes,
        isIGST
      };

      const res = await api.post('/sales', payload);
      toast.success(res.message);
      setShowPayModal(false);
      navigate(`/sales/${res.data.sale._id}`);
    } catch { } finally { setSubmitting(false); }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] overflow-hidden bg-gray-100">

      {/* Left: Cart */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Product Search Bar */}
        <div className="bg-white shadow-sm px-4 py-3 relative">
          <div className="relative max-w-xl">
            <Search className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
            <input
              ref={searchRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by name, SKU or scan barcode..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          {searchResults.length > 0 && (
            <div className="absolute top-full left-4 right-4 max-w-xl z-30 bg-white border border-gray-200 rounded-lg shadow-xl mt-1">
              {searchResults.map(p => (
                <button key={p._id} onClick={() => addToCart(p)}
                  className="w-full flex justify-between items-center px-4 py-2.5 hover:bg-blue-50 text-left border-b last:border-0">
                  <div>
                    <p className="font-medium text-gray-800">{p.name}</p>
                    <p className="text-xs text-gray-500">SKU: {p.sku} | Stock: {p.currentStock}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-blue-600">₹{p.sellingPrice}</p>
                    <p className="text-xs text-gray-400">MRP: ₹{p.mrp}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Cart Table */}
        <div className="flex-1 overflow-y-auto p-4">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <ShoppingCart className="w-16 h-16 mb-3 opacity-30" />
              <p className="text-lg">Cart is empty</p>
              <p className="text-sm">Search for a product above to add items</p>
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow-sm overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
                  <tr>
                    <th className="py-2 px-3 text-left">Product</th>
                    <th className="py-2 px-2 text-left">Qty</th>
                    <th className="py-2 px-2 text-left">Rate</th>
                    <th className="py-2 px-2 text-left">Disc%</th>
                    <th className="py-2 px-3 text-right">Total</th>
                    <th className="py-2 px-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {cart.map(item => (
                    <CartItem
                      key={item.productId}
                      item={item}
                      onQtyChange={updateQty}
                      onRateChange={updateRate}
                      onDiscountChange={updateDiscount}
                      onRemove={removeFromCart}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Right: Summary & Actions */}
      <div className="w-80 bg-white shadow-l flex flex-col border-l border-gray-200">

        {/* Customer / Patient Details */}
        <div className="p-4 border-b space-y-2.5 relative">
          <div className="flex justify-between items-center">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
              Patient / Customer Details
            </label>
            {customer && (
              <span className="text-[10px] bg-green-100 text-green-700 font-bold px-1.5 py-0.5 rounded">
                Registered
              </span>
            )}
          </div>

          {/* Customer / Patient Name Input */}
          <div className="relative">
            <User className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={customerName}
              onChange={e => {
                setCustomerName(e.target.value);
                if (customer) setCustomer(null);
              }}
              placeholder="Patient / Customer Name..."
              className="w-full pl-8 pr-8 py-2 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-blue-500 font-medium"
            />
            {(customerName || customer) && (
              <button
                type="button"
                onClick={clearCustomer}
                className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600"
                title="Reset to Walk-in"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Existing Customers Autocomplete Dropdown */}
            {customerResults.length > 0 && !customer && (
              <div className="absolute top-full left-0 right-0 z-30 bg-white border border-gray-200 rounded-lg shadow-xl mt-1 max-h-48 overflow-y-auto">
                <div className="px-3 py-1 bg-gray-50 text-[10px] font-semibold text-gray-400 border-b uppercase">
                  Existing Accounts (Click to Select)
                </div>
                {customerResults.map(c => (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => selectCustomer(c)}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 border-b last:border-0 text-xs flex justify-between items-center"
                  >
                    <div>
                      <p className="font-semibold text-gray-800">{c.name}</p>
                      <p className="text-[10px] text-gray-500">{c.mobile || 'No phone'}</p>
                    </div>
                    {c.outstandingBalance > 0 && (
                      <span className="text-amber-600 font-bold text-[10px]">
                        Due: ₹{c.outstandingBalance}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Patient Mobile Input */}
          <div className="relative">
            <Phone className="absolute left-2.5 top-2 w-3.5 h-3.5 text-gray-400" />
            <input
              type="tel"
              value={customerMobile}
              onChange={e => setCustomerMobile(e.target.value)}
              placeholder="Mobile Number (Optional)"
              className="w-full pl-8 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500"
            />
          </div>

          {/* Doctor Name Input */}
          <div className="relative">
            <span className="absolute left-2.5 top-1.5 text-[11px] font-bold text-gray-400">Dr.</span>
            <input
              type="text"
              value={doctorName}
              onChange={e => setDoctorName(e.target.value)}
              placeholder="Doctor / Prescribed By (Optional)"
              className="w-full pl-8 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Invoice Settings */}
        <div className="p-4 border-b space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-gray-500 uppercase">Tax Type</label>
            <div className="flex rounded-lg overflow-hidden border border-gray-200">
              <button onClick={() => setIsIGST(false)} className={`px-3 py-1 text-xs font-medium ${!isIGST ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                CGST+SGST
              </button>
              <button onClick={() => setIsIGST(true)} className={`px-3 py-1 text-xs font-medium ${isIGST ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'}`}>
                IGST
              </button>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <label className="text-xs text-gray-500 w-28 shrink-0">Invoice Disc (₹)</label>
            <input type="number" value={invoiceDiscount} onChange={e => setInvoiceDiscount(e.target.value)}
              className="flex-1 border border-gray-200 rounded px-2 py-1 text-sm text-right" />
          </div>
          <div className="flex items-center space-x-2">
            <label className="text-xs text-gray-500 w-28 shrink-0">Round Off</label>
            <input type="number" step="0.01" value={roundOff} onChange={e => setRoundOff(e.target.value)}
              className="flex-1 border border-gray-200 rounded px-2 py-1 text-sm text-right" />
          </div>
        </div>

        {/* Totals */}
        <div className="p-4 border-b space-y-1.5 text-sm">
          <div className="flex justify-between text-gray-600">
            <span>Sub Total</span><span>₹{subTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>Item Discounts</span><span className="text-red-500">-₹{itemDiscountTotal.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>Invoice Discount</span><span className="text-red-500">-₹{invoiceDiscountAmt.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>Tax (GST)</span><span>₹{totalTax.toFixed(2)}</span>
          </div>
          {parseFloat(roundOff) !== 0 && (
            <div className="flex justify-between text-gray-600">
              <span>Round Off</span><span>₹{parseFloat(roundOff).toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-lg text-gray-900 border-t pt-2">
            <span>Grand Total</span><span>₹{grandTotal.toFixed(2)}</span>
          </div>
        </div>

        {/* Notes */}
        <div className="p-4 border-b">
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Add a note..."
            rows={2}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:ring-1 focus:ring-blue-500"
          />
        </div>

        {/* Action Buttons */}
        <div className="p-4 space-y-2 mt-auto">
          <button
            onClick={() => cart.length > 0 && setShowPayModal(true)}
            disabled={cart.length === 0 || submitting}
            className="w-full py-3 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 disabled:opacity-50 text-lg"
          >
            💰 Collect Payment
          </button>
          <div className="flex space-x-2">
            <button onClick={() => setCart([])} className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 text-sm">
              Clear
            </button>
            <button className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 text-sm">
              Hold
            </button>
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      {showPayModal && (
        <PaymentModal
          total={grandTotal}
          onConfirm={handleCompleteSale}
          onClose={() => setShowPayModal(false)}
        />
      )}
    </div>
  );
};

export default POS;
