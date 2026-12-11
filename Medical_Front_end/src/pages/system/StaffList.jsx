import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import Table from '../../components/ui/Table';
import { UserPlus, X } from 'lucide-react';

const StaffList = () => {
  const { user } = useAuth();
  const isAdmin = ['admin', 'superAdmin'].includes(user?.role);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '', email: '', mobile: '', password: '', role: 'staff'
  });

  const fetchStaff = async () => {
    try {
      setLoading(true);
      const res = await api.get('/staff');
      setStaff(res.data.staff || []);
    } catch { } finally { setLoading(false); }
  };

  useEffect(() => {
    fetchStaff();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      toast.error('Only admin users can create new staff accounts');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/staff', formData);
      toast.success(res.message || 'Staff member added');
      setShowModal(false);
      setFormData({ name: '', email: '', mobile: '', password: '', role: 'staff' });
      fetchStaff();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Failed to create staff account');
    } finally { setSubmitting(false); }
  };

  const toggleStatus = async (user) => {
    const newStatus = user.status === 'active' ? 'inactive' : 'active';
    try {
      await api.put(`/staff/${user._id}`, { status: newStatus });
      toast.success(`User set to ${newStatus}`);
      fetchStaff();
    } catch { }
  };

  const roleColors = {
    superAdmin: 'bg-purple-100 text-purple-800',
    admin: 'bg-blue-100 text-blue-800',
    manager: 'bg-teal-100 text-teal-800',
    accountant: 'bg-amber-100 text-amber-800',
    cashier: 'bg-green-100 text-green-800',
    staff: 'bg-gray-100 text-gray-800'
  };

  const columns = [
    {
      header: 'Employee / User', cell: r => (
        <div>
          <p className="font-semibold text-gray-900">{r.name}</p>
          <p className="text-[11px] text-gray-400">{r.email}</p>
        </div>
      )
    },
    { header: 'Mobile', key: 'mobile', cell: r => r.mobile || '-' },
    {
      header: 'Assigned Role', cell: r => (
        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${roleColors[r.role] || 'bg-gray-100'}`}>
          {r.role}
        </span>
      )
    },
    {
      header: 'Status', cell: r => (
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${r.status === 'active' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
          }`}>
          {r.status}
        </span>
      )
    },
    {
      header: 'Action', cell: r => (
        <button
          onClick={() => toggleStatus(r)}
          className="px-2.5 py-1 rounded text-xs font-medium border border-gray-200 hover:bg-gray-50"
        >
          {r.status === 'active' ? 'Deactivate' : 'Activate'}
        </button>
      )
    }
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Staff & Roles Management</h1>
          <p className="text-xs text-gray-500 mt-0.5">Control staff logins, assign permissions, and track active users</p>
        </div>
        <button
          onClick={() => {
            if (!isAdmin) {
              toast.error('Only admin users can create new staff accounts');
              return;
            }
            setShowModal(true);
          }}
          disabled={!isAdmin}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold shadow-sm transition-colors ${isAdmin ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-blue-300 text-white cursor-not-allowed opacity-70'}`}
        >
          <UserPlus className="w-3.5 h-3.5" /> Add Team Member
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-gray-400">Loading staff...</div>
      ) : (
        <Table columns={columns} data={staff} />
      )}

      {/* Add Staff Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50 flex justify-between items-center shrink-0">
              <h2 className="text-sm font-bold text-gray-900">Add Staff Member</h2>
              <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-3.5 text-xs overflow-y-auto flex-1">
              <div>
                <label className="block text-gray-600 font-medium mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-gray-600 font-medium mb-1">Email Address (Login ID) *</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={e => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-gray-600 font-medium mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required
                  value={formData.mobile}
                  onChange={e => setFormData({ ...formData, mobile: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-gray-600 font-medium mb-1">Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={formData.password}
                  onChange={e => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-gray-600 font-medium mb-1">Role / Permissions *</label>
                <select
                  value={formData.role}
                  onChange={e => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg bg-white"
                >
                  <option value="cashier">Cashier (POS & Billing only)</option>
                  <option value="accountant">Accountant (Billing, Payments, Reports)</option>
                  <option value="manager">Manager (Inventory, Purchases, Billing, Reports)</option>
                  <option value="admin">Administrator (Full Access)</option>
                  <option value="staff">Staff (Standard)</option>
                </select>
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
                  disabled={submitting || !isAdmin}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Account ✓'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default StaffList;