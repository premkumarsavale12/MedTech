import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import axios from '../../utils/axios';
import toast from 'react-hot-toast';
import Input from '../../components/form/Input';

const ForgotPassword = () => {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();
  const [success, setSuccess] = useState(false);
  const [resetToken, setResetToken] = useState('');

  const onSubmit = async (data) => {
    try {
      const res = await axios.post('/auth/forgot-password', data);
      toast.success(res.message);
      setResetToken(res.data?.resetToken || '');
      setSuccess(true);
    } catch {
      // The API and Axios interceptor handle the visible error.
    }
  };

  return (
    <main className="min-h-dvh bg-gray-50 flex flex-col justify-center px-4 py-8 sm:py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="mt-2 sm:mt-6 text-center text-2xl sm:text-3xl font-extrabold text-gray-900">
          Reset Password
        </h2>
      </div>

      <div className="mt-6 sm:mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-6 sm:py-8 px-4 sm:px-10 shadow rounded-lg">
          {success ? (
            <div className="text-center space-y-4">
              <p className="text-green-600">
                Password reset link is ready.
              </p>
              {resetToken && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-left">
                  <p className="text-xs text-amber-800">
                    Email delivery is not configured yet. Use this temporary reset link:
                  </p>
                  <Link
                    to={`/reset-password/${resetToken}`}
                    className="mt-2 block break-all font-medium text-blue-600 hover:text-blue-500"
                  >
                    Reset password
                  </Link>
                </div>
              )}
              <Link to="/login" className="block font-medium text-blue-600 hover:text-blue-500">
                Back to Login
              </Link>
            </div>
          ) : (
            <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
              <Input
                label="Email address"
                type="email"
                {...register('email', { 
                  required: 'Email is required',
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: 'Invalid email address'
                  }
                })}
                error={errors.email}
              />

              <div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  {isSubmitting ? 'Sending...' : 'Send Reset Link'}
                </button>
              </div>
            </form>
          )}
          
          {!success && (
            <div className="mt-6 text-center text-sm text-gray-600">
              <Link to="/login" className="font-medium text-blue-600 hover:text-blue-500">
                Back to Login
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
};

export default ForgotPassword;