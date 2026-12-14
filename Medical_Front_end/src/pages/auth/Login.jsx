import React from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/form/Input';

const Login = () => {
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isSuperAdminLogin = searchParams.get('mode') === 'superadmin';

  const onSubmit = async (data) => {
    const loggedInUser = await login({
      ...data,
      loginType: isSuperAdminLogin ? 'superAdmin' : 'businessOwner',
    });
    if (loggedInUser) {
      navigate(loggedInUser.role === 'superAdmin' ? '/settings/business' : '/');
    }
  };

  return (
    <main className="min-h-dvh bg-gray-50 flex flex-col justify-center px-4 py-8 sm:py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <h2 className="mt-2 sm:mt-6 text-center text-2xl sm:text-3xl font-extrabold text-gray-900">
          {isSuperAdminLogin ? 'Super Admin Login' : 'Sign in to your account'}
        </h2>
        {isSuperAdminLogin && (
          <p className="mt-2 text-center text-sm text-gray-500">
            Access and manage every business in the project.
          </p>
        )}
      </div>

      <div className="mt-6 sm:mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-6 sm:py-8 px-4 sm:px-10 shadow rounded-lg">
          <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
            <Input
              label={isSuperAdminLogin ? 'Super Admin Gmail' : 'Medical name or Gmail'}
              type="text"
              {...register('identifier', {
                required: isSuperAdminLogin
                  ? 'Super Admin Gmail is required'
                  : 'Medical name or Gmail is required'
              })}
              error={errors.identifier}
            />

            <Input
              label="Password"
              type="password"
              {...register('password', { required: 'Password is required' })}
              error={errors.password}
            />

            <div className="flex items-center justify-between">
              <div className="text-sm">
                <Link to="/forgot-password" className="font-medium text-blue-600 hover:text-blue-500">
                  Forgot your password?
                </Link>
              </div>
            </div>

            <div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
              >
                {isSubmitting
                  ? 'Signing in...'
                  : isSuperAdminLogin ? 'Login as Super Admin' : 'Sign in'}
              </button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-gray-200 text-center">
            {isSuperAdminLogin ? (
              <Link
                to="/login"
                className="text-sm font-medium text-blue-600 hover:text-blue-500"
              >
                Back to business login
              </Link>
            ) : (
              <Link
                to="/login?mode=superadmin"
                className="text-sm font-medium text-purple-700 hover:text-purple-600"
              >
                Super Admin Login
              </Link>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};
export default Login;