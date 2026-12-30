import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import axios from '../../utils/axios';
import toast from 'react-hot-toast';
import Input from '../../components/form/Input';
import { Copy, Check, ArrowRight } from 'lucide-react';

const ForgotPassword = () => {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();
  const [success, setSuccess] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [copied, setCopied] = useState(false);

  const onSubmit = async (data) => {
    try {
      const res = await axios.post('/auth/forgot-password', data);
      toast.success(res.message);
      setResetToken(res.data?.resetToken || '');
      setSuccess(true);
    } catch {
      // Handled by axios interceptor
    }
  };

  const resetUrl = resetToken ? `${window.location.origin}/reset-password/${resetToken}` : '';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(resetUrl);
      setCopied(true);
      toast.success('Reset link copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy link');
    }
  };

  return (
    <main className="min-h-dvh bg-gray-50 flex flex-col justify-center px-4 py-8 sm:py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="mt-2 sm:mt-6 text-center text-2xl sm:text-3xl font-extrabold text-gray-900">
          Reset Password
        </h2>
        <p className="mt-1 text-center text-xs text-gray-500">
          Generate a direct password reset link valid for 10 minutes
        </p>
      </div>

      <div className="mt-6 sm:mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-6 sm:py-8 px-4 sm:px-10 shadow rounded-lg border border-gray-100">
          {success ? (
            <div className="text-center space-y-4">
              <p className="text-sm font-semibold text-emerald-700">
                Password reset link is ready.
              </p>
              {resetToken && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-left space-y-3">
                  <p className="text-xs text-emerald-900">
                    Use the button below to set a new password (expires in 10 minutes):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/reset-password/${resetToken}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#156B5E] hover:bg-[#11584D] text-white text-xs font-semibold"
                    >
                      Reset Password <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-medium"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy Link'}
                    </button>
                  </div>
                </div>
              )}
              <Link to="/login" className="block text-sm font-medium text-[#156B5E] hover:text-[#0F5248]">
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
                  className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-[#156B5E] hover:bg-[#11584D] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#156B5E] disabled:opacity-50"
                >
                  {isSubmitting ? 'Generating...' : 'Generate Reset Link'}
                </button>
              </div>
            </form>
          )}
          {!success && (
            <div className="mt-6 text-center text-sm text-gray-600">
              <Link to="/login" className="font-medium text-[#156B5E] hover:text-[#0F5248]">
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
