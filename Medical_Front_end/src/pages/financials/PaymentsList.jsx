import React, { useEffect, useState } from 'react';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import { PlusCircle, ArrowDownLeft, ArrowUpRight, X } from 'lucide-react';

const PaymentsList = () => {
  const [activeTab, setActiveTab] = useState('RECEIPT'); // 'RECEIPT' (Payment In) or 'PAYMENT' (Payment Out)
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // New Payment Modal
  const [showModal, setShowModal] = useState(false);
  const [parties, setParties] = useState([]);
  const [selectedPartyId, setSelectedPartyId] = useState('');
  const [partyName, setPartyName] = useState('');
  const [partyMobile, setPartyMobile] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('cash');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const res = await api.get('/payments', { params: { type: activeTab, page, limit: 15 } });
      setPayments(res.data.payments || []);
      setTotalPages(res.data.totalPages || 1);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchPayments();
  }, [activeTab, page]);

  useEffect(() => {
    if (!showModal) return;
    if (activeTab === 'PAYMENT') {
      const fetchSuppliers = async () => {
        try {
          const res = await api.get('/suppliers', { params: { limit: 100 } });
          setParties(res.data.suppliers || []);
        } catch { setParties([]); }
      };
      fetchSuppliers();
    } else {
      setParties([]);
      setPartyName('');
      setPartyMobile('');
    }
  }, [showModal, activeTab]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        type: activeTab,
        partyType: activeTab === 'RECEIPT' ? 'Customer' : 'Supplier',
        partyId: activeTab === 'RECEIPT' ? null : selectedPartyId,
        partyName: activeTab === 'RECEIPT' ? (partyName.trim() || 'Walk-in Customer') : (selectedPartyId ? parties.find(p => p._id === selectedPartyId)?.name : ''),
        amount: parseFloat(amount),
        paymentMode,
        referenceNumber,
        notes: notes || (activeTab === 'RECEIPT' ? `Receipt from ${partyName || 'customer'}` : '')
      };
      const res = await api.post('/payments', payload);
      toast.success(res.message || 'Payment recorded successfully');
      setShowModal(false);
      setSelectedPartyId('');
      setPartyName('');
      setPartyMobile('');
      setAmount('');
      setReferenceNumber('');
      setNotes('');
      fetchPayments();
    } catch { } finally { setSubmitting(false); }
  };

  const columns = [
    { header: 'Voucher / Receipt #', cell: r => <span className="font-mono font-semibold text-blue-600">{r.paymentNumber}</span> },
    { header: 'Date', cell: r => new Date(r.date || r.createdAt).toLocaleDateString('en-IN') },
    { header: activeTab === 'RECEIPT' ? 'Customer Name' : 'Supplier / Vendor', key: 'partyName' },
    { header: 'Mode', cell: r => <span className="uppercase text-xs font-semibold px-2 py-0.5 bg-gray-100 rounded text-gray-700">{r.paymentMode}</span> },
    { header: 'Reference', cell: r => r.referenceNumber || '-' },
    { header: 'Amount (₹)', cell: r => (
      <span className={`font-bold text-sm ${activeTab === 'RECEIPT' ? 'text-green-600' : 'text-rose-600'}`}>
        ₹{Number(r.amount || 0).toLocaleString('en-IN')}
      </span>
    )}
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Payments & Receipts</h1>
          <p className="text-xs text-gray-500 mt-0.5">Manage customer payment receipts and outward supplier payments</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className={`flex items-center gap-1.5 px-3.5 py-2 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors ${
            activeTab === 'RECEIPT' ? 'bg-green-600 hover:bg-green-700' : 'bg-rose-600 hover:bg-rose-700'
          }`}
        >
          {activeTab === 'RECEIPT' ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
          {activeTab === 'RECEIPT' ? 'Record Payment In (Receipt)' : 'Record Payment Out (Voucher)'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-gray-100 p-1 rounded-xl w-fit text-xs font-medium">
        <button
          onClick={() => { setActiveTab('RECEIPT'); setPage(1); }}
          className={`px-4 py-2 rounded-lg transition-all ${
            activeTab === 'RECEIPT' ? 'bg-white text-green-700 font-bold shadow-sm' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          Payment In (Customer Receipts)
        </button>
        <button
          onClick={() => { setActiveTab('PAYMENT'); setPage(1); }}
          className={`px-4 py-2 rounded-lg transition-all ${
            activeTab === 'PAYMENT' ? 'bg-white text-rose-700 font-bold shadow-sm' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          Payment Out (Supplier Vouchers)
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400">Loading transactions...</div>
      ) : (
        <Table columns={columns} data={payments} />
      )}

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      {/* Record Payment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex justify-between items-center px-6 py-4 border-b border-gray-100 bg-gray-50">
              <h2 className="text-sm font-bold text-gray-900">
                {activeTab === 'RECEIPT' ? 'Record Customer Receipt (Payment In)' : 'Record Supplier Payment (Payment Out)'}
              </h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-3.5 text-xs">
              {activeTab === 'RECEIPT' ? (
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={partyName}
                    onChange={e => setPartyName(e.target.value)}
                    placeholder="Enter customer name"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Select Supplier *</label>
                  <select
                    required
                    value={selectedPartyId}
                    onChange={e => setSelectedPartyId(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="">-- Choose Party --</option>
                    {parties.map(p => (
                      <option key={p._id} value={p._id}>
                        {p.name} (Due: ₹{p.outstandingBalance || 0})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeTab === 'RECEIPT' && (
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={partyMobile}
                    onChange={e => setPartyMobile(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
              )}

              <div>
                <label className="block text-gray-600 font-medium mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-base font-bold text-gray-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={e => setPaymentMode(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank Transfer / IMPS</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Reference / UTR #</label>
                  <input
                    type="text"
                    value={referenceNumber}
                    onChange={e => setReferenceNumber(e.target.value)}
                    placeholder="e.g. UPI Ref"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-600 font-medium mb-1">Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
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
                  className={`px-4 py-2 text-white rounded-lg font-semibold disabled:opacity-50 ${
                    activeTab === 'RECEIPT' ? 'bg-green-600 hover:bg-green-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting ? 'Saving...' : 'Confirm Transaction ✓'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentsList;
