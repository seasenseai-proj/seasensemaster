"use client";

import React, { useEffect } from 'react';
import { Anchor, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const router = useRouter();

  useEffect(() => {
    const timer = setTimeout(() => {
      router.replace('/login');
    }, 2000);
    return () => clearTimeout(timer);
  }, [router]);

  return (
    <div className="flex min-h-screen bg-slate-50 items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100 p-8 text-center">
        <div className="h-16 w-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <Anchor className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 mb-2">Public Signup Disabled</h2>
        <p className="text-slate-500 text-sm mb-6 leading-relaxed">
          SeaSense AI operates as a secured enterprise platform. Accounts are provisioned and assigned roles directly by system administrators.
        </p>
        <div className="flex items-center justify-center gap-2 text-blue-600 text-sm font-semibold">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Redirecting to login portal...</span>
        </div>
        <div className="mt-6 pt-6 border-t border-slate-100">
          <Link href="/login" className="text-sm font-semibold text-blue-600 hover:underline">
            Go to Login Now →
          </Link>
        </div>
      </div>
    </div>
  );
}
