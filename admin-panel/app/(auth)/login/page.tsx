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
  Navigation,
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
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: Number((-py * 6).toFixed(2)), y: Number((px * 6).toFixed(2)) });
  };

  const resetCardTilt = () => setTilt({ x: 0, y: 0 });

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
    <div className="min-h-screen w-full bg-slate-950 lg:bg-slate-50 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
      <style jsx global>{`
        @keyframes radarSpin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
        @keyframes float3d {
          0%,
          100% {
            transform: translate3d(0, 0px, 32px) rotateZ(-4deg);
          }
          50% {
            transform: translate3d(0, -10px, 48px) rotateZ(4deg);
          }
        }
        @keyframes waveDrift {
          0% {
            background-position: 0 0;
          }
          100% {
            background-position: 48px 48px;
          }
        }
      `}</style>

      {/* Left 3D Maritime Command Showcase (Desktop) */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-slate-950 text-white flex-col justify-between p-10 xl:p-12">
        {/* Atmospheric Radial Glows */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 18%, rgba(37, 99, 235, 0.38), transparent 45%), radial-gradient(circle at 78% 72%, rgba(6, 182, 212, 0.28), transparent 50%)',
          }}
        />

        {/* 3D Perspective Ocean Grid Floor */}
        <div
          className="absolute inset-x-[-20%] bottom-[-18%] h-[68%] pointer-events-none opacity-25"
          style={{
            perspective: '900px',
          }}
        >
          <div
            className="w-full h-full"
            style={{
              transform: 'rotateX(64deg) rotateZ(-8deg)',
              backgroundImage:
                'linear-gradient(to right, rgba(56, 189, 248, 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.35) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
              animation: 'waveDrift 8s linear infinite',
              maskImage: 'radial-gradient(ellipse at center, black 35%, transparent 80%)',
              WebkitMaskImage: 'radial-gradient(ellipse at center, black 35%, transparent 80%)',
            }}
          />
        </div>

        {/* 3D Radar & Floating Boat Visual */}
        <div
          className="absolute right-10 top-1/2 -translate-y-1/2 w-[380px] h-[380px] xl:w-[440px] xl:h-[440px] pointer-events-none flex items-center justify-center"
          style={{ perspective: '1000px' }}
        >
          <div
            className="relative w-full h-full rounded-full flex items-center justify-center"
            style={{
              transform: 'rotateX(48deg) rotateZ(-14deg)',
              transformStyle: 'preserve-3d',
            }}
          >
            {/* Outer Radar Rings */}
            <div className="absolute inset-0 rounded-full border border-cyan-400/25 shadow-[0_0_60px_rgba(6,182,212,0.18)]" />
            <div className="absolute inset-10 rounded-full border border-blue-400/25" />
            <div className="absolute inset-20 rounded-full border border-cyan-300/30" />
            <div className="absolute inset-32 rounded-full border border-sky-200/30" />

            {/* Rotating Radar Sweep */}
            <div
              className="absolute inset-2 rounded-full"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(34, 211, 238, 0.32) 0deg, rgba(34, 211, 238, 0.08) 45deg, transparent 90deg)',
                animation: 'radarSpin 6s linear infinite',
              }}
            />

            {/* Ping Dots */}
            <div className="absolute top-16 left-20 w-3 h-3 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]">
              <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping" />
            </div>
            <div className="absolute bottom-20 right-16 w-2.5 h-2.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#67e8f9]">
              <span className="absolute inset-0 rounded-full bg-cyan-300 animate-ping" />
            </div>
          </div>

          {/* 3D Floating Vessel Marker + Telemetry Pill */}
          <div
            className="absolute flex flex-col items-center gap-3"
            style={{ animation: 'float3d 4.2s ease-in-out infinite' }}
          >
            <div className="relative h-24 w-24 rounded-3xl bg-slate-900/70 border border-cyan-400/35 backdrop-blur-xl shadow-[0_20px_50px_rgba(6,182,212,0.35)] flex items-center justify-center p-3">
              <img
                src="/boat-marker.png"
                alt="Live Vessel"
                className="h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(56,189,248,0.45)]"
              />
            </div>
            <div className="px-4 py-2 rounded-2xl bg-slate-900/85 border border-white/15 backdrop-blur-xl shadow-xl flex items-center gap-3 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-bold text-white tracking-wide">SAQQU · SS-DEV-001</span>
              <span className="font-mono text-cyan-300 flex items-center gap-1">
                <Navigation className="h-3 w-3" /> 12.5 kn
              </span>
            </div>
          </div>
        </div>

        {/* Top Brand Bar */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="inline-flex items-center gap-3.5 bg-white/95 px-4 py-2 rounded-2xl shadow-xl shadow-black/25">
            <img
              src="/wave-logo.png"
              alt="SeaSense AI"
              className="h-10 w-10 object-contain"
            />
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900 block leading-none">
                SeaSense AI
              </span>
              <span className="text-[10px] font-bold text-blue-600 tracking-wider uppercase mt-0.5 block">
                Maritime Command
              </span>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-semibold backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Telemetry Network Active</span>
          </div>
        </div>

        {/* Hero Copy & 3D Hover Feature Cards */}
        <div className="relative z-10 max-w-lg my-auto py-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-blue-300 text-xs font-semibold mb-5 backdrop-blur-sm">
            <Anchor className="h-3.5 w-3.5" />
            <span>Fleet Intelligence &amp; Vessel Safety</span>
          </div>

          <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight leading-[1.12] text-white">
            Precision Tracking for{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-indigo-300">
              Every Vessel at Sea.
            </span>
          </h1>

          <p className="mt-5 text-slate-300 text-sm xl:text-base leading-relaxed">
            Monitor live GPS telemetry, AI-predicted trajectories, ocean risk conditions, and
            emergency SOS dispatches from one unified maritime command dashboard.
          </p>

          <div className="grid grid-cols-3 gap-3.5 mt-9">
            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md p-4 transition-all duration-300 hover:-translate-y-1.5 hover:bg-white/15 hover:border-cyan-400/40 hover:shadow-[0_12px_30px_rgba(6,182,212,0.2)]">
              <div className="h-9 w-9 rounded-xl bg-blue-500/25 text-blue-300 flex items-center justify-center mb-3">
                <Radio className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-white">Live Telemetry</p>
              <p className="text-xs text-slate-300 mt-1">Real-time hardware &amp; mobile sync</p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md p-4 transition-all duration-300 hover:-translate-y-1.5 hover:bg-white/15 hover:border-cyan-400/40 hover:shadow-[0_12px_30px_rgba(6,182,212,0.2)]">
              <div className="h-9 w-9 rounded-xl bg-cyan-500/25 text-cyan-300 flex items-center justify-center mb-3">
                <Compass className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-white">Marine AI</p>
              <p className="text-xs text-slate-300 mt-1">LSTM path &amp; wave risk scoring</p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md p-4 transition-all duration-300 hover:-translate-y-1.5 hover:bg-white/15 hover:border-emerald-400/40 hover:shadow-[0_12px_30px_rgba(16,185,129,0.2)]">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/25 text-emerald-300 flex items-center justify-center mb-3">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <p className="text-sm font-bold text-white">SOS Dispatch</p>
              <p className="text-xs text-slate-300 mt-1">Instant boundary &amp; distress alerts</p>
            </div>
          </div>
        </div>

        {/* Bottom Metadata */}
        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-5">
          <span>SeaSense AI · Fleet Operations Portal</span>
          <span className="font-mono text-slate-400">v2.0 · PostGIS + LSTM</span>
        </div>
      </div>

      {/* Right Interactive 3D Tilt Login Panel */}
      <div
        className="lg:col-span-5 flex flex-col items-center justify-center p-6 sm:p-10 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 lg:from-slate-50 lg:via-slate-100/70 lg:to-blue-50/50"
        style={{ perspective: '1200px' }}
      >
        <div className="w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center justify-center mb-7">
            <div className="inline-flex items-center gap-3 bg-white px-4 py-2.5 rounded-2xl shadow-xl">
              <img src="/wave-logo.png" alt="SeaSense AI" className="h-9 w-9 object-contain" />
              <div>
                <h1 className="text-lg font-extrabold text-slate-900 leading-none">SeaSense AI</h1>
                <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mt-0.5">Maritime Command</p>
              </div>
            </div>
          </div>

          <div
            onMouseMove={handleCardMouseMove}
            onMouseLeave={resetCardTilt}
            style={{
              transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
              transformStyle: 'preserve-3d',
            }}
            className="bg-white rounded-3xl shadow-[0_24px_60px_-15px_rgba(15,23,42,0.18)] border border-slate-200/90 overflow-hidden transition-transform duration-200 ease-out"
          >
            {/* Top Gradient Accent Bar */}
            <div className="h-1.5 w-full bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600" />

            <div className="p-7 sm:p-9">
              <div className="mb-7">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-[11px] font-bold uppercase tracking-wider mb-3">
                  <Anchor className="h-3 w-3" />
                  <span>Command Access</span>
                </div>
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
                    className="w-full relative flex items-center justify-center bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-700 hover:via-indigo-700 hover:to-cyan-700 text-white py-3.5 px-4 rounded-2xl font-semibold text-sm shadow-lg shadow-blue-600/25 hover:shadow-blue-600/40 hover:-translate-y-0.5 active:translate-y-0 transition-all disabled:opacity-70 disabled:cursor-not-allowed group cursor-pointer"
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
    </div>
  );
}
