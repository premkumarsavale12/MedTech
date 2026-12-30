import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useParams, Link } from 'react-router-dom';
import axios from '../../utils/axios';
import toast from 'react-hot-toast';
import Input from '../../components/form/Input';

const ProductForm = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = useForm();
  const [loading, setLoading] = useState(isEdit);
  const [currentStock, setCurrentStock] = useState(null);
  const [openingStock, setOpeningStock] = useState(0);
  const [stockToAdd, setStockToAdd] = useState('');
  const [updatingStock, setUpdatingStock] = useState(false);
  const [masters, setMasters] = useState({ categories: [], brands: [], units: [] });
  const [quickAddType, setQuickAddType] = useState(null); // 'category' | 'brand' | 'unit'
  const [quickName, setQuickName] = useState('');
  const [quickShortName, setQuickShortName] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);

  const loadMasters = async () => {
    try {
      const res = await axios.get('/catalog/masters');
      setMasters({
        categories: res.data?.categories || [],
        brands: res.data?.brands || [],
        units: res.data?.units || []
      });
    } catch {
      // Handled by interceptor
    }
  };

  useEffect(() => {
    loadMasters();
  }, []);

  useEffect(() => {
    if (isEdit) {
      const fetchProduct = async () => {
        try {
          const res = await axios.get(`/products/${id}`);
          const product = res.data.product;
          reset({
            ...product,
            categoryId: product.categoryId?._id || product.categoryId || '',
            brandId: product.brandId?._id || product.brandId || '',
            unitId: product.unitId?._id || product.unitId || ''
          });
          setCurrentStock(Number(product.currentStock) || 0);
          setOpeningStock(Number(product.openingStock) || 0);
        } catch (error) {
          navigate('/inventory/products');
        } finally {
          setLoading(false);
        }
      };
      fetchProduct();
    }
  }, [id, isEdit, reset, navigate]);

  const onSubmit = async (data) => {
    try {
      if (isEdit) {
        const { currentStock, ...updateData } = data;
        const res = await axios.put(`/products/${id}`, updateData);
        toast.success(res.message);
      } else {
        const res = await axios.post('/products', data);
        toast.success(res.message);
      }
      navigate('/inventory/products');
    } catch (error) {
      // Handled by interceptor
    }
  };

  const handleUpdateStock = async () => {
    const quantity = Number(stockToAdd);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast.error('Enter a stock quantity greater than 0');
      return;
    }

    try {
      setUpdatingStock(true);
      const res = await axios.put(`/products/${id}`, {
        openingStock: openingStock + quantity
      });
      toast.success(res.message || 'Stock updated successfully');
      navigate('/inventory/products');
    } catch (error) {
      // Handled by interceptor
    } finally {
      setUpdatingStock(false);
    }
  };

  const handleQuickCreateMaster = async (e) => {
    e.preventDefault();
    if (!quickName.trim()) {
      toast.error('Name is required');
      return;
    }
    if (quickAddType === 'unit' && !quickShortName.trim()) {
      toast.error('Short name is required');
      return;
    }

    const endpointMap = {
      category: { url: '/catalog/categories', key: 'category', field: 'categoryId', list: 'categories' },
      brand: { url: '/catalog/brands', key: 'brand', field: 'brandId', list: 'brands' },
      unit: { url: '/catalog/units', key: 'unit', field: 'unitId', list: 'units' }
    };
    const cfg = endpointMap[quickAddType];
    if (!cfg) return;

    setQuickSaving(true);
    try {
      const payload = quickAddType === 'unit'
        ? { name: quickName.trim(), shortName: quickShortName.trim() }
        : { name: quickName.trim() };
      const res = await axios.post(cfg.url, payload);
      const created = res.data?.[cfg.key];
      if (created?._id) {
        setMasters((prev) => ({
          ...prev,
          [cfg.list]: [...prev[cfg.list], created].sort((a, b) => a.name.localeCompare(b.name))
        }));
        setValue(cfg.field, created._id);
      }
      toast.success(res.message || 'Created successfully');
      setQuickAddType(null);
      setQuickName('');
      setQuickShortName('');
    } catch {
      // Handled by interceptor
    } finally {
      setQuickSaving(false);
    }
  };

  if (loading) return <div className="py-10 text-center">Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-bold text-gray-800">{isEdit ? 'Edit Product' : 'Add New Product'}</h1>
        <Link to="/inventory/products" className="text-sm text-gray-500 hover:text-gray-700">Back to List</Link>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Basic Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Product Name *" {...register('name', { required: 'Required' })} error={errors.name} />
            <Input label="SKU *" {...register('sku', { required: 'Required' })} error={errors.sku} />
            <Input label="Barcode" {...register('barcode')} />
            <Input label="HSN Code" {...register('hsnCode')} />
            <Input label="GST Rate (%)" type="number" step="0.01" {...register('gstRate')} />

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-gray-700">Category</label>
                <button
                  type="button"
                  onClick={() => { setQuickAddType('category'); setQuickName(''); setQuickShortName(''); }}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  + Add Category
                </button>
              </div>
              <select
                {...register('categoryId')}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Select Category --</option>
                {masters.categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>{cat.name}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-gray-700">Brand</label>
                <button
                  type="button"
                  onClick={() => { setQuickAddType('brand'); setQuickName(''); setQuickShortName(''); }}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  + Add Brand
                </button>
              </div>
              <select
                {...register('brandId')}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Select Brand --</option>
                {masters.brands.map((brand) => (
                  <option key={brand._id} value={brand._id}>{brand.name}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-gray-700">Unit</label>
                <button
                  type="button"
                  onClick={() => { setQuickAddType('unit'); setQuickName(''); setQuickShortName(''); }}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  + Add Unit
                </button>
              </div>
              <select
                {...register('unitId')}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Select Unit --</option>
                {masters.units.map((unit) => (
                  <option key={unit._id} value={unit._id}>
                    {unit.name} ({unit.shortName})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Pricing</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Purchase Price *" type="number" step="0.01" {...register('purchasePrice', { required: 'Required' })} error={errors.purchasePrice} />
            <Input label="Selling Price *" type="number" step="0.01" {...register('sellingPrice', { required: 'Required' })} error={errors.sellingPrice} />
            <Input label="Wholesale Price" type="number" step="0.01" {...register('wholesalePrice')} />
            <Input label="MRP" type="number" step="0.01" {...register('mrp')} />
          </div>
        </div>

        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Inventory Rules</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              label="Opening Stock"
              type="number"
              {...register('openingStock', {
                onChange: e => setOpeningStock(Number(e.target.value) || 0)
              })}
            />
            <Input label="Minimum Stock Level" type="number" {...register('minimumStock')} />
            <Input label="Maximum Stock Level" type="number" {...register('maximumStock')} />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-end gap-3">
          {isEdit && currentStock === 0 && (
            <div className="flex flex-col sm:flex-row sm:items-end gap-2 w-full sm:w-auto sm:mr-auto">
              <Input
                label="Add Stock"
                type="number"
                min="1"
                value={stockToAdd}
                onChange={e => setStockToAdd(e.target.value)}
              />
              <button
                type="button"
                onClick={handleUpdateStock}
                disabled={updatingStock || isSubmitting}
                className="px-5 py-2 bg-emerald-600 text-white font-medium rounded-md shadow-sm hover:bg-emerald-700 disabled:opacity-50 shrink-0"
              >
                {updatingStock ? 'Updating...' : 'Update Stock'}
              </button>
            </div>
          )}
          {(!isEdit || currentStock !== 0) && (
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2 bg-blue-600 text-white font-medium rounded-md shadow-sm hover:bg-blue-700 disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Save Product'}
            </button>
          )}
        </div>
      </form>

      {quickAddType && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
              <h3 className="text-sm font-bold text-gray-900 capitalize">Add {quickAddType}</h3>
              <button
                type="button"
                onClick={() => setQuickAddType(null)}
                className="text-gray-400 hover:text-gray-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleQuickCreateMaster} className="p-5 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1 capitalize">
                  {quickAddType} Name *
                </label>
                <input
                  type="text"
                  required
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder={`Enter ${quickAddType} name`}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>
              {quickAddType === 'unit' && (
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Short Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={quickShortName}
                    onChange={(e) => setQuickShortName(e.target.value)}
                    placeholder="e.g. strip, btl, tab"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuickAddType(null)}
                  className="px-3.5 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={quickSaving}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  {quickSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default ProductForm;