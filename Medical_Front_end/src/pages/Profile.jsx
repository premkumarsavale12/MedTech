import React from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../context/AuthContext';
import Input from '../components/form/Input';

const Profile = () => {
  const { user, changePassword, updateProfile } = useAuth();
  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    formState: { errors: profileErrors, isSubmitting: profileSubmitting }
  } = useForm({
    defaultValues: {
      name: user?.name || '',
      mobile: user?.mobile || ''
    }
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
    watch
  } = useForm();

  const onProfileSubmit = async (data) => {
    await updateProfile({
      name: data.name,
      mobile: data.mobile
    });
  };

  const onSubmit = async (data) => {
    const success = await changePassword({
      currentPassword: data.currentPassword,
      newPassword: data.newPassword
    });
    if (success) {
      reset();
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">My Profile</h1>

      <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
        <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">User Information</h2>
        <form onSubmit={handleProfileSubmit(onProfileSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              {...registerProfile('name', { required: 'Name is required' })}
              error={profileErrors.name}
            />
            <Input
              label="Mobile"
              {...registerProfile('mobile', { required: 'Mobile number is required' })}
              error={profileErrors.mobile}
            />
            <div className="min-w-0">
              <label className="block text-sm font-medium text-gray-500">Email</label>
              <p className="mt-1 text-gray-900 break-all">{user?.email}</p>
            </div>
            <div className="min-w-0">
              <label className="block text-sm font-medium text-gray-500">Role</label>
              <p className="mt-1 text-gray-900 capitalize">{user?.role}</p>
            </div>
          </div>

          <button
            type="submit"
            disabled={profileSubmitting}
            className="px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-md hover:bg-black disabled:opacity-50"
          >
            {profileSubmitting ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>

      <div className="bg-white p-4 sm:p-6 rounded-lg shadow-sm border border-gray-100">
        <h2 className="text-lg font-semibold text-gray-700 border-b pb-2 mb-4">Change Password</h2>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-w-md">
          <Input
            label="Current Password"
            type="password"
            {...register('currentPassword', { required: 'Current password is required' })}
            error={errors.currentPassword}
          />

          <Input
            label="New Password"
            type="password"
            {...register('newPassword', {
              required: 'New password is required',
              minLength: { value: 6, message: 'Password must be at least 6 characters' }
            })}
            error={errors.newPassword}
          />

          <Input
            label="Confirm New Password"
            type="password"
            {...register('confirmPassword', {
              required: 'Confirm new password is required',
              validate: val => {
                if (watch('newPassword') !== val) {
                  return 'Passwords do not match';
                }
                return true;
              }
            })}
            error={errors.confirmPassword}
          />

          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {isSubmitting ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
};
export default Profile;
