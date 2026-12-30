import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import { ArrowDownLeft, ArrowUpRight, X, Pencil, Trash2 } from 'lucide-react';

const PaymentsList = () => {
  const { user } = useAuth();
  const isAdmin = ['admin', 'superAdmin'].includes(user?.role);
  const [activeTab, setActiveTab] = useState('RECEIPT'); 
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // New Payment Modal
  const [showModal, setShowModal] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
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
      const fetchCustomers = async () => {
        try {
          const res = await api.get('/customers', { params: { limit: 100 } });
          setParties(res.data.customers || []);
        } catch { setParties([]); }
      };
      fetchCustomers();
    }
  }, [showModal, activeTab]);

  const resetForm = () => {
    setEditingPayment(null);
    setSelectedPartyId('');
    setPartyName('');
    setPartyMobile('');
    setAmount('');
    setReferenceNumber('');
    setNotes('');
  };

  const openCreateModal = () => {
    if (!isAdmin) {
      toast.error('Only admin users can record payments and receipts');
      return;
    }
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (payment) => {
    if (!isAdmin) {
      toast.error('Only admin users can edit payments and receipts');
      return;
    }

    setEditingPayment(payment);
    setSelectedPartyId(payment.partyId || '');
    setPartyName(payment.partyName || '');
    setPartyMobile('');
    setAmount(payment.amount || '');
    setPaymentMode(payment.paymentMode || 'cash');
    setReferenceNumber(payment.referenceNumber || '');
    setNotes(payment.notes || '');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      toast.error('Only admin users can record payments and receipts');
      return;
    }

    setSubmitting(true);
    try {
      const selectedCustomer = activeTab === 'RECEIPT' && selectedPartyId
        ? parties.find(p => p._id === selectedPartyId)
        : null;
      const selectedSupplier = activeTab === 'PAYMENT' && selectedPartyId
        ? parties.find(p => p._id === selectedPartyId)
        : null;

      const payload = {
        type: activeTab,
        partyType: activeTab === 'RECEIPT' ? 'Customer' : 'Supplier',
        partyId: selectedPartyId || null,
        partyName: activeTab === 'RECEIPT'
          ? (selectedCustomer?.name || partyName.trim() || 'Walk-in Customer')
          : (selectedSupplier?.name || ''),
        amount: parseFloat(amount),
        paymentMode,
        referenceNumber,
        notes: notes || (activeTab === 'RECEIPT' ? `Receipt from ${selectedCustomer?.name || partyName || 'customer'}` : '')
      };

      const res = editingPayment
        ? await api.put(`/payments/${editingPayment._id}`, payload)
        : await api.post('/payments', payload);

      toast.success(res.message || (editingPayment ? 'Payment updated successfully' : 'Payment recorded successfully'));
      setShowModal(false);
      resetForm();
      fetchPayments();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to save payment record');
    } finally { setSubmitting(false); }
  };

  const handleDelete = async (payment) => {
    if (!isAdmin) {
      toast.error('Only admin users can delete payments and receipts');
      return;
    }

    if (!window.confirm(`Delete ${payment.paymentNumber}?`)) return;

    try {
      const res = await api.delete(`/payments/${payment._id}`);
      toast.success(res.message || 'Payment deleted successfully');
      fetchPayments();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to delete payment record');
    }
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
    )},
    ...(isAdmin ? [{
      header: 'Actions',
      cell: r => (
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => openEditModal(r)} className="text-amber-600 hover:text-amber-800" title="Edit payment">
            <Pencil className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => handleDelete(r)} className="text-red-600 hover:text-red-800" title="Delete payment">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }] : [])
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Payments & Receipts</h1>
          <p className="text-xs text-gray-500 mt-0.5">Manage customer payment receipts and outward supplier payments</p>
        </div>
        <button
          onClick={openCreateModal}
          disabled={!isAdmin}
          className={`flex items-center gap-1.5 px-3.5 py-2 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors ${
            activeTab === 'RECEIPT' ? 'bg-green-600 hover:bg-green-700' : 'bg-rose-600 hover:bg-rose-700'
          } ${!isAdmin ? 'opacity-60 cursor-not-allowed' : ''}`}
        >
          {activeTab === 'RECEIPT' ? <ArrowDownLeft className="w-3.5 h-3.5" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
          {activeTab === 'RECEIPT' ? 'Record Payment In (Receipt)' : 'Record Payment Out (Voucher)'}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-gray-100 p-1 rounded-xl w-full sm:w-fit text-xs font-medium">
        <button
          onClick={() => { setActiveTab('RECEIPT'); setPage(1); }}
          className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-lg transition-all ${
            activeTab === 'RECEIPT' ? 'bg-white text-green-700 font-bold shadow-sm' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          Payment In (Customer Receipts)
        </button>
        <button
          onClick={() => { setActiveTab('PAYMENT'); setPage(1); }}
          className={`flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-lg transition-all ${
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
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 shrink-0">
              <h2 className="text-sm font-bold text-gray-900">
                {editingPayment
                  ? (activeTab === 'RECEIPT' ? 'Edit Customer Receipt' : 'Edit Supplier Payment')
                  : (activeTab === 'RECEIPT' ? 'Record Customer Receipt (Payment In)' : 'Record Supplier Payment (Payment Out)')}
              </h2>
              <button type="button" onClick={() => { setShowModal(false); resetForm(); }}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-3.5 text-xs overflow-y-auto flex-1">
              {activeTab === 'RECEIPT' ? (
                <>
                  <div>
                    <label className="block text-gray-600 font-medium mb-1">Registered Customer (Optional)</label>
                    <select
                      value={selectedPartyId}
                      onChange={e => {
                        const custId = e.target.value;
                        setSelectedPartyId(custId);
                        const found = parties.find(p => p._id === custId);
                        if (found) {
                          setPartyName(found.name);
                          setPartyMobile(found.mobile || '');
                        }
                      }}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                    >
                      <option value="">-- Walk-in / Custom Customer --</option>
                      {parties.map(p => (
                        <option key={p._id} value={p._id}>
                          {p.name} (Due: ₹{Number(p.outstandingBalance || 0).toFixed(2)})
                        </option>
                      ))}
                    </select>
                  </div>
                  {!selectedPartyId && (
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
                  )}
                </>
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  onClick={() => { setShowModal(false); resetForm(); }}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !isAdmin}
                  className={`px-4 py-2 text-white rounded-lg font-semibold disabled:opacity-50 ${
                    activeTab === 'RECEIPT' ? 'bg-green-600 hover:bg-green-700' : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting ? 'Saving...' : editingPayment ? 'Update Transaction ✓' : 'Confirm Transaction ✓'}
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