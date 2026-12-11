import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Building2, MapPin, Pencil, Plus, RefreshCw, Trash2, Warehouse } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../utils/axios';

const emptyGodown = { name: '', location: '', managerName: '', contactNumber: '', isDefault: false };

const Godowns = () => {
  const [godowns, setGodowns] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [stock, setStock] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [godownForm, setGodownForm] = useState(emptyGodown);
  const [editingId, setEditingId] = useState('');
  const [transfer, setTransfer] = useState({ productId: '', destinationGodownId: '', quantity: '', notes: '' });
  const [allocation, setAllocation] = useState({ productId: '', quantity: '' });

  const selectedGodown = useMemo(() => godowns.find((godown) => godown._id === selectedId), [godowns, selectedId]);
  const availableDestinations = useMemo(
    () => godowns.filter((godown) => godown._id !== selectedId),
    [godowns, selectedId]
  );

  const loadGodowns = useCallback(async () => {
    try {
      const response = await api.get('/inventory/godowns');
      const items = response.data?.godowns || [];
      setGodowns(items);
      setSelectedId((current) => items.some((item) => item._id === current)
        ? current
        : (items.find((item) => item.isDefault) || items[0])?._id || '');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load godowns');
    }
  }, []);

  const loadStockAndTransfers = useCallback(async () => {
    if (!selectedId) {
      setStock([]);
      return;
    }
    try {
      const [stockResponse, transferResponse] = await Promise.all([
        api.get(`/inventory/godowns/${selectedId}/stock`),
        api.get('/inventory/transfers', { params: { limit: 10 } })
      ]);
      setStock(stockResponse.data?.stock || []);
      setTransfers(transferResponse.data?.movements || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not load godown stock');
    }
  }, [selectedId]);

  useEffect(() => {
    loadGodowns().finally(() => setLoading(false));
  }, [loadGodowns]);

  useEffect(() => {
    loadStockAndTransfers();
  }, [loadStockAndTransfers]);

  const saveGodown = async (event) => {
    event.preventDefault();
    if (!godownForm.name.trim()) return toast.error('Enter a godown name');
    setSaving(true);
    try {
      if (editingId) {
        await api.patch(`/inventory/godowns/${editingId}`, godownForm);
        toast.success('Godown updated');
      } else {
        await api.post('/inventory/godowns', godownForm);
        toast.success('Godown created');
      }
      setGodownForm(emptyGodown);
      setEditingId('');
      await loadGodowns();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not save godown');
    } finally {
      setSaving(false);
    }
  };

  const editGodown = (godown) => {
    setEditingId(godown._id);
    setGodownForm({
      name: godown.name || '',
      location: godown.location || '',
      managerName: godown.managerName || '',
      contactNumber: godown.contactNumber || '',
      isDefault: Boolean(godown.isDefault)
    });
  };

  const removeGodown = async (godown) => {
    if (!window.confirm(`Delete "${godown.name}"? Godowns with stock or assigned products cannot be deleted.`)) return;
    try {
      await api.delete(`/inventory/godowns/${godown._id}`);
      toast.success('Godown deleted');
      await loadGodowns();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not delete godown');
    }
  };

  const submitTransfer = async (event) => {
    event.preventDefault();
    if (!transfer.productId || !transfer.destinationGodownId || Number(transfer.quantity) <= 0) {
      return toast.error('Choose a product, destination, and positive quantity');
    }
    setSaving(true);
    try {
      await api.post('/inventory/transfers', {
        ...transfer,
        sourceGodownId: selectedId,
        quantity: Number(transfer.quantity)
      });
      toast.success('Stock transferred');
      setTransfer((value) => ({ ...value, quantity: '', notes: '' }));
      await loadStockAndTransfers();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Transfer failed');
    } finally {
      setSaving(false);
    }
  };

  const submitAllocation = async (event) => {
    event.preventDefault();
    if (!allocation.productId || Number(allocation.quantity) <= 0) {
      return toast.error('Choose a product and positive quantity');
    }
    setSaving(true);
    try {
      await api.post(`/inventory/godowns/${selectedId}/stock/allocate`, {
        ...allocation,
        quantity: Number(allocation.quantity)
      });
      toast.success(`Legacy stock assigned to ${selectedGodown.name}`);
      setAllocation({ productId: '', quantity: '' });
      await loadStockAndTransfers();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not assign legacy stock');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="py-12 text-center text-sm text-gray-500">Loading godowns…</div>;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-indigo-600">
            <Warehouse className="h-4 w-4" /> Inventory locations
          </div>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">Godowns & transfers</h1>
          <p className="mt-1 text-sm text-gray-500">Manage warehouse balances and move stock between your locations.</p>
        </div>
        <button onClick={() => { loadGodowns(); loadStockAndTransfers(); }} className="inline-flex items-center gap-2 self-start rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,1fr)]">
        <section className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {godowns.map((godown) => (
              <button key={godown._id} onClick={() => setSelectedId(godown._id)}
                className={`w-full min-w-0 rounded-xl border p-4 text-left transition ${selectedId === godown._id ? 'border-indigo-400 bg-indigo-50 shadow-sm' : 'border-gray-200 bg-white hover:border-indigo-200'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="rounded-lg bg-white p-2 text-indigo-600 shadow-sm"><Building2 className="h-5 w-5" /></span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-gray-900">{godown.name}</span>
                      {godown.isDefault && <span className="text-xs font-medium text-indigo-600">Default location</span>}
                    </span>
                  </div>
                  <span className="flex shrink-0 gap-1">
                    <span role="button" tabIndex={0} aria-label={`Edit ${godown.name}`} onClick={(event) => { event.stopPropagation(); editGodown(godown); }}
                      onKeyDown={(event) => event.key === 'Enter' && editGodown(godown)} className="rounded p-1.5 text-gray-500 hover:bg-white hover:text-indigo-600">
                      <Pencil className="h-4 w-4" />
                    </span>
                    <span role="button" tabIndex={0} aria-label={`Delete ${godown.name}`} onClick={(event) => { event.stopPropagation(); removeGodown(godown); }}
                      onKeyDown={(event) => event.key === 'Enter' && removeGodown(godown)} className="rounded p-1.5 text-gray-500 hover:bg-white hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </span>
                  </span>
                </div>
                {godown.location && <p className="mt-3 flex items-center gap-1.5 truncate text-xs text-gray-500"><MapPin className="h-3.5 w-3.5" />{godown.location}</p>}
              </button>
            ))}
            {!godowns.length && <div className="rounded-xl border border-dashed border-gray-300 p-6 text-sm text-gray-500 sm:col-span-2">Create a godown to start tracking stock by location.</div>}
          </div>

          {selectedGodown && (
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 px-4 sm:px-5 py-4">
                <div>
                  <h2 className="font-semibold text-gray-900">{selectedGodown.name} stock</h2>
                  <p className="mt-0.5 text-xs text-gray-500">Location balance with legacy stock shown separately where applicable.</p>
                </div>
                <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600">{stock.length} products</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                    <tr><th className="px-5 py-3">Product</th><th className="px-4 py-3 text-right">Here</th><th className="px-4 py-3 text-right">Unassigned legacy</th><th className="px-5 py-3 text-right">Total</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {stock.map((row) => (
                      <tr key={row.productId} className="hover:bg-gray-50/70">
                        <td className="px-5 py-3"><span className="font-medium text-gray-800">{row.name}</span><span className="ml-2 text-xs text-gray-400">{row.sku}</span></td>
                        <td className="px-4 py-3 text-right font-semibold text-gray-800">{row.quantity}</td>
                        <td className="px-4 py-3 text-right text-amber-700">{row.unassignedStock || '—'}</td>
                        <td className="px-5 py-3 text-right text-gray-500">{row.totalStock}</td>
                      </tr>
                    ))}
                    {!stock.length && <tr><td colSpan="4" className="px-5 py-10 text-center text-gray-400">No products in this business yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">Recent transfers</h2>
              <p className="mt-0.5 text-xs text-gray-500">Latest stock movements across your godowns.</p>
            </div>
            <div className="divide-y divide-gray-100">
              {transfers.map((movement) => (
                <div key={movement._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <p className="font-medium text-gray-800">{movement.productId?.name || 'Product'} <span className="font-normal text-gray-500">· {movement.quantity} units</span></p>
                    <p className="mt-0.5 text-xs text-gray-500">{movement.sourceGodownId?.name || 'Source'} → {movement.destinationGodownId?.name || 'Destination'}</p>
                  </div>
                  <time className="text-xs text-gray-400">{new Date(movement.createdAt).toLocaleString()}</time>
                </div>
              ))}
              {!transfers.length && <p className="px-5 py-6 text-center text-sm text-gray-400">No transfers have been recorded.</p>}
            </div>
          </section>
        </section>

        <aside className="space-y-5">
          <form onSubmit={saveGodown} className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-indigo-600" />
              <h2 className="font-semibold text-gray-900">{editingId ? 'Edit godown' : 'Add a godown'}</h2>
            </div>
            <input required value={godownForm.name} onChange={(event) => setGodownForm({ ...godownForm, name: event.target.value })} placeholder="Godown name *" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
            <input value={godownForm.location} onChange={(event) => setGodownForm({ ...godownForm, location: event.target.value })} placeholder="Address / location" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input value={godownForm.managerName} onChange={(event) => setGodownForm({ ...godownForm, managerName: event.target.value })} placeholder="Manager" className="min-w-0 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
              <input value={godownForm.contactNumber} onChange={(event) => setGodownForm({ ...godownForm, contactNumber: event.target.value })} placeholder="Contact" className="min-w-0 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-600">
              <input type="checkbox" checked={godownForm.isDefault} onChange={(event) => setGodownForm({ ...godownForm, isDefault: event.target.checked })} className="rounded border-gray-300 text-indigo-600" />
              Set as default location
            </label>
            <div className="flex gap-2">
              <button disabled={saving} className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">{saving ? 'Saving…' : editingId ? 'Save changes' : 'Create godown'}</button>
              {editingId && <button type="button" onClick={() => { setEditingId(''); setGodownForm(emptyGodown); }} className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600">Cancel</button>}
            </div>
          </form>

          {selectedGodown && (
            <>
              <form onSubmit={submitTransfer} className="space-y-3 rounded-xl border border-gray-200 bg-white p-5">
                <div className="flex items-center gap-2">
                  <ArrowLeftRight className="h-4 w-4 text-emerald-600" />
                  <h2 className="font-semibold text-gray-900">Transfer stock</h2>
                </div>
                <p className="text-xs text-gray-500">From <span className="font-semibold text-gray-700">{selectedGodown.name}</span></p>
                <select required value={transfer.productId} onChange={(event) => setTransfer({ ...transfer, productId: event.target.value })} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm">
                  <option value="">Choose product</option>
                  {stock.filter((row) => row.quantity > 0).map((row) => <option key={row.productId} value={row.productId}>{row.name} · {row.quantity} here</option>)}
                </select>
                <select required value={transfer.destinationGodownId} onChange={(event) => setTransfer({ ...transfer, destinationGodownId: event.target.value })} className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm">
                  <option value="">Destination godown</option>
                  {availableDestinations.map((godown) => <option key={godown._id} value={godown._id}>{godown.name}</option>)}
                </select>
                <input required type="number" min="0.0001" step="any" value={transfer.quantity} onChange={(event) => setTransfer({ ...transfer, quantity: event.target.value })} placeholder="Quantity" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
                <input value={transfer.notes} onChange={(event) => setTransfer({ ...transfer, notes: event.target.value })} placeholder="Note (optional)" className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm" />
                <button disabled={saving || godowns.length < 2} className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{saving ? 'Processing…' : 'Transfer stock'}</button>
              </form>

              {stock.some((row) => row.unassignedStock > 0) && (
                <form onSubmit={submitAllocation} className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-5">
                  <div>
                    <h2 className="font-semibold text-gray-900">Assign legacy stock</h2>
                    <p className="mt-1 text-xs leading-5 text-gray-600">Older products without a godown are kept as unassigned. Assigning moves stock into this location without changing the product total.</p>
                  </div>
                  <select required value={allocation.productId} onChange={(event) => setAllocation({ ...allocation, productId: event.target.value })} className="w-full rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm">
                    <option value="">Choose product</option>
                    {stock.filter((row) => row.unassignedStock > 0).map((row) => <option key={row.productId} value={row.productId}>{row.name} · {row.unassignedStock} unassigned</option>)}
                  </select>
                  <input required type="number" min="0.0001" step="any" value={allocation.quantity} onChange={(event) => setAllocation({ ...allocation, quantity: event.target.value })} placeholder="Quantity to assign" className="w-full rounded-lg border border-amber-200 px-3 py-2 text-sm" />
                  <button disabled={saving} className="w-full rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50">{saving ? 'Assigning…' : `Assign to ${selectedGodown.name}`}</button>
                </form>
              )}
            </>
          )}
        </aside>
      </div>
    </div>
  );
};

export default Godowns;
