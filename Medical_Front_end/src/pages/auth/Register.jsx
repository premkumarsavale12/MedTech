import React from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/form/Input';
import { Loader2, UserPlus } from 'lucide-react';

const Register = () => {
  const { registerUser } = useAuth();
  const navigate = useNavigate();
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm();

  const onSubmit = async (data) => {
    const res = await registerUser({
      name: data.name,
      email: data.email,
      mobile: data.mobile,
      password: data.password
    });
    if (res) {
      navigate('/login');
    }
  };

  return (
    <main className="min-h-dvh bg-gray-50 flex flex-col justify-center px-4 py-8 sm:py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#156B5E] text-white flex items-center justify-center shadow-sm">
          <UserPlus className="w-6 h-6" />
        </div>
        <h2 className="mt-4 text-2xl sm:text-3xl font-extrabold text-gray-900">
          Create Account
        </h2>
        <p className="mt-1 text-xs text-gray-500">
          Register a new account for Medicare ERP
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-6 sm:py-8 px-4 sm:px-8 shadow rounded-xl border border-gray-100">
          <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
            <Input
              label="Full Name *"
              placeholder="Enter full name"
              {...register('name', { required: 'Name is required' })}
              error={errors.name}
            />

            <Input
              label="Email Address *"
              type="email"
              placeholder="you@example.com"
              {...register('email', {
                required: 'Email is required',
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: 'Invalid email address'
                }
              })}
              error={errors.email}
            />

            <Input
              label="Mobile Number *"
              type="tel"
              placeholder="10-digit mobile number"
              {...register('mobile', { required: 'Mobile number is required' })}
              error={errors.mobile}
            />

            <Input
              label="Password *"
              type="password"
              placeholder="Minimum 6 characters"
              {...register('password', {
                required: 'Password is required',
                minLength: { value: 6, message: 'Password must be at least 6 characters' }
              })}
              error={errors.password}
            />

            <Input
              label="Confirm Password *"
              type="password"
              placeholder="Re-enter password"
              {...register('confirmPassword', {
                required: 'Please confirm your password',
                validate: (val) => val === watch('password') || 'Passwords do not match'
              })}
              error={errors.confirmPassword}
            />

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-[#156B5E] hover:bg-[#11584D] disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isSubmitting ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <div className="mt-5 text-center text-xs text-gray-600">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#156B5E] hover:text-[#0F5248]">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
};

export default Register;
