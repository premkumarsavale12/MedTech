import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/axios';
import { showSuccess, showError } from '../../utils/swal';
import { Search, Phone, Mail, FileText, UserPlus, X, Pencil, Trash2 } from 'lucide-react';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';

const SuppliersList = () => {
  const { user } = useAuth();
  const isAdmin = ['admin', 'superAdmin'].includes(user?.role);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [ledgerSupplier, setLedgerSupplier] = useState(null);
  const [ledgerData, setLedgerData] = useState([]);

  const [formData, setFormData] = useState({
    name: '', companyName: '', mobile: '', email: '', gstin: '', address: '', city: '', state: '', pincode: ''
  });

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/suppliers', { params: { search, page, limit: 15 } });
      setSuppliers(res.data.suppliers || []);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchSuppliers();
    }, 350);
    return () => clearTimeout(timer);
  }, [search, page]);

  const resetForm = () => {
    setEditingSupplier(null);
    setFormData({ name: '', companyName: '', mobile: '', email: '', gstin: '', address: '', city: '', state: '', pincode: '' });
  };

  const openCreateModal = () => {
    if (!isAdmin) {
      showError('Access denied', 'Only admin users can manage suppliers and vendors.');
      return;
    }
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (supplier) => {
    if (!isAdmin) {
      showError('Access denied', 'Only admin users can manage suppliers and vendors.');
      return;
    }
    setEditingSupplier(supplier);
    setFormData({
      name: supplier.name || '',
      companyName: supplier.companyName || '',
      mobile: supplier.mobile || '',
      email: supplier.email || '',
      gstin: supplier.gstin || '',
      address: supplier.address || '',
      city: supplier.city || '',
      state: supplier.state || '',
      pincode: supplier.pincode || ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      showError('Access denied', 'Only admin users can manage suppliers and vendors.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = { ...formData };
      const res = editingSupplier
        ? await api.put(`/suppliers/${editingSupplier._id}`, payload)
        : await api.post('/suppliers', payload);
      showSuccess(editingSupplier ? 'Supplier updated' : 'Supplier added', res.message || (editingSupplier ? 'Supplier updated successfully.' : 'Supplier created successfully.'));
      setShowModal(false);
      resetForm();
      fetchSuppliers();
    } catch (err) {
      showError(editingSupplier ? 'Failed to update supplier' : 'Failed to add supplier', err?.response?.data?.message || 'Please check the form and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (supplier) => {
    if (!isAdmin) {
      showError('Access denied', 'Only admin users can manage suppliers and vendors.');
      return;
    }
    if (!window.confirm(`Delete supplier ${supplier.name}?`)) return;

    try {
      const res = await api.delete(`/suppliers/${supplier._id}`);
      showSuccess('Supplier deleted', res.message || 'Supplier deleted successfully.');
      fetchSuppliers();
    } catch (err) {
      showError('Delete failed', err?.response?.data?.message || 'Unable to delete supplier.');
    }
  };

  const viewLedger = async (supplier) => {
    setLedgerSupplier(supplier);
    try {
      const res = await api.get(`/suppliers/${supplier._id}/ledger`);
      setLedgerData(res.data.transactions || []);
    } catch {
      setLedgerData([]);
    }
  };

  const columns = [
    {
      header: 'Supplier / Vendor', cell: (r) => (
        <div>
          <p className="font-semibold text-gray-900 text-sm">{r.name}</p>
          <p className="text-xs text-gray-500">{r.companyName || (r.city ? `${r.city}, ${r.state || ''}` : '-')}</p>
        </div>
      )
    },
    {
      header: 'Contact', cell: (r) => (
        <div className="space-y-0.5 text-xs text-gray-600">
          {r.mobile && <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-gray-400" /> {r.mobile}</div>}
          {r.email && <div className="flex items-center gap-1"><Mail className="w-3 h-3 text-gray-400" /> {r.email}</div>}
        </div>
      )
    },
    { header: 'GSTIN', key: 'gstin', cell: r => r.gstin || '-' },
    {
      header: 'Payable Amount (₹)', cell: (r) => (
        <span className={`font-bold text-sm ${r.outstandingBalance > 0 ? 'text-rose-600' : 'text-gray-700'}`}>
          ₹{Number(r.outstandingBalance || 0).toLocaleString('en-IN')}
        </span>
      )
    },
    {
      header: 'Actions', cell: (r) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => viewLedger(r)}
            className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-semibold flex items-center gap-1"
          >
            <FileText className="w-3 h-3" /> Ledger
          </button>
          {isAdmin && (
            <>
              <button
                onClick={() => openEditModal(r)}
                className="text-amber-600 hover:text-amber-800 p-1"
                title="Edit supplier"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                onClick={() => handleDelete(r)}
                className="text-red-600 hover:text-red-800 p-1"
                title="Delete supplier"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Suppliers & Vendors</h1>
          <p className="text-xs text-gray-500 mt-0.5">Manage supply chain partners, purchase invoices, and vendor payables</p>
        </div>
        <button
          onClick={openCreateModal}
          disabled={!isAdmin}
          className={`flex items-center gap-1.5 px-3.5 py-2 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors ${isAdmin ? 'bg-blue-600 hover:bg-blue-700' : 'bg-blue-400 cursor-not-allowed opacity-70'}`}
        >
          <UserPlus className="w-3.5 h-3.5" /> Add Supplier
        </button>
      </div>

      <div className="bg-white p-3.5 rounded-xl border border-gray-100 shadow-sm flex items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by supplier or company name..."
            className="w-full pl-9 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400">Loading suppliers...</div>
      ) : (
        <Table columns={columns} data={suppliers} />
      )}

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      {/* Add Supplier Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b border-gray-100 shrink-0">
              <h2 className="text-base font-bold text-gray-900">{editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}</h2>
              <button type="button" onClick={() => { setShowModal(false); resetForm(); }}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-gray-600 font-medium mb-1">Supplier / Vendor Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-gray-600 font-medium mb-1">Company / Firm Name</label>
                  <input
                    type="text"
                    value={formData.companyName}
                    onChange={e => setFormData({ ...formData, companyName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={formData.mobile}
                    onChange={e => setFormData({ ...formData, mobile: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">GSTIN</label>
                  <input
                    type="text"
                    value={formData.gstin}
                    onChange={e => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                    placeholder="27AAAAA0000A1Z5"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">City</label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={e => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-gray-600 font-medium mb-1">Address</label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={e => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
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
                  disabled={submitting || !isAdmin}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold shadow-sm disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingSupplier ? 'Update Supplier' : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Supplier Ledger Modal */}
      {ledgerSupplier && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 shrink-0">
              <div className="min-w-0 pr-2">
                <h2 className="text-sm font-bold text-gray-900 truncate">{ledgerSupplier.name} — Vendor Statement</h2>
                <p className="text-xs text-rose-600 font-semibold">
                  Outstanding Payable: ₹{Number(ledgerSupplier.outstandingBalance || 0).toLocaleString('en-IN')}
                </p>
              </div>
              <button onClick={() => setLedgerSupplier(null)} className="shrink-0"><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-xs text-left">
                <thead>
                  <tr className="text-gray-400 border-b border-gray-100">
                    <th className="pb-2">Date</th>
                    <th className="pb-2">Type</th>
                    <th className="pb-2">Ref / Details</th>
                    <th className="pb-2 text-right">Debit (Paid)</th>
                    <th className="pb-2 text-right">Credit (Billed)</th>
                    <th className="pb-2 text-right">Payable Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {ledgerData.length > 0 ? (
                    ledgerData.map((l, i) => (
                      <tr key={i} className="hover:bg-gray-50">
                        <td className="py-2 text-gray-600">{new Date(l.createdAt).toLocaleDateString('en-IN')}</td>
                        <td className="py-2 font-semibold text-blue-600">{l.type}</td>
                        <td className="py-2 text-gray-500">{l.notes || l.referenceNumber || '-'}</td>
                        <td className="py-2 text-right font-medium text-green-600">{l.debit ? `₹${l.debit}` : '-'}</td>
                        <td className="py-2 text-right font-medium text-red-600">{l.credit ? `₹${l.credit}` : '-'}</td>
                        <td className="py-2 text-right font-bold text-gray-800">₹{l.balance}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-gray-400">No transactions recorded yet</td>
                    </tr>
                  )}
                </tbody>
              </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default SuppliersList;