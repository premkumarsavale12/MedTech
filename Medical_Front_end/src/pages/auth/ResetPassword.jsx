import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from '../../utils/axios';
import toast from 'react-hot-toast';
import Input from '../../components/form/Input';

const ResetPassword = () => {
  const { resettoken } = useParams();
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors, isSubmitting }, watch } = useForm();

  useEffect(() => {
    if (!resettoken) {
      navigate('/forgot-password', { replace: true });
    }
  }, [navigate, resettoken]);

  const onSubmit = async (data) => {
    try {
      const res = await axios.put(`/auth/reset-password/${resettoken}`, { password: data.password });
      toast.success(res.message);
      navigate('/login');
    } catch {
      // The API and Axios interceptor handle the visible error.
    }
  };

  return (
    <main className="min-h-dvh bg-gray-50 flex flex-col justify-center px-4 py-8 sm:py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="mt-2 sm:mt-6 text-center text-2xl sm:text-3xl font-extrabold text-gray-900">
          Enter New Password
        </h2>
      </div>

      <div className="mt-6 sm:mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-6 sm:py-8 px-4 sm:px-10 shadow rounded-lg">
          <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
            <Input
              label="New Password"
              type="password"
              {...register('password', {
                required: 'Password is required',
                minLength: { value: 6, message: 'Password must be at least 6 characters' }
              })}
              error={errors.password}
            />

            <Input
              label="Confirm New Password"
              type="password"
              {...register('confirmPassword', {
                required: 'Confirm Password is required',
                validate: val => {
                  if (watch('password') != val) {
                    return 'Passwords do not match';
                  }
                  return true;
                }
              })}
              error={errors.confirmPassword}
            />

            <div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
              >
                {isSubmitting ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </form>
          <div className="mt-6 text-center text-sm text-gray-600">
            <Link to="/login" className="font-medium text-blue-600 hover:text-blue-500">
              Back to Login
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
};
export default ResetPassword;