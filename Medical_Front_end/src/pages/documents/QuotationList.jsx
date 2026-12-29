import React, { useEffect, useState } from 'react';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import { PlusCircle, X, CheckCircle } from 'lucide-react';

const QuotationList = () => {
  const [activeTab, setActiveTab] = useState('QUOTATION');
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [partyName, setPartyName] = useState('');
  const [items, setItems] = useState([{ name: '', quantity: 1, rate: 0, gstRate: 0 }]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/documents', { params: { type: activeTab, page, limit: 15 } });
      setDocuments(res.data.documents || []);
      setTotalPages(res.data.totalPages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchDocuments();
  }, [activeTab, page]);

  const addItemRow = () => {
    setItems([...items, { name: '', quantity: 1, rate: 0, gstRate: 0 }]);
  };

  const updateItem = (index, field, val) => {
    const copy = [...items];
    copy[index][field] = field === 'quantity' || field === 'rate' || field === 'gstRate' ? parseFloat(val) || 0 : val;
    setItems(copy);
  };

  const removeItemRow = (index) => {
    setItems(items.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        type: activeTab,
        partyName,
        items,
        notes
      };
      const res = await api.post('/documents', payload);
      toast.success(res.message || 'Document created successfully');
      setShowModal(false);
      setPartyName('');
      setItems([{ name: '', quantity: 1, rate: 0, gstRate: 0 }]);
      setNotes('');
      fetchDocuments();
    } catch { } finally { setSubmitting(false); }
  };

  const markConverted = async (docId) => {
    try {
      await api.put(`/documents/${docId}/status`, { status: 'converted' });
      toast.success('Document marked as converted to Invoice');
      fetchDocuments();
    } catch { }
  };

  const columns = [
    { header: 'Document #', cell: r => <span className="font-mono font-semibold text-blue-600">{r.documentNumber}</span> },
    { header: 'Date', cell: r => new Date(r.date || r.createdAt).toLocaleDateString('en-IN') },
    { header: 'Party Name', key: 'partyName' },
    { header: 'Items', cell: r => <span>{r.items?.length || 0} item(s)</span> },
    { header: 'Grand Total (₹)', cell: r => <span className="font-bold text-gray-900">₹{r.grandTotal?.toFixed(2)}</span> },
    {
      header: 'Status', cell: r => (
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${r.status === 'converted' ? 'bg-green-100 text-green-700' :
          r.status === 'sent' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-700'
          }`}>
          {r.status}
        </span>
      )
    },
    {
      header: 'Action', cell: r => (
        r.status !== 'converted' ? (
          <button
            onClick={() => markConverted(r._id)}
            className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-[11px] font-medium"
          >
            Mark Converted
          </button>
        ) : (
          <span className="text-green-600 text-xs flex items-center gap-1 font-medium">
            <CheckCircle className="w-3.5 h-3.5" /> Invoiced
          </span>
        )
      )
    }
  ];

  const typeLabels = {
    QUOTATION: 'Quotation / Estimate',
    PURCHASE_ORDER: 'Purchase Order',
    DELIVERY_CHALLAN: 'Delivery Challan'
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Quotations, Orders & Challans</h1>
          <p className="text-xs text-gray-500 mt-0.5">Manage customer estimates, supplier purchase orders, and shipment delivery challans</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
        >
          <PlusCircle className="w-3.5 h-3.5" /> Create {typeLabels[activeTab]}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-gray-100 p-1 rounded-xl w-full sm:w-fit text-xs font-medium">
        {['QUOTATION', 'PURCHASE_ORDER', 'DELIVERY_CHALLAN'].map(type => (
          <button
            key={type}
            onClick={() => { setActiveTab(type); setPage(1); }}
            className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-lg transition-all ${activeTab === type ? 'bg-white text-blue-600 font-bold shadow-sm' : 'text-gray-500 hover:text-gray-800'
              }`}
          >
            {typeLabels[type]}s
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

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 shrink-0">
              <h2 className="text-sm font-bold text-gray-900">New {typeLabels[activeTab]}</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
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

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-gray-700 font-bold">Line Items</label>
                  <button type="button" onClick={addItemRow} className="text-blue-600 hover:underline flex items-center gap-1">
                    + Add item
                  </button>
                </div>

                <div className="space-y-2">
                  {items.map((it, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center p-2 sm:p-0 border sm:border-0 border-gray-100 rounded-lg">
                      <input
                        type="text"
                        required
                        placeholder="Item name / description"
                        value={it.name}
                        onChange={e => updateItem(idx, 'name', e.target.value)}
                        className="col-span-12 sm:col-span-5 px-3 py-1.5 border border-gray-200 rounded-lg text-xs"
                      />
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
                  {submitting ? 'Creating...' : `Save ${typeLabels[activeTab]} ✓`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default QuotationList;