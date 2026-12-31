"use client";

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Anchor,
  ShieldAlert,
  ArrowRight,
  Loader2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Radio,
  Compass,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import apiClient from '@/lib/api-client';
import { useAuthStore } from '@/store/auth.store';
import { useRouter } from 'next/navigation';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuthStore();
  const [authError, setAuthError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormValues) => {
    try {
      setAuthError(null);
      const res = await apiClient.post('/auth/login', data);

      const { access_token, user } = res.data;
      if (access_token && user) {
        login(access_token, user);
        router.push('/');
      }
    } catch (error: any) {
      if (error.response?.data?.message) {
        const msg = error.response.data.message;
        setAuthError(Array.isArray(msg) ? msg[0] : msg);
      } else if (error.response?.status === 401) {
        setAuthError('Invalid email or password.');
      } else {
        setAuthError('An unexpected error occurred. Please try again.');
      }
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Maritime Command Showcase (Desktop) */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-slate-950 text-white flex-col justify-between p-12">
        {/* Background Atmospheric Gradients & Radar Grid */}
        <div
          className="absolute inset-0 opacity-25 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(37, 99, 235, 0.45), transparent 45%), radial-gradient(circle at 80% 80%, rgba(6, 182, 212, 0.35), transparent 50%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148, 163, 184, 0.3) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.3) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        {/* Decorative Radar Rings */}
        <div className="absolute -right-32 -bottom-32 w-[540px] h-[540px] rounded-full border border-cyan-400/15 pointer-events-none flex items-center justify-center">
          <div className="w-[380px] h-[380px] rounded-full border border-blue-400/20 flex items-center justify-center">
            <div className="w-[220px] h-[220px] rounded-full border border-cyan-300/25" />
          </div>
        </div>

        {/* Top Brand Bar */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md flex items-center justify-center p-2 shadow-lg">
              <img src="/logo.png" alt="SeaSense AI" className="h-full w-full object-contain" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-white block leading-none">
                SeaSense AI
              </span>
              <span className="text-xs font-medium text-cyan-300/80 tracking-wider uppercase mt-1 block">
                Maritime Command Center
              </span>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/25 text-emerald-300 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Telemetry Network Active</span>
          </div>
        </div>

        {/* Hero Copy & Feature Highlights */}
        <div className="relative z-10 max-w-xl my-auto py-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/25 text-blue-300 text-xs font-semibold mb-5">
            <Anchor className="h-3.5 w-3.5" />
            <span>Fleet Intelligence &amp; Vessel Safety</span>
          </div>

          <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight leading-[1.15] text-white">
            Precision Tracking for{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-indigo-300">
              Every Vessel at Sea.
            </span>
          </h1>

          <p className="mt-5 text-slate-300 text-base leading-relaxed">
            Monitor live GPS telemetry, AI-predicted trajectories, ocean risk conditions, and
            emergency SOS dispatches from one unified maritime command dashboard.
          </p>

          <div className="grid grid-cols-3 gap-4 mt-10">
            <div className="rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md p-4">
              <div className="h-9 w-9 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center mb-3">
                <Radio className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-white">Live Telemetry</p>
              <p className="text-xs text-slate-400 mt-1">Real-time hardware &amp; mobile GPS sync</p>
            </div>

            <div className="rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md p-4">
              <div className="h-9 w-9 rounded-xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center mb-3">
                <Compass className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-white">Marine AI</p>
              <p className="text-xs text-slate-400 mt-1">LSTM path &amp; wave risk scoring</p>
            </div>

            <div className="rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md p-4">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center mb-3">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-white">SOS Dispatch</p>
              <p className="text-xs text-slate-400 mt-1">Instant boundary &amp; distress alerts</p>
            </div>
          </div>
        </div>

        {/* Bottom Metadata */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-5">
          <span>SeaSense AI · Fleet Operations Portal</span>
          <span className="font-mono text-slate-500">v2.0 · PostGIS + LSTM</span>
        </div>
      </div>

      {/* Right Login Panel */}
      <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 sm:p-10 bg-slate-50">
        <div className="w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center justify-center gap-3 mb-8">
            <div className="h-11 w-11 rounded-2xl bg-slate-900 flex items-center justify-center p-2 shadow-md">
              <img src="/logo.png" alt="SeaSense AI" className="h-full w-full object-contain" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 leading-none">SeaSense AI</h1>
              <p className="text-xs font-medium text-slate-500 mt-1">Fleet Management Dashboard</p>
            </div>
          </div>

          <div className="bg-white rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-200/80 p-7 sm:p-9">
            <div className="mb-7">
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Welcome Back</h2>
              <p className="text-sm text-slate-500 mt-1.5">
                Sign in with your administrator credentials to continue.
              </p>
            </div>

            {authError && (
              <div className="mb-6 bg-red-50 text-red-700 p-4 rounded-2xl flex items-start text-sm border border-red-200/80">
                <ShieldAlert className="h-5 w-5 mr-3 flex-shrink-0 text-red-500 mt-0.5" />
                <span className="font-medium">{authError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2" htmlFor="email">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    {...register('email')}
                    className={`w-full pl-11 pr-4 py-3.5 rounded-2xl border text-sm font-medium text-slate-900 focus:ring-2 focus:outline-none transition-all ${
                      errors.email
                        ? 'border-red-300 focus:border-red-400 focus:ring-red-100 bg-red-50/40'
                        : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100 bg-slate-50/70 focus:bg-white'
                    }`}
                    placeholder="admin@seasense.ai"
                  />
                </div>
                {errors.email && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.email.message}</p>}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600" htmlFor="password">
                    Password
                  </label>
                  <Link href="/forgot-password" className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    {...register('password')}
                    className={`w-full pl-11 pr-11 py-3.5 rounded-2xl border text-sm font-medium text-slate-900 focus:ring-2 focus:outline-none transition-all ${
                      errors.password
                        ? 'border-red-300 focus:border-red-400 focus:ring-red-100 bg-red-50/40'
                        : 'border-slate-200 focus:border-blue-500 focus:ring-blue-100 bg-slate-50/70 focus:bg-white'
                    }`}
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.password.message}</p>}
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full relative flex items-center justify-center bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3.5 px-4 rounded-2xl font-semibold text-sm shadow-lg shadow-blue-600/25 hover:shadow-blue-600/35 transition-all disabled:opacity-70 disabled:cursor-not-allowed group cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      <span>Sign In to Command Center</span>
                      <ArrowRight className="h-4 w-4 absolute right-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="mt-8 pt-6 border-t border-slate-100 text-center">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/70 text-emerald-700 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Secured Enterprise Access</span>
              </div>
              <p className="text-slate-400 text-xs mt-2.5 leading-relaxed">
                Public signups are disabled. Contact your system administrator for credentials.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
