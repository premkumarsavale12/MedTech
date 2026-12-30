import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import { Search, X, Plus, Minus, Trash2, ShoppingCart, User, Phone, Clock3, UserPlus, Check } from 'lucide-react';

const getMedicineName = (product) => (
  product.name ||
  product.productName ||
  product.medicineName ||
  product.medicine?.name ||
  product.title ||
  (product.sku ? `Medicine (${product.sku})` : 'Unnamed medicine')
);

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
          onChange={e => onQtyChange(
            item.productId,
            e.target.value === '' ? '' : Number(e.target.value)
          )}
          onBlur={() => item.quantity === '' && onQtyChange(item.productId, 1)}
          onFocus={e => e.target.select()}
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

const MobileCartItem = ({ item, onQtyChange, onRateChange, onDiscountChange, onRemove }) => (
  <div className="p-3 border-b border-gray-100 last:border-b-0 space-y-2.5">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="font-medium text-gray-800 text-sm truncate">{item.name}</p>
        <p className="text-xs text-gray-400">{item.sku}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="font-semibold text-gray-900 text-sm">₹{item.total.toFixed(2)}</span>
        <button onClick={() => onRemove(item.productId)} className="text-red-400 hover:text-red-600 p-1" aria-label={`Remove ${item.name}`}>
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
    <div className="grid grid-cols-3 gap-2 items-center text-xs">
      <div>
        <span className="block text-[10px] text-gray-400 mb-0.5">Qty</span>
        <div className="flex items-center space-x-1">
          <button onClick={() => onQtyChange(item.productId, item.quantity - 1)} className="w-6 h-7 rounded bg-gray-100 hover:bg-gray-200 flex items-center justify-center shrink-0"><Minus className="w-3 h-3" /></button>
          <input
            type="number"
            min="1"
            value={item.quantity}
            onChange={e => onQtyChange(item.productId, e.target.value === '' ? '' : Number(e.target.value))}
            onBlur={() => item.quantity === '' && onQtyChange(item.productId, 1)}
            onFocus={e => e.target.select()}
            className="w-full min-w-0 text-center border border-gray-200 rounded text-xs py-1"
          />
          <button onClick={() => onQtyChange(item.productId, item.quantity + 1)} className="w-6 h-7 rounded bg-gray-100 hover:bg-gray-200 flex items-center justify-center shrink-0"><Plus className="w-3 h-3" /></button>
        </div>
      </div>
      <div>
        <span className="block text-[10px] text-gray-400 mb-0.5">Rate (₹)</span>
        <input
          type="number"
          step="0.01"
          value={item.rate}
          onChange={e => onRateChange(item.productId, parseFloat(e.target.value) || 0)}
          className="w-full border border-gray-200 rounded text-xs py-1 px-2 text-right"
        />
      </div>
      <div>
        <span className="block text-[10px] text-gray-400 mb-0.5">Disc (%)</span>
        <input
          type="number"
          min="0"
          max="100"
          value={item.discount}
          onChange={e => onDiscountChange(item.productId, parseFloat(e.target.value) || 0)}
          className="w-full border border-gray-200 rounded text-xs py-1 px-2 text-right"
        />
      </div>
    </div>
  </div>
);

