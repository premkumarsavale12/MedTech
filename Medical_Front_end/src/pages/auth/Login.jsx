import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Boxes,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const VALUE_POINTS = ['Stock visibility', 'Smarter purchasing', 'Secure access'];

const Login = () => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);

  const isSuperAdminLogin = searchParams.get('mode') === 'superadmin';

  const onSubmit = async (data) => {
    const loggedInUser = await login({
      ...data,
      identifier: data.identifier.trim(),
      loginType: isSuperAdminLogin ? 'superAdmin' : 'businessOwner',
    });

    if (loggedInUser) {
      navigate(loggedInUser.role === 'superAdmin' ? '/settings/business' : '/');
    }
  };

  return (
    <main className="min-h-dvh grid grid-cols-1 lg:grid-cols-2 bg-[#F7F9F8]">

      <section
        aria-label="Platform overview"
        className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#081F23] px-10 xl:px-14 py-10 text-white select-none"
      >
        {/* Subtle grid & radial ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-100"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.025) 1px, transparent 1px)',
            backgroundSize: '54px 54px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 68% 68%, rgba(30, 102, 95, 0.24) 0%, rgba(8, 31, 35, 0) 60%)',
          }}
        />

        {/* Top Brand Lockup */}
        <div className="relative z-10 flex items-center gap-3.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-[#0D2E33] text-xs font-semibold tracking-tight text-white shadow-sm">
            AI
          </div>
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#7DA1A3]">
              Healthcare Operations
            </p>
            <p className="mt-0.5 text-sm font-semibold tracking-tight text-white">
              AI Medical Software
            </p>
          </div>
        </div>

        {/* Hero Copy & Orbital Illustration */}
        <div className="relative z-10 my-auto flex flex-col justify-center py-8">
          <div className="max-w-md">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#76AAA3]">
              One calm view of your operations
            </p>
            <h1 className="mt-4 text-4xl xl:text-[3.35rem] font-bold leading-[1.07] tracking-[-0.03em] text-[#F3F7F7]">
              Inventory clarity,
              <br />
              without the
              <br />
              noise.
            </h1>
            <p className="mt-5 max-w-[330px] text-[15px] leading-relaxed text-[#8AA6A9]">
              Simplify stock control, purchases and daily pharmacy decisions.
            </p>
          </div>

          {/* Geometric Orbital Graphic */}
          <div
            aria-hidden="true"
            className="relative mt-6 ml-auto mr-6 xl:mr-14 h-[270px] w-[270px] flex items-center justify-center"
          >
            {/* Outer & Inner Orbital Rings */}
            <div className="absolute inset-0 rounded-full border border-[#5AA89F]/15" />
            <div className="absolute inset-[46px] rounded-full border border-dashed border-[#5AA89F]/25" />

            {/* Subtle diagonal hairline rays */}
            <div className="absolute h-px w-[240px] -rotate-35 bg-gradient-to-r from-transparent via-[#5AA89F]/18 to-transparent" />
            <div className="absolute h-px w-[210px] rotate-25 bg-gradient-to-r from-transparent via-[#5AA89F]/14 to-transparent" />

            {/* Center Tilted Glass Tile */}
            <div className="relative z-10 flex h-[68px] w-[68px] -rotate-12 items-center justify-center rounded-2xl border border-[#3B7C78]/45 bg-[#0F363B]/90 shadow-[0_14px_34px_rgba(0,0,0,0.4)] backdrop-blur-sm">
              <Boxes className="h-7 w-7 rotate-12 text-[#A7E3DB]" strokeWidth={1.6} />
            </div>

            {/* Top-right Shield Node */}
            <div className="absolute right-4 top-6 flex h-9 w-9 items-center justify-center rounded-full border border-[#2C6163]/65 bg-[#0C2A2F] shadow-md">
              <ShieldCheck className="h-4 w-4 text-[#8AD0C8]" strokeWidth={1.75} />
            </div>

            {/* Bottom-left Stock Node */}
            <div className="absolute left-3 bottom-14 flex h-8 w-8 items-center justify-center rounded-full border border-[#2C6163]/65 bg-[#0C2A2F] shadow-md">
              <Boxes className="h-3.5 w-3.5 text-[#8AD0C8]" strokeWidth={1.75} />
            </div>

            {/* Right Trend Node */}
            <div className="absolute -right-2 bottom-20 flex h-8 w-8 items-center justify-center rounded-full border border-[#2C6163]/65 bg-[#0C2A2F] shadow-md">
              <TrendingUp className="h-3.5 w-3.5 text-[#8AD0C8]" strokeWidth={1.75} />
            </div>

            {/* Bottom-right Live Inventory Pill */}
            <div className="absolute -bottom-1 right-4 inline-flex items-center gap-2 rounded-full border border-[#2A5D5F]/70 bg-[#0A262B]/95 px-3.5 py-1.5 shadow-lg">
              <span className="h-2 w-2 rounded-full bg-[#68D3C4] shadow-[0_0_8px_#68D3C4]" />
              <span className="text-xs font-medium text-[#D1E8E5]">Live inventory</span>
            </div>
          </div>
        </div>

        {/* Bottom Value Bullets */}
        <div className="relative z-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#89A5A8]">
          {VALUE_POINTS.map((point) => (
            <div key={point} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[#53AFA4]" />
              <span>{point}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Right Sign-in Panel */}
      <section className="relative flex min-h-dvh flex-col justify-between bg-gradient-to-br from-[#F4F6F6] via-[#F7F9F8] to-[#FFFFFF] px-5 py-8 sm:px-10">
        {/* Compact Brand Header for Mobile / Tablet */}
        <div className="flex items-center justify-between lg:hidden">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#081F23] text-xs font-semibold tracking-tight text-white shadow-sm">
              AI
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#176B5E]">
                Healthcare Operations
              </p>
              <p className="text-sm font-semibold text-[#111D1F]">AI Medical Software</p>
            </div>
          </div>
        </div>

        {/* Centered Form Container */}
        <div className="mx-auto my-auto w-full max-w-[385px] py-8 lg:py-0">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#176B5E]">
              {isSuperAdminLogin ? 'Super Admin Access' : 'Welcome Back'}
            </p>
            <h2 className="mt-2.5 text-[2rem] sm:text-[2.25rem] font-bold leading-[1.12] tracking-[-0.025em] text-[#111D1F]">
              {isSuperAdminLogin ? (
                <>
                  Super Admin
                  <br />
                  Login
                </>
              ) : (
                <>
                  Sign in to your
                  <br />
                  account
                </>
              )}
            </h2>
            <p className="mt-3 text-sm text-[#6C7D80]">
              {isSuperAdminLogin
                ? 'Access and manage every business in the project.'
                : 'Enter your details to continue to your workspace.'}
            </p>
          </div>

          <form className="mt-8 space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div>
              <label
                htmlFor="identifier"
                className="mb-1.5 block text-[13px] font-semibold text-[#233235]"
              >
                {isSuperAdminLogin ? 'Super Admin Email' : 'Medical name or Email'}
              </label>
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                aria-describedby={errors.identifier ? 'identifier-error' : undefined}
                placeholder={
                  isSuperAdminLogin ? 'Enter super admin email' : 'Medical name or email'
                }
                aria-invalid={Boolean(errors.identifier)}
                className={`h-11 w-full rounded-lg border bg-white px-3.5 text-sm text-[#111D1F] placeholder:text-[#98A6A8] transition focus:outline-none focus:ring-3 ${errors.identifier
                  ? 'border-red-500 focus:border-red-500 focus:ring-red-500/15'
                  : 'border-[#DCE3E3] focus:border-[#156B5E] focus:ring-[#156B5E]/15'
                  }`}
                {...register('identifier', {
                  required: isSuperAdminLogin
                    ? 'Super Admin Email is required'
                    : 'Medical name or Email is required',
                  validate: (value) => {
                    if (!value || !value.trim()) {
                      return isSuperAdminLogin
                        ? 'Super Admin Email is required'
                        : 'Medical name or Email is required';
                    }
                    if (isSuperAdminLogin && !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(value.trim())) {
                      return 'Enter a valid email address';
                    }
                    return true;
                  },
                })}
              />
              {errors.identifier && (
                <p id="identifier-error" className="mt-1.5 text-xs font-medium text-red-600">
                  {errors.identifier.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-[13px] font-semibold text-[#233235]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-describedby={errors.password ? 'password-error' : undefined}
                  placeholder="Enter your password"
                  aria-invalid={Boolean(errors.password)}
                  className={`h-11 w-full rounded-lg border bg-white pl-3.5 pr-11 text-sm text-[#111D1F] placeholder:text-[#98A6A8] transition focus:outline-none focus:ring-3 ${errors.password
                    ? 'border-red-500 focus:border-red-500 focus:ring-red-500/15'
                    : 'border-[#DCE3E3] focus:border-[#156B5E] focus:ring-[#156B5E]/15'
                    }`}
                  {...register('password', {
                    required: 'Password is required',
                    minLength: {
                      value: 6,
                      message: 'Password must be at least 6 characters',
                    },
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3.5 text-[#748588] transition-colors hover:text-[#156B5E] focus:outline-none"
                >
                  {showPassword ? (
                    <EyeOff className="h-[18px] w-[18px]" />
                  ) : (
                    <Eye className="h-[18px] w-[18px]" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p id="password-error" className="mt-1.5 text-xs font-medium text-red-600">
                  {errors.password.message}
                </p>
              )}

              <div className="mt-2.5 flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-[#156B5E] transition-colors hover:text-[#0F5248]"
                >
                  Forgot your password?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#156B5E] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#11584D] active:bg-[#0E4A40] focus:outline-none focus:ring-3 focus:ring-[#156B5E]/25 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {isSubmitting
                  ? 'Signing in...'
                  : isSuperAdminLogin
                    ? 'Login as Super Admin'
                    : 'Sign in'}
              </span>
            </button>
          </form>

          <div className="mt-7 border-t border-[#E3E9E8] pt-6 text-center">
            {isSuperAdminLogin ? (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#156B5E] transition-colors hover:text-[#0F5248]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to business login</span>
              </Link>
            ) : (
              <>
                <Link
                  to="/login?mode=superadmin"
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#156B5E] transition-colors hover:text-[#0F5248]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Super Admin Login</span>
                </Link>
                <div className="mt-3 text-xs text-[#6B7B7E]">
                  Need an account?{' '}
                  <Link to="/register" className="font-semibold text-[#156B5E] hover:text-[#0F5248]">
                    Register here
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Spacer for vertical centering balance on mobile */}
        <div className="lg:hidden" aria-hidden="true" />
      </section>
    </main>
  );
};
export default Login;