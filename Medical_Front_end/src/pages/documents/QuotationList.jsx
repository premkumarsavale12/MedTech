import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import { PlusCircle, X, CheckCircle, Pencil, Trash2, Printer, ArrowRightCircle, Search } from 'lucide-react';

const TYPE_LABELS = {
  QUOTATION: 'Quotation / Estimate',
  PURCHASE_ORDER: 'Purchase Order',
  DELIVERY_CHALLAN: 'Delivery Challan'
};

const QuotationList = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('QUOTATION');
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Create / Edit Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [partyName, setPartyName] = useState('');
  const [partyId, setPartyId] = useState('');
  const [parties, setParties] = useState([]);
  const [items, setItems] = useState([{ productId: '', name: '', sku: '', quantity: 1, rate: 0, gstRate: 0 }]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Product picker state per row
  const [productQuery, setProductQuery] = useState('');
  const [productOptions, setProductOptions] = useState([]);
  const [activeItemRow, setActiveItemRow] = useState(null);

  // Print / View Modal state
  const [viewDoc, setViewDoc] = useState(null);

  const fetchDocuments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/documents', { params: { type: activeTab, page, limit: 15 } });
      setDocuments(res.data.documents || []);
      setTotalPages(res.data.totalPages || 1);
    } catch {
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  }, [activeTab, page]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  useEffect(() => {
    if (!showModal) return;
    const endpoint = activeTab === 'PURCHASE_ORDER' ? '/suppliers' : '/customers';
    api.get(endpoint, { params: { limit: 100 } })
      .then((res) => {
        setParties(activeTab === 'PURCHASE_ORDER' ? (res.data?.suppliers || []) : (res.data?.customers || []));
      })
      .catch(() => setParties([]));
  }, [showModal, activeTab]);

  useEffect(() => {
    if (!showModal || !productQuery.trim()) {
      setProductOptions([]);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get('/products', { params: { search: productQuery.trim(), limit: 8 } });
        setProductOptions(res.data?.products || []);
      } catch {
        setProductOptions([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [showModal, productQuery]);

  const openCreateModal = () => {
    setEditingDoc(null);
    setPartyId('');
    setPartyName('');
    setItems([{ productId: '', name: '', sku: '', quantity: 1, rate: 0, gstRate: 0 }]);
    setNotes('');
    setShowModal(true);
  };

  const openEditModal = (doc) => {
    setEditingDoc(doc);
    setPartyId(doc.partyId || '');
    setPartyName(doc.partyName || '');
    setItems(
      (doc.items || []).length > 0
        ? doc.items.map((it) => ({
            productId: it.productId || '',
            name: it.name || '',
            sku: it.sku || '',
            quantity: Number(it.quantity) || 1,
            rate: Number(it.rate) || 0,
            gstRate: Number(it.gstRate) || 0
          }))
        : [{ productId: '', name: '', sku: '', quantity: 1, rate: 0, gstRate: 0 }]
    );
    setNotes(doc.notes || '');
    setShowModal(true);
  };

  const addItemRow = () => {
    setItems([...items, { productId: '', name: '', sku: '', quantity: 1, rate: 0, gstRate: 0 }]);
  };

  const updateItem = (index, field, val) => {
    const copy = [...items];
    copy[index][field] = ['quantity', 'rate', 'gstRate'].includes(field) ? (parseFloat(val) || 0) : val;
    if (field === 'name') {
      setProductQuery(val);
      setActiveItemRow(index);
    }
    setItems(copy);
  };

  const pickProductForRow = (index, prod) => {
    const copy = [...items];
    copy[index] = {
      productId: prod._id,
      name: prod.name,
      sku: prod.sku || '',
      quantity: copy[index].quantity || 1,
      rate: activeTab === 'PURCHASE_ORDER' ? (Number(prod.purchasePrice) || 0) : (Number(prod.sellingPrice) || 0),
      gstRate: Number(prod.gstRate) || 0
    };
    setItems(copy);
    setProductOptions([]);
    setActiveItemRow(null);
    setProductQuery('');
  };

  const removeItemRow = (index) => {
    setItems(items.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const cleanedItems = items.map((it) => ({
        ...(it.productId ? { productId: it.productId } : {}),
        name: it.name,
        sku: it.sku || '',
        quantity: Number(it.quantity) || 1,
        rate: Number(it.rate) || 0,
        gstRate: Number(it.gstRate) || 0
      }));

      const payload = {
        type: activeTab,
        partyType: activeTab === 'PURCHASE_ORDER' ? 'Supplier' : 'Customer',
        partyId: partyId || undefined,
        partyName: partyName.trim(),
        items: cleanedItems,
        notes
      };

      const res = editingDoc
        ? await api.put(`/documents/${editingDoc._id}`, payload)
        : await api.post('/documents', payload);

      toast.success(res.message || 'Document saved successfully');
      setShowModal(false);
      setEditingDoc(null);
      fetchDocuments();
    } catch {
      // Handled by axios interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete ${doc.documentNumber}?`)) return;
    try {
      const res = await api.delete(`/documents/${doc._id}`);
      toast.success(res.message || 'Document deleted');
      fetchDocuments();
    } catch {
      // Handled by axios interceptor
    }
  };

  const markConverted = async (docId) => {
    try {
      await api.put(`/documents/${docId}/status`, { status: 'converted' });
      toast.success('Document marked as converted');
      fetchDocuments();
    } catch {
      // Handled by interceptor
    }
  };

  const convertDocument = (doc) => {
    if (doc.type === 'QUOTATION') {
      navigate(`/sales/new?fromDocument=${doc._id}`);
      return;
    }
    if (doc.type === 'PURCHASE_ORDER') {
      navigate(`/purchases/new?fromDocument=${doc._id}`);
      return;
    }
    void markConverted(doc._id);
  };

  const columns = [
    { header: 'Document #', cell: r => <span className="font-mono font-semibold text-blue-600">{r.documentNumber}</span> },
    { header: 'Date', cell: r => new Date(r.date || r.createdAt).toLocaleDateString('en-IN') },
    { header: 'Party Name', key: 'partyName' },
    { header: 'Items', cell: r => <span>{r.items?.length || 0} item(s)</span> },
    { header: 'Grand Total (₹)', cell: r => <span className="font-bold text-gray-900">₹{Number(r.grandTotal || 0).toFixed(2)}</span> },
    {
      header: 'Status', cell: r => (
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${
          r.status === 'converted' ? 'bg-green-100 text-green-700' :
          r.status === 'sent' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'
        }`}>
          {r.status}{r.convertedToInvoice ? ` (${r.convertedToInvoice})` : ''}
        </span>
      )
    },
    {
      header: 'Actions', cell: r => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewDoc(r)}
            className="text-blue-600 hover:text-blue-800 p-1"
            title="View / Print"
          >
            <Printer className="w-4 h-4" />
          </button>
          {r.status !== 'converted' && (
            <>
              <button
                type="button"
                onClick={() => openEditModal(r)}
                className="text-amber-600 hover:text-amber-800 p-1"
                title="Edit document"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => convertDocument(r)}
                className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded text-[11px] font-semibold"
                title={r.type === 'QUOTATION' ? 'Convert to POS Sale' : r.type === 'PURCHASE_ORDER' ? 'Convert to Purchase' : 'Mark Converted'}
              >
                <ArrowRightCircle className="w-3.5 h-3.5" />
                {r.type === 'QUOTATION' ? 'To Sale' : r.type === 'PURCHASE_ORDER' ? 'To Purchase' : 'Convert'}
              </button>
              <button
                type="button"
                onClick={() => handleDelete(r)}
                className="text-red-500 hover:text-red-700 p-1"
                title="Delete document"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
          {r.status === 'converted' && (
            <span className="text-green-600 text-xs flex items-center gap-1 font-medium">
              <CheckCircle className="w-3.5 h-3.5" /> Done
            </span>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Quotations, Orders & Challans</h1>
          <p className="text-xs text-gray-500 mt-0.5">Manage customer estimates, supplier purchase orders, and shipment delivery challans</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
        >
          <PlusCircle className="w-3.5 h-3.5" /> Create {TYPE_LABELS[activeTab]}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-gray-100 p-1 rounded-xl w-full sm:w-fit text-xs font-medium">
        {['QUOTATION', 'PURCHASE_ORDER', 'DELIVERY_CHALLAN'].map(type => (
          <button
            key={type}
            type="button"
            onClick={() => { setActiveTab(type); setPage(1); }}
            className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-lg transition-all ${
              activeTab === type ? 'bg-white text-blue-600 font-bold shadow-sm' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {TYPE_LABELS[type]}s
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400">Loading documents...</div>
      ) : (
        <Table columns={columns} data={documents} />
      )}

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 shrink-0">
              <h2 className="text-sm font-bold text-gray-900">
                {editingDoc ? `Edit ${editingDoc.documentNumber}` : `New ${TYPE_LABELS[activeTab]}`}
              </h2>
              <button type="button" onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-600 font-medium mb-1">
                    Select {activeTab === 'PURCHASE_ORDER' ? 'Supplier' : 'Customer'} (Optional)
                  </label>
                  <select
                    value={partyId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPartyId(val);
                      const found = parties.find((p) => p._id === val);
                      if (found) setPartyName(found.name);
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="">-- Custom / Manual Entry --</option>
                    {parties.map((p) => (
                      <option key={p._id} value={p._id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">
                    {activeTab === 'PURCHASE_ORDER' ? 'Supplier Name *' : 'Customer Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ABC Healthcare"
                    value={partyName}
                    onChange={e => setPartyName(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-gray-700 font-bold">Line Items (type to search products)</label>
                  <button type="button" onClick={addItemRow} className="text-blue-600 hover:underline flex items-center gap-1">
                    + Add item
                  </button>
                </div>

                <div className="space-y-2">
                  {items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center p-2 sm:p-0 border sm:border-0 border-gray-100 rounded-lg relative">
                      <div className="col-span-12 sm:col-span-5 relative">
                        <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2" />
                        <input
                          type="text"
                          required
                          placeholder="Search medicine or type item..."
                          value={it.name}
                          onFocus={() => setActiveItemRow(idx)}
                          onBlur={() => setTimeout(() => setActiveItemRow(null), 180)}
                          onChange={e => updateItem(idx, 'name', e.target.value)}
                          className="w-full pl-8 pr-2 py-1.5 border border-gray-200 rounded-lg text-xs"
                        />
                        {activeItemRow === idx && productOptions.length > 0 && (
                          <div className="absolute left-0 right-0 top-full mt-1 z-40 bg-white border border-gray-200 rounded-lg shadow-lg max-h-44 overflow-y-auto">
                            {productOptions.map((prod) => (
                              <button
                                key={prod._id}
                                type="button"
                                onMouseDown={() => pickProductForRow(idx, prod)}
                                className="w-full px-3 py-2 text-left hover:bg-blue-50 border-b last:border-0 flex justify-between text-xs"
                              >
                                <span className="font-medium truncate">{prod.name}</span>
                                <span className="text-blue-600 font-semibold shrink-0 ml-2">
                                  ₹{activeTab === 'PURCHASE_ORDER' ? prod.purchasePrice : prod.sellingPrice}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <input
                        type="number"
                        min="1"
                        placeholder="Qty"
                        value={it.quantity}
                        onChange={e => updateItem(idx, 'quantity', e.target.value)}
                        className="col-span-4 sm:col-span-2 px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-center"
                      />
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Rate"
                        value={it.rate}
                        onChange={e => updateItem(idx, 'rate', e.target.value)}
                        className="col-span-4 sm:col-span-2 px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-right"
                      />
                      <input
                        type="number"
                        placeholder="GST%"
                        value={it.gstRate}
                        onChange={e => updateItem(idx, 'gstRate', e.target.value)}
                        className={`${items.length > 1 ? 'col-span-3 sm:col-span-2' : 'col-span-4 sm:col-span-3'} px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-center`}
                      />
                      {items.length > 1 && (
                        <button type="button" onClick={() => removeItemRow(idx)} className="col-span-1 flex justify-center text-red-400 hover:text-red-600 p-1">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-gray-600 font-medium mb-1">Notes / Terms</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="e.g. Valid for 15 days from date of issue"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg resize-none"
                />
              </div>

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
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingDoc ? 'Update Document ✓' : `Save ${TYPE_LABELS[activeTab]} ✓`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Document View Modal */}
      {viewDoc && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-gray-100 bg-gray-50 print:hidden">
              <h2 className="text-sm font-bold text-gray-900">
                {TYPE_LABELS[viewDoc.type]} — {viewDoc.documentNumber}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button type="button" onClick={() => setViewDoc(null)}><X className="w-5 h-5 text-gray-400" /></button>
              </div>
            </div>

            <div className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div className="flex justify-between items-start border-b pb-4">
                <div>
                  <p className="text-lg font-bold text-gray-900 uppercase">{TYPE_LABELS[viewDoc.type]}</p>
                  <p className="font-mono text-blue-600 font-semibold">{viewDoc.documentNumber}</p>
                </div>
                <div className="text-right">
                  <p className="text-gray-500">Date: {new Date(viewDoc.date || viewDoc.createdAt).toLocaleDateString('en-IN')}</p>
                  <p className="font-semibold capitalize">Status: {viewDoc.status}</p>
                </div>
              </div>

              <div>
                <p className="text-gray-400 uppercase font-semibold text-[10px]">
                  {viewDoc.type === 'PURCHASE_ORDER' ? 'Supplier' : 'Customer / Party'}
                </p>
                <p className="text-sm font-bold text-gray-900">{viewDoc.partyName}</p>
              </div>

              <table className="w-full border-collapse">
                <thead>
                  <tr className="border-b-2 border-gray-800 text-left">
                    <th className="py-2">#</th>
                    <th className="py-2">Item</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Rate</th>
                    <th className="py-2 text-right">GST%</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {(viewDoc.items || []).map((item, i) => (
                    <tr key={i}>
                      <td className="py-2 text-gray-500">{i + 1}</td>
                      <td className="py-2 font-medium">{item.name}</td>
                      <td className="py-2 text-right">{item.quantity}</td>
                      <td className="py-2 text-right">₹{Number(item.rate || 0).toFixed(2)}</td>
                      <td className="py-2 text-right">{Number(item.gstRate || 0)}%</td>
                      <td className="py-2 text-right font-semibold">₹{Number(item.total || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end pt-2 border-t">
                <div className="w-56 space-y-1">
                  <div className="flex justify-between text-gray-500">
                    <span>Sub Total</span><span>₹{Number(viewDoc.subTotal || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-gray-500">
                    <span>Tax</span><span>₹{Number(viewDoc.totalTax || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-sm text-gray-900 border-t pt-1">
                    <span>Grand Total</span><span>₹{Number(viewDoc.grandTotal || 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {viewDoc.notes && (
                <div className="pt-3 border-t text-gray-600">
                  <span className="font-semibold">Notes: </span>{viewDoc.notes}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default QuotationList;