const PaymentModal = ({ total, initialPayments, onConfirm, onClose }) => {
  const [payments, setPayments] = useState(initialPayments?.length ? initialPayments : [{ mode: 'cash', amount: total, reference: '' }]);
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
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex justify-between items-center p-4 border-b shrink-0">
          <h2 className="text-lg font-bold text-gray-800">Collect Payment</h2>
          <button onClick={onClose} aria-label="Close"><X className="w-5 h-5 text-gray-500" /></button>
        </div>
        <div className="p-4 space-y-3 overflow-y-auto flex-1">
          <div className="bg-blue-50 rounded-lg p-3 flex justify-between items-center">
            <span className="text-blue-700 font-medium">Grand Total</span>
            <span className="text-blue-700 font-bold text-lg">₹{total.toFixed(2)}</span>
          </div>

          {payments.map((p, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 items-center">
              <select value={p.mode} onChange={e => updatePayment(i, 'mode', e.target.value)}
                className="col-span-12 sm:col-span-4 border border-gray-300 rounded-lg px-2 py-2 text-sm bg-white">
                <option value="cash">💵 Cash</option>
                <option value="upi">📱 UPI</option>
                <option value="card">💳 Card</option>
                <option value="bank">🏦 Bank</option>
                <option value="credit">📋 Credit</option>
              </select>
              <input type="number" step="0.01" value={p.amount} onChange={e => updatePayment(i, 'amount', e.target.value)}
                className={`${payments.length > 1 ? 'col-span-6 sm:col-span-4' : 'col-span-6 sm:col-span-4'} border border-gray-300 rounded-lg px-2 py-2 text-sm text-right`} />
              <input type="text" placeholder="Ref." value={p.reference} onChange={e => updatePayment(i, 'reference', e.target.value)}
                className={`${payments.length > 1 ? 'col-span-5 sm:col-span-3' : 'col-span-6 sm:col-span-4'} border border-gray-300 rounded-lg px-2 py-2 text-sm`} />
              {payments.length > 1 && (
                <button onClick={() => removePayment(i)} className="col-span-1 flex justify-center" aria-label="Remove payment row"><X className="w-4 h-4 text-red-400" /></button>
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
        <div className="p-4 border-t flex gap-3 shrink-0">
          <button onClick={onClose} className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50">Cancel</button>
          <button onClick={() => onConfirm(payments)} className="flex-1 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium">
            Confirm Sale ✓
          </button>
        </div>
      </div>
    </div>
  );
};

const POS = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const fromDocumentId = searchParams.get('fromDocument');
  const isEditMode = Boolean(id);
  const searchRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState(null);
  const [customerName, setCustomerName] = useState('');
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [customerSuggestions, setCustomerSuggestions] = useState([]);
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [savingCustomer, setSavingCustomer] = useState(false);
  const [invoiceDiscount, setInvoiceDiscount] = useState(0);
  const [isIGST, setIsIGST] = useState(false);
  const [roundOff, setRoundOff] = useState(0);
  const [notes, setNotes] = useState('');
  const [showPayModal, setShowPayModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingSale, setLoadingSale] = useState(isEditMode);
  const [existingPayments, setExistingPayments] = useState([]);
  const [heldInvoices, setHeldInvoices] = useState([]);
  const [showHeldModal, setShowHeldModal] = useState(false);
  const [loadingHeld, setLoadingHeld] = useState(false);
  const [activeHeldId, setActiveHeldId] = useState('');

  useEffect(() => { searchRef.current?.focus(); }, []);

  useEffect(() => {
    if (!id) return;
    const loadSale = async () => {
      try {
        const res = await api.get(`/sales/${id}`);
        const sale = res.data.sale;
        if (sale.status !== 'active') {
          toast.error('Only active invoices can be edited');
          navigate(`/sales/${id}`);
          return;
        }
        setCart(sale.items.map(item => ({
          productId: item.productId,
          name: item.name,
          sku: item.sku,
          rate: item.rate,
          mrp: item.mrp,
          gstRate: item.gstRate || 0,
          quantity: item.quantity,
          discount: item.discount || 0,
          hsnCode: item.hsnCode || '',
          total: item.total
        })));
        setCustomerId(sale.customerId?._id || sale.customerId || null);
        setCustomerName(sale.customerName === 'Walk-in Customer' ? '' : sale.customerName || '');
        setCustomerMobile(sale.customerMobile || '');
        setCustomerEmail(sale.customerEmail || sale.customerId?.email || '');
        setCustomerGstin(sale.customerGstin || '');
        setDoctorName(sale.doctorName || '');
        setInvoiceDiscount(sale.invoiceDiscount || 0);
        setRoundOff(sale.roundOff || 0);
        setNotes(sale.notes || '');
        setExistingPayments(sale.payments || []);
        setIsIGST((sale.totalIgst || 0) > 0);
      } catch {
        navigate('/sales');
      } finally {
        setLoadingSale(false);
      }
    };
    loadSale();
  }, [id, navigate]);

  useEffect(() => {
    if (!fromDocumentId || id) return;
    const loadFromQuotation = async () => {
      try {
        const res = await api.get(`/documents/${fromDocumentId}`);
        const doc = res.data?.document;
        if (!doc) return;
        if (doc.partyId) setCustomerId(doc.partyId);
        if (doc.partyName) setCustomerName(doc.partyName);
        if (doc.notes) setNotes(doc.notes);

        const linkedItems = (doc.items || [])
          .filter((item) => item.productId)
          .map((item) => {
            const rate = Number(item.rate) || 0;
            const quantity = Number(item.quantity) || 1;
            const discount = Number(item.discount) || 0;
            const gstRate = Number(item.gstRate) || 0;
            const taxable = rate * quantity * (1 - discount / 100);
            const fallbackTotal = parseFloat((taxable + (taxable * gstRate) / 100).toFixed(2));
            return {
              productId: item.productId,
              name: item.name,
              sku: item.sku || '',
              unit: 'pcs',
              rate,
              mrp: rate,
              gstRate,
              quantity,
              discount,
              hsnCode: '',
              total: Number(item.total) || fallbackTotal
            };
          });

        if (linkedItems.length > 0) {
          setCart(linkedItems);
          toast.success(`Loaded ${linkedItems.length} item(s) from ${doc.documentNumber}`);
        } else {
          toast('Quotation has no linked inventory products. Search and add products to cart.');
        }
      } catch {
        // Handled by interceptor
      }
    };
    loadFromQuotation();
  }, [fromDocumentId, id]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const query = searchQuery.trim();
        const res = await api.get('/sales/products/search', query ? { params: { q: query } } : undefined);
        const products = res?.data?.products || res?.products || (Array.isArray(res?.data) ? res.data : []);
        setSearchResults(Array.isArray(products) ? products : []);
      } catch { setSearchResults([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const query = customerName.trim();
    if (!query || customerId) {
      return undefined;
    }

    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/customers', { params: { search: query, limit: 6 } });
        setCustomerSuggestions(res.data?.customers || []);
      } catch {
        setCustomerSuggestions([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [customerName, customerId]);

  const clearCustomer = () => {
    setCustomerId(null);
    setCustomerName('');
    setCustomerMobile('');
    setCustomerEmail('');
    setCustomerGstin('');
    setDoctorName('');
    setCustomerSuggestions([]);
    setShowCustomerDropdown(false);
  };

  const selectCustomer = (customer) => {
    setCustomerId(customer._id);
    setCustomerName(customer.name || '');
    setCustomerMobile(customer.mobile || '');
    setCustomerEmail(customer.email || '');
    setCustomerGstin(customer.gstin || '');
    if (customer.doctorName && !doctorName) {
      setDoctorName(customer.doctorName);
    }
    setCustomerSuggestions([]);
    setShowCustomerDropdown(false);
  };

  const quickSaveCustomer = async () => {
    const trimmedName = customerName.trim();
    if (!trimmedName) {
      toast.error('Enter customer name first');
      return;
    }
    setSavingCustomer(true);
    try {
      const res = await api.post('/customers', {
        name: trimmedName,
        mobile: customerMobile.trim(),
        email: customerEmail.trim(),
        gstin: customerGstin.trim(),
        doctorName: doctorName.trim()
      });
      if (res.data?.customer) {
        selectCustomer(res.data.customer);
        toast.success('Customer saved to directory');
      }
    } catch {
      // Handled by interceptor
    } finally {
      setSavingCustomer(false);
    }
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
        name: getMedicineName(product),
        sku: product.sku,
        unit: product.unitId?.shortName || 'pcs',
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
    if (qty === '') {
      setCart(prev => prev.map(i => i.productId === productId
        ? { ...i, quantity: '', total: 0 }
        : i));
      return;
    }
    if (qty < 1 || isNaN(qty)) return;

    setCart(prev => prev.map(i =>
      i.productId === productId
        ? {
          ...i,
          quantity: qty,
          total: calcItemTotal(i.rate, qty, i.discount, i.gstRate)
        }
        : i
    ));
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
        customerId: customerId || null,
        customerName: customerName.trim() || 'Walk-in Customer',
        customerMobile: customerMobile.trim(),
        customerEmail: customerEmail.trim(),
        doctorName: doctorName.trim(),
        customerGstin: customerGstin.trim(),
        items: cart.map(i => ({
          productId: i.productId,
          quantity: i.quantity,
          unit: i.unit || 'pcs',
          rate: i.rate,
          discount: i.discount,
          gstRate: i.gstRate,
          hsnCode: i.hsnCode || ''
        })),
        invoiceDiscount: invoiceDiscountAmt,
        roundOff: parseFloat(roundOff) || 0,
        payments,
        notes,
        isIGST,
        ...(activeHeldId ? { heldInvoiceId: activeHeldId } : {})
      };

      const res = isEditMode
        ? await api.put(`/sales/${id}`, payload)
        : await api.post('/sales', payload);
      if (!isEditMode && fromDocumentId && res.data?.sale?.invoiceNumber) {
        await api.put(`/documents/${fromDocumentId}/status`, {
          status: 'converted',
          convertedToInvoice: res.data.sale.invoiceNumber
        }).catch(() => {});
      }
      toast.success(res.message);
      setShowPayModal(false);
      navigate(`/sales/${res.data.sale._id}`);
    }
    catch {

    }
    finally {
      setSubmitting(false);
    }
  };

  const loadHeldInvoices = async () => {
    setLoadingHeld(true);
    try {
      const res = await api.get('/sales/held');
      setHeldInvoices(res.data.held || []);
      setShowHeldModal(true);
    } catch {
      setHeldInvoices([]);
    } finally {
      setLoadingHeld(false);
    }
  };

  const resumeHeldInvoice = (held) => {
    if (cart.length > 0 && !window.confirm('Replace the current POS cart with this held invoice?')) return;
    setCart((held.items || []).map(item => ({
      productId: item.productId?._id || item.productId,
      name: item.name,
      sku: item.sku,
      rate: Number(item.rate) || 0,
      mrp: item.mrp,
      gstRate: Number(item.gstRate) || 0,
      quantity: Number(item.quantity) || 1,
      discount: Number(item.discount) || 0,
      hsnCode: item.hsnCode || '',
      total: Number(item.total) || calcItemTotal(
        Number(item.rate) || 0,
        Number(item.quantity) || 1,
        Number(item.discount) || 0,
        Number(item.gstRate) || 0
      )
    })));
    setCustomerId(held.customerId?._id || held.customerId || null);
    setCustomerName(held.customerName === 'Walk-in Customer' ? '' : held.customerName || '');
    setCustomerMobile(held.customerMobile || '');
    setCustomerEmail(held.customerEmail || '');
    setCustomerGstin(held.customerGstin || '');
    setDoctorName(held.doctorName || '');
    setInvoiceDiscount(Number(held.invoiceDiscount) || 0);
    setRoundOff(Number(held.roundOff) || 0);
    setNotes(held.notes || '');
    setIsIGST((Number(held.totalIgst) || 0) > 0);
    setExistingPayments([]);
    setActiveHeldId(held._id);
    setShowPayModal(false);
    setShowHeldModal(false);
    toast.success('Held invoice restored. Review it and collect payment to complete the sale.');
  };

  const holdCurrentInvoice = async () => {
    if (isEditMode) return;
    if (!cart.length) {
      toast.error('Add items before holding an invoice');
      return;
    }
    if (cart.some(item => !Number.isFinite(Number(item.quantity)) || Number(item.quantity) < 1)) {
      toast.error('Enter a valid quantity for each item before holding');
      return;
    }
    try {
      const heldPayload = {
        ...(activeHeldId ? { heldInvoiceId: activeHeldId } : {}),
        customerId: customerId || null,
        customerName: customerName.trim() || 'Walk-in Customer',
        customerMobile: customerMobile.trim(),
        customerEmail: customerEmail.trim(),
        doctorName: doctorName.trim(),
        customerGstin: customerGstin.trim(),
        items: cart.map(item => ({
          productId: item.productId,
          name: item.name,
          sku: item.sku,
          quantity: item.quantity,
          rate: item.rate,
          mrp: item.mrp,
          discount: item.discount,
          gstRate: item.gstRate,
          hsnCode: item.hsnCode || '',
          total: item.total
        })),
        invoiceDiscount: invoiceDiscountAmt,
        roundOff: Number(roundOff) || 0,
        totalIgst: isIGST ? totalTax : 0,
        grandTotal,
        notes
      };
      const res = await api.post('/sales/hold', heldPayload);
      toast.success(res.message || 'Invoice held');
      setCart([]);
      setCustomerId(null);
      setCustomerName('');
      setCustomerMobile('');
      setCustomerEmail('');
      setCustomerGstin('');
      setDoctorName('');
      setInvoiceDiscount(0);
      setRoundOff(0);
      setNotes('');
      setActiveHeldId('');
      setExistingPayments([]);
    } catch {
      // The API reports validation errors.
    }
  };

  return (
    <div className="flex flex-col rounded-xl border border-gray-200 bg-gray-100 overflow-hidden lg:h-[calc(100dvh-7rem)] lg:flex-row">
      {loadingSale && <div className="fixed inset-0 z-40 flex items-center justify-center bg-white/70 text-gray-500">Loading invoice...</div>}

      {/* Left: Cart */}
      <div className="flex flex-col lg:min-h-0 lg:flex-1">

        {/* Product Search Bar */}
        <div className="bg-white shadow-sm px-3 sm:px-4 py-3 relative">
          <div className="relative max-w-xl">
            <Search className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" />
            <input
              ref={searchRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search by name, SKU or scan barcode..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          {searchQuery.trim() && searchResults.length > 0 && (
            <div className="absolute top-full left-3 right-3 sm:left-4 sm:right-4 max-w-xl z-30 bg-white border border-gray-200 rounded-lg shadow-xl mt-1 max-h-72 overflow-y-auto">
              {searchResults.map(p => (
                <button key={p._id} onClick={() => addToCart(p)}
                  className="w-full flex justify-between items-center gap-3 px-4 py-2.5 hover:bg-blue-50 text-left border-b last:border-0">
                  <div className="min-w-0">
                    <p className="font-medium text-gray-800 truncate">{getMedicineName(p)}</p>
                    <p className="text-xs text-gray-500">SKU: {p.sku} | Stock: {p.currentStock}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-blue-600">₹{p.sellingPrice}</p>
                    <p className="text-xs text-gray-400">MRP: ₹{p.mrp}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Cart Table / Medicines List */}
        <div className="max-h-96 overflow-y-auto p-3 sm:p-4 lg:max-h-none lg:flex-1">
          {cart.length === 0 ? (
            !searchQuery.trim() && (
              <div className="max-w-3xl rounded-lg bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 mb-3 text-gray-700">
                  <ShoppingCart className="w-5 h-5 text-blue-500" />
                  <p className="font-semibold">Available medicines</p>
                </div>
                {searchResults.length === 0 ? (
                  <p className="text-sm text-gray-400">No medicines with available stock.</p>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {searchResults.map(product => (
                      <button
                        key={product._id}
                        onClick={() => addToCart(product)}
                        className="w-full flex justify-between items-center gap-3 py-3 text-left hover:bg-blue-50 rounded px-2"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-gray-800 truncate">{getMedicineName(product)}</p>
                          <p className="text-xs text-gray-500">SKU: {product.sku} | Stock: {product.currentStock}</p>
                        </div>
                        <span className="font-semibold text-blue-600 shrink-0">₹{product.sellingPrice}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="rounded-lg bg-white shadow-sm overflow-hidden">
              <div className="sm:hidden">
                {cart.map(item => (
                  <MobileCartItem
                    key={item.productId}
                    item={item}
                    onQtyChange={updateQty}
                    onRateChange={updateRate}
                    onDiscountChange={updateDiscount}
                    onRemove={removeFromCart}
                  />
                ))}
              </div>
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full min-w-[600px]">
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
            </div>
          )}
        </div>
      </div>

      {/* Right: Summary & Actions */}
      <div className="flex w-full shrink-0 flex-col border-t border-gray-200 bg-white lg:w-80 lg:border-l lg:border-t-0 lg:overflow-y-auto">

        {/* Customer / Patient Details */}
        <div className="p-4 border-b space-y-2.5 relative">
          <div className="flex justify-between items-center">
            <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
              Patient / Customer Details
            </label>
            {customerId ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                <Check className="w-3 h-3" /> Linked
              </span>
            ) : customerName.trim() ? (
              <button
                type="button"
                onClick={quickSaveCustomer}
                disabled={savingCustomer}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700"
                title="Save customer to directory"
              >
                <UserPlus className="w-3 h-3" /> {savingCustomer ? 'Saving...' : 'Save'}
              </button>
            ) : null}
          </div>

          {/* Customer / Patient Name Input with Autocomplete */}
          <div className="relative">
            <User className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={customerName}
              onFocus={() => setShowCustomerDropdown(true)}
              onBlur={() => setTimeout(() => setShowCustomerDropdown(false), 180)}
              onChange={e => {
                const nextName = e.target.value;
                setCustomerName(nextName);
                if (!nextName.trim()) setCustomerSuggestions([]);
                if (customerId) setCustomerId(null);
                setShowCustomerDropdown(true);
              }}
              placeholder="Patient / Customer Name..."
              className="w-full pl-8 pr-8 py-2 border border-gray-300 rounded-lg text-xs focus:ring-1 focus:ring-blue-500 font-medium"
            />
            {customerName && (
              <button
                type="button"
                onClick={clearCustomer}
                className="absolute right-2.5 top-2.5 text-gray-400 hover:text-gray-600"
                title="Reset to Walk-in"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {showCustomerDropdown && customerSuggestions.length > 0 && !customerId && (
              <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-white border border-gray-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                {customerSuggestions.map((cust) => (
                  <button
                    key={cust._id}
                    type="button"
                    onMouseDown={() => selectCustomer(cust)}
                    className="w-full px-3 py-2 text-left hover:bg-blue-50 border-b last:border-0 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 truncate">{cust.name}</p>
                      <p className="text-[10px] text-gray-500 truncate">
                        {cust.mobile || 'No mobile'}{cust.city ? ` · ${cust.city}` : ''}
                      </p>
                    </div>
                    {cust.outstandingBalance > 0 && (
                      <span className="text-[10px] font-bold text-rose-600 shrink-0">
                        Due ₹{Number(cust.outstandingBalance).toFixed(0)}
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
            {isEditMode ? 'Update Invoice' : '💰 Collect Payment'}
          </button>
          <div className="flex gap-2">
            {!isEditMode && (
              <button type="button" onClick={loadHeldInvoices} disabled={loadingHeld} className="flex-1 py-2 border border-blue-200 rounded-lg text-blue-700 hover:bg-blue-50 text-xs disabled:opacity-50">
                <span className="inline-flex items-center gap-1"><Clock3 className="w-3.5 h-3.5" /> Held</span>
              </button>
            )}
            <button type="button" onClick={() => { setCart([]); setActiveHeldId(''); }} className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 text-sm">
              Clear
            </button>
            <button type="button" onClick={holdCurrentInvoice} disabled={isEditMode || cart.length === 0 || submitting} className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50 text-sm disabled:opacity-50">
              Hold
            </button>
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      {showPayModal && (
        <PaymentModal
          total={grandTotal}
          initialPayments={existingPayments}
          onConfirm={handleCompleteSale}
          onClose={() => setShowPayModal(false)}
        />
      )}

      {showHeldModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b px-4 sm:px-5 py-4">
              <div>
                <h2 className="font-bold text-gray-900">Held invoices</h2>
                <p className="text-xs text-gray-500">Restore a draft to the POS without changing stock.</p>
              </div>
              <button type="button" onClick={() => setShowHeldModal(false)} aria-label="Close held invoices">
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {loadingHeld ? (
                <p className="py-8 text-center text-sm text-gray-400">Loading held invoices...</p>
              ) : heldInvoices.length === 0 ? (
                <p className="py-8 text-center text-sm text-gray-400">No held invoices found.</p>
              ) : heldInvoices.map(held => (
                <div key={held._id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-gray-100 p-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-800">{held.customerName || 'Walk-in Customer'}</p>
                    <p className="text-xs text-gray-500">{held.items?.length || 0} items · {new Date(held.updatedAt || held.createdAt).toLocaleString('en-IN')}</p>
                    <p className="text-xs font-bold text-blue-700">₹{Number(held.grandTotal || 0).toFixed(2)}</p>
                  </div>
                  <button type="button" onClick={() => resumeHeldInvoice(held)} className="shrink-0 self-start sm:self-center rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                    Restore draft
                  </button>
                </div>
              ))}
            </div>
            <div className="border-t p-3 text-right">
              <button type="button" onClick={() => setShowHeldModal(false)} className="rounded-lg border px-4 py-2 text-sm text-gray-600 hover:bg-gray-50">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default POS;