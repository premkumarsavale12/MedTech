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
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm();
  const [loading, setLoading] = useState(isEdit);

  useEffect(() => {
    if (isEdit) {
      const fetchProduct = async () => {
        try {
          const res = await axios.get(`/products/${id}`);
          reset(res.data.product);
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
        // Can't update openingStock directly on edit, backend should ignore it or we remove it
        const { openingStock, currentStock, ...updateData } = data;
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

  if (loading) return <div className="py-10 text-center">Loading...</div>;

  return (
    <div className="max-w-4xl mx-auto pb-10">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">{isEdit ? 'Edit Product' : 'Add New Product'}</h1>
        <Link to="/inventory/products" className="text-gray-500 hover:text-gray-700">Back to List</Link>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Basic Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Product Name *" {...register('name', { required: 'Required' })} error={errors.name} />
            <Input label="SKU *" {...register('sku', { required: 'Required' })} error={errors.sku} />
            <Input label="Barcode" {...register('barcode')} />
            <Input label="HSN Code" {...register('hsnCode')} />
            <Input label="GST Rate (%)" type="number" step="0.01" {...register('gstRate')} />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Pricing</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Purchase Price *" type="number" step="0.01" {...register('purchasePrice', { required: 'Required' })} error={errors.purchasePrice} />
            <Input label="Selling Price *" type="number" step="0.01" {...register('sellingPrice', { required: 'Required' })} error={errors.sellingPrice} />
            <Input label="Wholesale Price" type="number" step="0.01" {...register('wholesalePrice')} />
            <Input label="MRP" type="number" step="0.01" {...register('mrp')} />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Inventory Rules</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input 
              label="Opening Stock" 
              type="number" 
              {...register('openingStock')} 
              disabled={isEdit} 
              className={isEdit ? 'bg-gray-100 cursor-not-allowed' : ''}
              title={isEdit ? 'Opening stock cannot be changed after creation. Use Stock Adjustment.' : ''}
            />
            <Input label="Minimum Stock Level" type="number" {...register('minimumStock')} />
            <Input label="Maximum Stock Level" type="number" {...register('maximumStock')} />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2 bg-blue-600 text-white font-medium rounded-md shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : 'Save Product'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ProductForm;
