import React, { useCallback, useEffect, useState } from 'react';
import api from '../../utils/axios';
import toast from 'react-hot-toast';
import { Layers, Tag, Ruler, Plus, Pencil, Trash2, Search, X } from 'lucide-react';

const TAB_CONFIG = {
  categories: {
    key: 'categories',
    label: 'Categories',
    singular: 'Category',
    endpoint: '/catalog/categories',
    responseKey: 'categories',
    icon: Layers,
    placeholder: 'e.g. Antibiotics, Analgesics, Syrups'
  },
  brands: {
    key: 'brands',
    label: 'Brands',
    singular: 'Brand',
    endpoint: '/catalog/brands',
    responseKey: 'brands',
    icon: Tag,
    placeholder: 'e.g. Cipla, Sun Pharma, Dr. Reddy'
  },
  units: {
    key: 'units',
    label: 'Units',
    singular: 'Unit',
    endpoint: '/catalog/units',
    responseKey: 'units',
    icon: Ruler,
    placeholder: 'e.g. Strip, Bottle, Tablet, Box'
  }
};

const CatalogMasters = () => {
  const [activeTab, setActiveTab] = useState('categories');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const config = TAB_CONFIG[activeTab];

  const fetchItems = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get(config.endpoint, {
        params: search.trim() ? { search: search.trim() } : undefined
      });
      setItems(res.data?.[config.responseKey] || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [config.endpoint, config.responseKey, search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchItems();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchItems]);

  const openCreateModal = () => {
    setEditingItem(null);
    setName('');
    setShortName('');
    setShowModal(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setName(item.name || '');
    setShortName(item.shortName || '');
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingItem(null);
    setName('');
    setShortName('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error(`${config.singular} name is required`);
      return;
    }
    if (activeTab === 'units' && !shortName.trim()) {
      toast.error('Unit short name is required');
      return;
    }

    setSubmitting(true);
    try {
      const payload = activeTab === 'units'
        ? { name: name.trim(), shortName: shortName.trim() }
        : { name: name.trim() };

      const res = editingItem
        ? await api.put(`${config.endpoint}/${editingItem._id}`, payload)
        : await api.post(config.endpoint, payload);

      toast.success(res.message || `${config.singular} saved successfully`);
      closeModal();
      fetchItems();
    } catch {
      // Handled by axios interceptor
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete ${config.singular.toLowerCase()} "${item.name}"?`)) return;

    try {
      const res = await api.delete(`${config.endpoint}/${item._id}`);
      toast.success(res.message || `${config.singular} deleted`);
      fetchItems();
    } catch {
      // Handled by axios interceptor
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Categories, Brands & Units</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Organize medicine categories, pharmaceutical brands, and packaging units
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" /> Add {config.singular}
        </button>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-gray-100 shadow-sm">
        <div className="flex flex-wrap gap-1.5 bg-gray-100 p-1 rounded-xl w-full sm:w-fit text-xs font-medium">
          {Object.values(TAB_CONFIG).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setSearch('');
                }}
                className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg transition-all ${
                  active ? 'bg-white text-blue-600 font-bold shadow-sm' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${config.label.toLowerCase()}...`}
            className="w-full pl-9 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs focus:ring-1 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* List Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                {config.singular} Name
              </th>
              {activeTab === 'units' && (
                <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Short Name
                </th>
              )}
              <th className="px-4 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Created
              </th>
              <th className="px-4 sm:px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {loading ? (
              <tr>
                <td colSpan={activeTab === 'units' ? 4 : 3} className="px-6 py-10 text-center text-xs text-gray-400">
                  Loading {config.label.toLowerCase()}...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={activeTab === 'units' ? 4 : 3} className="px-6 py-10 text-center text-xs text-gray-400">
                  No {config.label.toLowerCase()} found. Click &quot;Add {config.singular}&quot; to create one.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item._id} className="hover:bg-gray-50">
                  <td className="px-4 sm:px-6 py-3 font-medium text-gray-900">{item.name}</td>
                  {activeTab === 'units' && (
                    <td className="px-4 sm:px-6 py-3">
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-xs font-mono font-semibold">
                        {item.shortName}
                      </span>
                    </td>
                  )}
                  <td className="px-4 sm:px-6 py-3 text-xs text-gray-500">
                    {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN') : '-'}
                  </td>
                  <td className="px-4 sm:px-6 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-1 text-amber-600 hover:text-amber-800"
                        title={`Edit ${config.singular}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="p-1 text-red-600 hover:text-red-800"
                        title={`Delete ${config.singular}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex justify-between items-center px-5 py-4 border-b border-gray-100 bg-gray-50">
              <h2 className="text-sm font-bold text-gray-900">
                {editingItem ? `Edit ${config.singular}` : `Add ${config.singular}`}
              </h2>
              <button type="button" onClick={closeModal}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-gray-600 font-medium mb-1">
                  {config.singular} Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={config.placeholder}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {activeTab === 'units' && (
                <div>
                  <label className="block text-gray-600 font-medium mb-1">
                    Short Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    placeholder="e.g. strip, btl, tab, box"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-1 focus:ring-blue-500"
                  />
                </div>
              )}

              <div className="pt-3 border-t border-gray-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : editingItem ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CatalogMasters;
