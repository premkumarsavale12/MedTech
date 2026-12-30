import React, { useEffect, useState } from 'react';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import Table from '../../components/ui/Table';
import Pagination from '../../components/ui/Pagination';
import { PlusCircle, X, Pencil, Trash2, Tags } from 'lucide-react';

const ExpenseList = () => {
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalAmount, setTotalAmount] = useState(0);

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [formData, setFormData] = useState({
    categoryId: '', categoryName: '', amount: '', paymentMode: 'cash', referenceNumber: '', notes: '', date: ''
  });
  const [submitting, setSubmitting] = useState(false);

  // Category management modal
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCat, setEditingCat] = useState(null);
  const [savingCat, setSavingCat] = useState(false);

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const res = await api.get('/expenses', {
        params: { categoryId: selectedCategory, page, limit: 15 }
      });
      setExpenses(res.data.expenses || []);
      setTotalPages(res.data.totalPages || 1);
      setTotalAmount(res.data.totalAmount || 0);
    } catch { } finally { setLoading(false); }
  };

  const fetchCategories = async () => {
    try {
      const res = await api.get('/expenses/categories');
      setCategories(res.data.categories || []);
    } catch { }
  };

  useEffect(() => {
    fetchExpenses();
    fetchCategories();
  }, [selectedCategory, page]);

  const resetForm = () => {
    setFormData({
      categoryId: '',
      categoryName: '',
      amount: '',
      paymentMode: 'cash',
      referenceNumber: '',
      notes: '',
      date: ''
    });
    setEditingExpense(null);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const openEditModal = (expense) => {
    setEditingExpense(expense);
    setFormData({
      categoryId: expense.categoryId || '',
      categoryName: expense.categoryName || '',
      amount: expense.amount || '',
      paymentMode: expense.paymentMode || 'cash',
      referenceNumber: expense.referenceNumber || '',
      notes: expense.notes || '',
      date: expense.date ? new Date(expense.date).toISOString().slice(0, 10) : ''
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const cat = categories.find(c => c._id === formData.categoryId);
      const payload = {
        ...formData,
        categoryName: cat?.name || formData.categoryName || 'General',
        amount: Number(formData.amount),
        date: formData.date || new Date().toISOString()
      };

      const res = editingExpense
        ? await api.put(`/expenses/${editingExpense._id}`, payload)
        : await api.post('/expenses', payload);

      toast.success(res.message || (editingExpense ? 'Expense updated successfully' : 'Expense recorded successfully'));
      setShowModal(false);
      resetForm();
      fetchExpenses();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to save expense');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (expense) => {
    if (!window.confirm(`Delete ${expense.expenseNumber}?`)) return;

    try {
      const res = await api.delete(`/expenses/${expense._id}`);
      toast.success(res.message || 'Expense deleted successfully');
      fetchExpenses();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to delete expense');
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) {
      toast.error('Category name is required');
      return;
    }
    setSavingCat(true);
    try {
      const res = editingCat
        ? await api.put(`/expenses/categories/${editingCat._id}`, { name: newCategoryName.trim() })
        : await api.post('/expenses/categories', { name: newCategoryName.trim() });
      toast.success(res.message || 'Category saved');
      setNewCategoryName('');
      setEditingCat(null);
      fetchCategories();
    } catch {
      // Handled by interceptor
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`Delete expense category "${cat.name}"?`)) return;
    try {
      const res = await api.delete(`/expenses/categories/${cat._id}`);
      toast.success(res.message || 'Category deleted');
      if (selectedCategory === cat._id) setSelectedCategory('');
      fetchCategories();
    } catch {
      // Handled by interceptor
    }
  };

  const columns = [
    { header: 'Expense #', cell: r => <span className="font-mono font-semibold text-blue-600">{r.expenseNumber}</span> },
    { header: 'Date', cell: r => new Date(r.date || r.createdAt).toLocaleDateString('en-IN') },
    { header: 'Category', cell: r => <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">{r.categoryName}</span> },
    { header: 'Mode', cell: r => <span className="uppercase text-xs font-medium text-gray-600">{r.paymentMode}</span> },
    { header: 'Notes', key: 'notes', cell: r => r.notes || '-' },
    { header: 'Amount (₹)', cell: r => <span className="font-bold text-sm text-red-600">₹{Number(r.amount || 0).toLocaleString('en-IN')}</span> },
    { header: 'Actions', cell: r => (
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => openEditModal(r)} className="text-amber-600 hover:text-amber-800" title="Edit expense">
          <Pencil className="w-4 h-4" />
        </button>
        <button type="button" onClick={() => handleDelete(r)} className="text-red-600 hover:text-red-800" title="Delete expense">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    ) }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Business Expenses</h1>
          <p className="text-xs text-gray-500 mt-0.5">Track daily operational costs, rent, electricity, and salaries</p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
        >
          <PlusCircle className="w-3.5 h-3.5" /> Record Expense
        </button>
      </div>

      {/* Filter and Total bar */}
      <div className="bg-white p-3.5 rounded-xl border border-gray-100 shadow-sm flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <label className="text-xs text-gray-500 shrink-0">Filter Category:</label>
          <select
            value={selectedCategory}
            onChange={e => setSelectedCategory(e.target.value)}
            className="flex-1 sm:flex-initial border border-gray-200 rounded-lg px-3 py-1.5 text-xs bg-white focus:ring-1 focus:ring-blue-500"
          >
            <option value="">All Categories</option>
            {categories.map(c => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="text-xs">
          <span className="text-gray-500 mr-2">Total Expenses:</span>
          <span className="text-base font-bold text-red-600">₹{totalAmount.toLocaleString('en-IN')}</span>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400">Loading expenses...</div>
      ) : (
        <Table columns={columns} data={expenses} />
      )}

      {totalPages > 1 && (
        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
      )}

      {/* Record Expense Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 shrink-0">
              <h2 className="text-sm font-bold text-gray-900">{editingExpense ? 'Edit Expense' : 'Record Operational Expense'}</h2>
              <button type="button" onClick={() => { setShowModal(false); resetForm(); }}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-3.5 text-xs overflow-y-auto flex-1">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-gray-600 font-medium">Expense Category *</label>
                  <button
                    type="button"
                    onClick={() => { setShowCategoryModal(true); setEditingCat(null); setNewCategoryName(''); }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline"
                  >
                    <Tags className="w-3 h-3" /> Manage Categories
                  </button>
                </div>
                <select
                  required
                  value={formData.categoryId}
                  onChange={e => setFormData({ ...formData, categoryId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                >
                  <option value="">-- Select Category --</option>
                  {categories.map(c => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-gray-600 font-medium mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={formData.amount}
                  onChange={e => setFormData({ ...formData, amount: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-base font-bold text-gray-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Payment Mode</label>
                  <select
                    value={formData.paymentMode}
                    onChange={e => setFormData({ ...formData, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="bank">Bank</option>
                    <option value="card">Card</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-600 font-medium mb-1">Ref / Receipt #</label>
                  <input
                    type="text"
                    value={formData.referenceNumber}
                    onChange={e => setFormData({ ...formData, referenceNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-600 font-medium mb-1">Notes / Description</label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={e => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="e.g. Paid office rent for the month"
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg resize-none"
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
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingExpense ? 'Update Expense ✓' : 'Save Expense ✓'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Category Management Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-gray-100 bg-gray-50 shrink-0">
              <h2 className="text-sm font-bold text-gray-900">Manage Expense Categories</h2>
              <button type="button" onClick={() => setShowCategoryModal(false)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs overflow-y-auto flex-1">
              <form onSubmit={handleSaveCategory} className="flex gap-2">
                <input
                  type="text"
                  required
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="Enter category name..."
                  className="flex-1 px-3 py-2 border border-gray-200 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={savingCat}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {savingCat ? 'Saving...' : editingCat ? 'Update' : 'Add'}
                </button>
              </form>
              <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden">
                {categories.map((cat) => (
                  <div key={cat._id} className="flex items-center justify-between px-3 py-2.5 bg-white hover:bg-gray-50">
                    <span className="font-medium text-gray-800">{cat.name}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => { setEditingCat(cat); setNewCategoryName(cat.name); }}
                        className="text-amber-600 hover:text-amber-800 p-1"
                        title="Edit category"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        className="text-red-500 hover:text-red-700 p-1"
                        title="Delete category"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default ExpenseList;