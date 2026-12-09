'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function TenantAdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { setSession, showToast } = useAuth();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest('/tenant-admin/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      await setSession(res.accessToken, res.refreshToken);
      showToast('Colony Admin signed in', 'success');
      router.push('/tenant-admin');
    } catch (err: any) {
      setError(err.message || 'Invalid credentials');
    }
  }

  return (
    <div className="min-h-screen bg-[#0b1020] text-[#e5e7eb] flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-md bg-[#151c2e] border border-[#293247] rounded-2xl p-6 space-y-4">
        <div>
          <p className="text-[11px] font-bold text-[#f4bf32] uppercase tracking-wider">COLONY ADMINISTRATION</p>
          <h1 className="text-2xl font-bold text-white mt-1">Colony Admin Sign In</h1>
        </div>
        {error && <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">{error}</div>}
        <input required type="email" placeholder="Colony Admin Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3.5 py-2.5 text-sm text-white" />
        <input required type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3.5 py-2.5 text-sm text-white" />
        <button type="submit" className="w-full py-3 rounded-xl bg-[#f4bf32] text-[#111827] font-bold text-sm cursor-pointer">
          Sign In
        </button>
      </form>
    </div>
  );
}
