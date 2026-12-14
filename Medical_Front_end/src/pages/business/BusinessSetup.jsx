import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import axios from '../../utils/axios';
import toast from 'react-hot-toast';
import Input from '../../components/form/Input';
import Select from '../../components/form/Select';
import Loading from '../../components/ui/Loading';
import { useAuth } from '../../context/AuthContext';

const defaultApiUrl = typeof window !== 'undefined' && window.location.hostname === 'localhost'
  ? 'http://localhost:5000'
  : 'https://med-soft-backend.onrender.com';

const API_BASE_URL = (import.meta.env.VITE_API_URL || defaultApiUrl).replace(/\/$/, '');

const emptyBusinessValues = {
  businessName: '',
  medicalName: '',
  ownerName: '',
  email: '',
  password: '',
  mobile: '',
  businessType: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  country: 'India',
  gstin: '',
  pan: '',
  financialYear: 'April-March',
  currency: 'INR',
  invoicePrefix: '',
  invoiceStartNumber: '',
  termsAndConditions: '',
  logo: null,
  signature: null
};

const BusinessSetup = () => {
  const { user, switchBusiness, deleteBusiness } = useAuth();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    defaultValues: emptyBusinessValues
  });
  const [loading, setLoading] = useState(true);
  const [existingLogo, setExistingLogo] = useState(null);
  const [existingSignature, setExistingSignature] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState('');

  const isAdmin = ['admin', 'superAdmin'].includes(user?.role);
  const isCreatingNewBusiness = user?.role === 'superAdmin' && !selectedBusinessId;

  useEffect(() => {
    const loadBusiness = async () => {
      try {
        if (user?.role === 'superAdmin') {
          const listResponse = await axios.get('/business/list');
          setBusinesses(listResponse.data.businesses || []);
          const activeBusinessId = user.activeBusinessId || '';
          setSelectedBusinessId(activeBusinessId);
          if (!activeBusinessId) {
            reset(emptyBusinessValues);
            setLoading(false);
            return;
          }
        }

        const res = await axios.get('/business');
        if (res.data.business) {
          reset(res.data.business);
          setExistingLogo(res.data.business.logo);
          setExistingSignature(res.data.business.signature);
        }
      } catch (error) {
        console.error('Failed to fetch business details');
      } finally {
        setLoading(false);
      }
    };
    loadBusiness();
  }, [reset, user?.activeBusinessId, user?.role]);

  const handleBusinessSelection = async (businessId) => {
    setSelectedBusinessId(businessId);
    if (!businessId) {
      reset(emptyBusinessValues);
      setExistingLogo(null);
      setExistingSignature(null);
      return;
    }

    const business = await switchBusiness(businessId);
    if (business) {
      reset(business);
      setExistingLogo(business.logo);
      setExistingSignature(business.signature);
    }
  };

  const handleClearForm = () => {
    reset(emptyBusinessValues);
    setExistingLogo(null);
    setExistingSignature(null);
    toast.success('Form fields cleared');
  };

  const handleDeleteBusiness = async () => {
    if (!selectedBusinessId) return;

    const businessName = businesses.find(
      (business) => business._id === selectedBusinessId
    )?.medicalName || 'this business';

    if (!window.confirm(
      `Delete ${businessName}? This permanently removes the business, its users, and all tenant data.`
    )) {
      return;
    }

    const deleted = await deleteBusiness(selectedBusinessId);
    if (!deleted) return;

    setBusinesses((current) =>
      current.filter((business) => business._id !== selectedBusinessId)
    );
    setSelectedBusinessId('');
    reset(emptyBusinessValues);
    setExistingLogo(null);
    setExistingSignature(null);
  };

  const onSubmit = async (data) => {
    try {
      const formData = new FormData();
      if (selectedBusinessId) {
        formData.append('businessId', selectedBusinessId);
      }

      // Append all text fields
      Object.keys(data).forEach(key => {
        if (key !== 'logo' && key !== 'signature' && data[key] !== null && data[key] !== undefined) {
          formData.append(key, data[key]);
        }
      });

      // Append files if selected
      if (data.logo && data.logo.length > 0) {
        formData.append('logo', data.logo[0]);
      }
      if (data.signature && data.signature.length > 0) {
        formData.append('signature', data.signature[0]);
      }

      const res = await axios.post('/business', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      toast.success(res.message);
      const savedBusiness = res.data.business;
      if (user?.role === 'superAdmin' && !selectedBusinessId) {
        await switchBusiness(savedBusiness._id);
        setSelectedBusinessId(savedBusiness._id);
      }
      reset(savedBusiness);
      setExistingLogo(savedBusiness.logo || null);
      setExistingSignature(savedBusiness.signature || null);
    } catch (error) {
    }
  };

  if (loading) return <Loading />;

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto pt-10">
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-6 text-center">
          <h2 className="text-xl font-bold mb-2">Access Restricted</h2>
          <p>Only administrators can update the business setup and medical name.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto pb-10">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Business Configuration</h1>

      {user?.role === 'superAdmin' && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Active business
          </label>
          <select
            value={selectedBusinessId}
            onChange={(event) => handleBusinessSelection(event.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white"
          >
            <option value="">Create a new business</option>
            {businesses.map((business) => (
              <option key={business._id} value={business._id}>
                {business.medicalName || business.businessName}
              </option>
            ))}
          </select>
          <p className="text-xs text-gray-500 mt-2">
            Select Ganeshay or Morya to access that business's data, or create a new business.
          </p>
          {selectedBusinessId && (
            <button
              type="button"
              onClick={handleDeleteBusiness}
              className="mt-3 px-4 py-2 rounded-md border border-red-300 bg-white text-red-700 text-sm font-medium hover:bg-red-50"
            >
              Delete selected business
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">

        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">General Information</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Business Name" {...register('businessName', { required: 'Required' })} error={errors.businessName} />
            <Input label="Medical Name" {...register('medicalName', { required: 'Required' })} error={errors.medicalName} />
            <Input label="Owner Name" {...register('ownerName', { required: 'Required' })} error={errors.ownerName} />
            <Input label="Email Address" type="email" {...register('email', { required: 'Required' })} error={errors.email} />
            <Input label="Mobile Number" {...register('mobile', { required: 'Required' })} error={errors.mobile} />

            <Select
              label="Business Type"
              {...register('businessType', { required: 'Required' })}
              error={errors.businessType}
              options={[
                { value: '', label: 'Select Type' },
                { value: 'Retail', label: 'Retail' },
                { value: 'Wholesale', label: 'Wholesale' },
                { value: 'Distributor', label: 'Distributor' },
                { value: 'Manufacturer', label: 'Manufacturer' },
                { value: 'Service', label: 'Service' },
                { value: 'Pharmacy', label: 'Pharmacy' },
                { value: 'Electronics', label: 'Electronics' },
                { value: 'Clothing', label: 'Clothing' },
                { value: 'Grocery', label: 'Grocery' },
                { value: 'Restaurant', label: 'Restaurant' },
                { value: 'Hardware', label: 'Hardware' },
                { value: 'Mobile Shop', label: 'Mobile Shop' }
              ]}
            />
          </div>

          {(isCreatingNewBusiness || selectedBusinessId) && (
            <div className="mt-5 rounded-md border border-purple-200 bg-purple-50 p-4">
              <h3 className="text-sm font-semibold text-purple-900">Business Owner Login</h3>
              <p className="mt-1 text-xs text-purple-700">
                {isCreatingNewBusiness
                  ? 'This email and password will be used by the business owner to log in.'
                  : 'Change the owner password here. Leave it blank to keep the current password.'}
              </p>
              <div className="mt-3 max-w-md">
                <Input
                  label={isCreatingNewBusiness
                    ? 'Business Owner Password'
                    : 'New Business Owner Password (Optional)'}
                  type="password"
                  placeholder="Enter at least 6 characters"
                  autoComplete="new-password"
                  {...register('password', {
                    required: isCreatingNewBusiness
                      ? 'Business owner password is required'
                      : false,
                    minLength: {
                      value: 6,
                      message: 'Password must be at least 6 characters'
                    }
                  })}
                  error={errors.password}
                />
              </div>
            </div>
          )}
        </div>

        {/* Address */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Address Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Input label="Street Address" {...register('address', { required: 'Required' })} error={errors.address} />
            </div>
            <Input label="City" {...register('city', { required: 'Required' })} error={errors.city} />
            <Input label="State" {...register('state', { required: 'Required' })} error={errors.state} />
            <Input label="Pincode" {...register('pincode', { required: 'Required' })} error={errors.pincode} />
            <Input label="Country" defaultValue="India" {...register('country')} />
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Tax & Financial Settings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="GSTIN" {...register('gstin')} placeholder="Optional" />
            <Input label="PAN" {...register('pan')} placeholder="Optional" />

            <Select
              label="Financial Year"
              {...register('financialYear')}
              options={[
                { value: 'April-March', label: 'April-March' },
                { value: 'Jan-Dec', label: 'Jan-Dec' }
              ]}
            />
            <Select
              label="Currency"
              {...register('currency')}
              options={[
                { value: 'INR', label: 'INR (₹)' },
                { value: 'USD', label: 'USD ($)' }
              ]}
            />
          </div>
        </div>

        {/* Invoice Settings */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Invoice Configuration</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Invoice Prefix" {...register('invoicePrefix')} placeholder="e.g. INV-" />
            <Input label="Invoice Start Number" type="number" {...register('invoiceStartNumber')} />

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Terms and Conditions</label>
              <textarea
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                rows="4"
                {...register('termsAndConditions')}
              ></textarea>
            </div>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Branding & Media</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
            <div className="min-w-0">
              <label className="block text-sm font-medium text-gray-700 mb-2">Business Logo (Optional)</label>
              {existingLogo && (
                <img src={`${API_BASE_URL}${existingLogo}`} alt="Logo" className="h-16 mb-2 object-contain" />
              )}
              <input type="file" accept="image/*" {...register('logo')} className="w-full max-w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
            </div>

            <div className="min-w-0">
              <label className="block text-sm font-medium text-gray-700 mb-2">Authorized Signature (Optional)</label>
              {existingSignature && (
                <img src={`${API_BASE_URL}${existingSignature}`} alt="Signature" className="h-16 mb-2 object-contain" />
              )}
              <input type="file" accept="image/*" {...register('signature')} className="w-full max-w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={handleClearForm}
            className="px-5 py-2 border border-gray-300 text-gray-700 font-medium rounded-md shadow-sm hover:bg-gray-50 focus:outline-none"
          >
            Clear Form
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2 bg-blue-600 text-white font-medium rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
          >
            {isSubmitting
              ? 'Saving...'
              : selectedBusinessId ? 'Save Changes' : 'Create Business'}
          </button>
        </div>
      </form>
    </div>
  );
};
export default BusinessSetup;