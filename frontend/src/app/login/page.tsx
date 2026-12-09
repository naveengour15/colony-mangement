'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function LoginPage() {
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { setSession, showToast } = useAuth();
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ mobile, password }),
      });
      await setSession(data.accessToken, data.refreshToken);
      showToast('Welcome back!', 'success');
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#160d2f] text-[#e8ddff] flex flex-col justify-center px-4 py-8 max-w-md mx-auto relative">
      <div className="glow-orb-bg bg-[#7c3aed]/20 -top-20 -left-20" />
      <div className="flex flex-col items-center mb-8 text-center relative z-10">
        <div className="w-20 h-20 mb-4 rounded-3xl bg-gradient-to-tr from-[#ffd76a] via-[#f4bf32] to-[#7c3aed] flex items-center justify-center font-display font-black text-[#1a0b3d] text-3xl shadow-[0_0_30px_rgba(244,191,50,0.4)] ring-4 ring-white/10">
          SRK
        </div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#e8ddff]">Shingapore Radhakunj</h1>
        <p className="text-[13.5px] font-medium text-[#c9b6ff]/75 tracking-wide mt-1">Smart Colony Resident Portal</p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="glass-card rounded-3xl p-6 relative z-10 shadow-2xl border border-white/15 space-y-4"
      >
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-medium">
            {error}
          </div>
        )}

        <div>
          <label className="font-mono text-[10.5px] font-bold text-[#ffd76a] tracking-wider uppercase block mb-1">
            Mobile Number
          </label>
          <input
            type="tel"
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder="e.g. 9800000001"
            required
            className="w-full bg-white/[0.04] border border-white/15 focus:border-[#ffd76a] rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#e8ddff] placeholder:text-white/30 focus:outline-none"
          />
        </div>

        <div>
          <label className="font-mono text-[10.5px] font-bold text-[#ffd76a] tracking-wider uppercase block mb-1">
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            required
            className="w-full bg-white/[0.04] border border-white/15 focus:border-[#ffd76a] rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff] placeholder:text-white/30 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ffd76a] via-[#f4bf32] to-[#d946ef] text-[#1a0b3d] font-display font-extrabold text-base tracking-wide flex items-center justify-center gap-2 shadow-[0_8px_25px_rgba(217,70,239,0.35)] active:scale-95 transition-all cursor-pointer disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-xl font-bold">login</span>
          <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
        </button>

        <div className="pt-2 text-center text-xs text-white/60 space-y-2">
          <div>
            New resident?{' '}
            <Link href="/register" className="text-[#ffd76a] font-bold hover:underline">
              Register Household
            </Link>
          </div>
          <div className="flex justify-center gap-4 text-[11px] text-white/40 pt-1">
            <Link href="/tenant-admin/login" className="hover:text-white">
              Colony Admin
            </Link>
            <Link href="/super-admin/login" className="hover:text-white">
              SuperAdmin
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}
