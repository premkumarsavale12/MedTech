import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../utils/axios';
import { showSuccess, showError } from '../../utils/swal';
import { Search, Phone, Mail, FileText, UserPlus, X, Pencil, Trash2, Stethoscope } from 'lucide-react';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';

const INITIAL_FORM = {
  name: '',
  mobile: '',
  email: '',
  gstin: '',
  doctorName: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  notes: ''
};

const CustomersList = () => {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [onlyDue, setOnlyDue] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const [ledgerCustomer, setLedgerCustomer] = useState(null);
  const [ledgerData, setLedgerData] = useState([]);
  const [ledgerSummary, setLedgerSummary] = useState(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerTotalPages, setLedgerTotalPages] = useState(1);

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/customers', {
        params: {
          search: search.trim() || undefined,
          hasDue: onlyDue ? 'true' : undefined,
          page,
          limit: 15
        }
      });
      setCustomers(res.data.customers || []);
      setTotalPages(res.data.totalPages || 1);
    } catch {
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, [onlyDue, page, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers();
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchCustomers]);

  const resetForm = () => {
    setEditingCustomer(null);
    setFormData(INITIAL_FORM);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (customer) => {
    setEditingCustomer(customer);
    setFormData({
      name: customer.name || '',
      mobile: customer.mobile || '',
      email: customer.email || '',
      gstin: customer.gstin || '',
      doctorName: customer.doctorName || '',
      address: customer.address || '',
      city: customer.city || '',
      state: customer.state || '',
      pincode: customer.pincode || '',
      notes: customer.notes || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showError('Validation error', 'Customer name is required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = editingCustomer
        ? await api.put(`/customers/${editingCustomer._id}`, formData)
        : await api.post('/customers', formData);

      showSuccess(
        editingCustomer ? 'Customer updated' : 'Customer added',
        res.message || 'Customer saved successfully.'
      );
      setShowModal(false);
      resetForm();
      fetchCustomers();
    } catch {
      // Handled by axios interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (customer) => {
    if (!window.confirm(`Delete customer "${customer.name}"?`)) return;

    try {
      const res = await api.delete(`/customers/${customer._id}`);
      showSuccess('Customer deleted', res.message || 'Customer deleted successfully.');
      fetchCustomers();
    } catch {
      // Handled by axios interceptor
    }
  };

  const loadLedger = async (customer, nextPage = 1) => {
    setLedgerCustomer(customer);
    setLedgerPage(nextPage);
    setLedgerLoading(true);
    try {
      const res = await api.get(`/customers/${customer._id}/ledger`, {
        params: { page: nextPage, limit: 15 }
      });
      setLedgerData(res.data.transactions || []);
      setLedgerSummary(res.data.summary || null);
      setLedgerTotalPages(res.data.totalPages || 1);
    } catch {
      setLedgerData([]);
      setLedgerSummary(null);
    } finally {
      setLedgerLoading(false);
    }
  };

  const columns = [
    {
      header: 'Customer / Patient',
      cell: (r) => (
        <div>
          <p className="font-semibold text-gray-900 text-sm">{r.name}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
            {(r.city || r.state) && <span>{[r.city, r.state].filter(Boolean).join(', ')}</span>}
            {r.doctorName && (
              <span className="inline-flex items-center gap-1 text-blue-600">
                <Stethoscope className="w-3 h-3" /> {r.doctorName}
              </span>
            )}
          </div>
        </div>
      )
    },
    {
      header: 'Contact',
      cell: (r) => (
        <div className="space-y-0.5 text-xs text-gray-600">
          {r.mobile && <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-gray-400" /> {r.mobile}</div>}
          {r.email && <div className="flex items-center gap-1"><Mail className="w-3 h-3 text-gray-400" /> {r.email}</div>}
          {!r.mobile && !r.email && <span className="text-gray-400">-</span>}
        </div>
      )
    },
    { header: 'GSTIN', cell: (r) => r.gstin || '-' },
    {
      header: 'Receivable (₹)',
      cell: (r) => (
        <span className={`font-bold text-sm ${r.outstandingBalance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
          ₹{Number(r.outstandingBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      )
    },
    {
      header: 'Actions',
      cell: (r) => (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadLedger(r, 1)}
            className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-semibold flex items-center gap-1"
          >
            <FileText className="w-3 h-3" /> Ledger
          </button>
          <button
            type="button"
            onClick={() => openEditModal(r)}
            className="text-amber-600 hover:text-amber-800 p-1"
            title="Edit customer"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleDelete(r)}
            className="text-red-600 hover:text-red-800 p-1"
            title="Delete customer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Customers & Ledger</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Manage customer directory, GST details, receivables, and full transaction ledger
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
        >
          <UserPlus className="w-3.5 h-3.5" /> Add Customer
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-3.5 rounded-xl border border-gray-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by name, mobile, email, or GSTIN..."
            className="w-full pl-9 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={onlyDue}
            onChange={(e) => { setOnlyDue(e.target.checked); setPage(1); }}
            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          Pending dues only
        </label>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400">Loading customers...</div>
      ) : (
        <Table columns={columns} data={customers} />
      )}

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      {/* Add / Edit Customer Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b border-gray-100 shrink-0">
              <h2 className="text-base font-bold text-gray-900">
                {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
              </h2>
              <button type="button" onClick={() => { setShowModal(false); resetForm(); }}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-3.5 text-xs overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-gray-600 font-medium mb-1">Customer / Patient Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Mobile</label>
                  <input
                    type="tel"
                    value={formData.mobile}
                    onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">GSTIN (B2B)</label>
                  <input
                    type="text"
                    value={formData.gstin}
                    onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Prescribing Doctor</label>
                  <input
                    type="text"
                    value={formData.doctorName}
                    onChange={(e) => setFormData({ ...formData, doctorName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-gray-600 font-medium mb-1">Address</label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">City</label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">State</label>
                  <input
                    type="text"
                    value={formData.state}
                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Pincode</label>
                  <input
                    type="text"
                    value={formData.pincode}
                    onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Notes</label>
                  <input
                    type="text"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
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
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingCustomer ? 'Update Customer' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Ledger Modal */}
      {ledgerCustomer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 shrink-0">
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  Customer Ledger — {ledgerCustomer.name}
                </h2>
                <p className="text-[11px] text-gray-500">
                  {ledgerCustomer.mobile || 'No mobile'} {ledgerCustomer.gstin ? `· GSTIN: ${ledgerCustomer.gstin}` : ''}
                </p>
              </div>
              <button type="button" onClick={() => setLedgerCustomer(null)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {ledgerSummary && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 border-b border-gray-100 text-xs shrink-0">
                <div className="bg-white p-2.5 rounded-lg border border-gray-100">
                  <p className="text-gray-400">Invoices</p>
                  <p className="font-bold text-gray-900 text-sm">{ledgerSummary.invoiceCount}</p>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-gray-100">
                  <p className="text-gray-400">Total Billed</p>
                  <p className="font-bold text-gray-900 text-sm">₹{ledgerSummary.totalBilled.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-gray-100">
                  <p className="text-gray-400">Total Paid</p>
                  <p className="font-bold text-emerald-600 text-sm">₹{ledgerSummary.totalPaid.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-gray-100">
                  <p className="text-gray-400">Outstanding Due</p>
                  <p className={`font-bold text-sm ${ledgerSummary.outstandingBalance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                    ₹{ledgerSummary.outstandingBalance.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 text-xs">
              {ledgerLoading ? (
                <p className="text-center py-8 text-gray-400">Loading ledger...</p>
              ) : ledgerData.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left">
                    <thead>
                      <tr className="border-b text-gray-400">
                        <th className="py-2 pr-2">Date</th>
                        <th className="py-2 pr-2">Ref #</th>
                        <th className="py-2 pr-2">Type</th>
                        <th className="py-2 pr-2">Notes</th>
                        <th className="py-2 pr-2 text-right">Billed (Dr)</th>
                        <th className="py-2 pr-2 text-right">Received (Cr)</th>
                        <th className="py-2 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {ledgerData.map((tx) => (
                        <tr key={tx._id} className="hover:bg-gray-50">
                          <td className="py-2.5 pr-2 whitespace-nowrap">{new Date(tx.createdAt).toLocaleDateString('en-IN')}</td>
                          <td className="py-2.5 pr-2 font-mono text-blue-600 whitespace-nowrap">{tx.referenceNumber || '-'}</td>
                          <td className="py-2.5 pr-2">
                            <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-700 text-[10px] font-semibold">
                              {tx.type}
                            </span>
                          </td>
                          <td className="py-2.5 pr-2 text-gray-600 max-w-[180px] truncate">{tx.notes || '-'}</td>
                          <td className="py-2.5 pr-2 text-right text-rose-600 font-medium">
                            {tx.debit > 0 ? `₹${Number(tx.debit).toFixed(2)}` : '-'}
                          </td>
                          <td className="py-2.5 pr-2 text-right text-emerald-600 font-medium">
                            {tx.credit > 0 ? `₹${Number(tx.credit).toFixed(2)}` : '-'}
                          </td>
                          <td className="py-2.5 text-right font-bold text-gray-900">
                            ₹{Number(tx.balance || 0).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-center py-8 text-gray-400">No ledger transactions found for this customer.</p>
              )}

              {ledgerTotalPages > 1 && (
                <div className="mt-4">
                  <Pagination
                    currentPage={ledgerPage}
                    totalPages={ledgerTotalPages}
                    onPageChange={(next) => loadLedger(ledgerCustomer, next)}
                  />
                </div>
              )}
            </div>

            <div className="px-4 sm:px-6 py-3 border-t border-gray-100 bg-gray-50 flex justify-between items-center shrink-0">
              <Link
                to="/financials/payments"
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Record Customer Receipt →
              </Link>
              <button
                type="button"
                onClick={() => setLedgerCustomer(null)}
                className="px-4 py-1.5 bg-white border border-gray-200 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomersList;
