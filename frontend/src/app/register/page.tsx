'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function RegisterPage() {
  const [form, setForm] = useState({
    name: '',
    mobile: '',
    email: '',
    house_no: '',
    block: '',
    members_count: '1',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useAuth();
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          members_count: Number(form.members_count) || 1,
        }),
      });
      showToast(res.message || 'Registration submitted!', 'success');
      router.push('/login');
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#160d2f] text-[#e8ddff] flex flex-col justify-center px-4 py-8 max-w-md mx-auto">
      <div className="text-center mb-6">
        <h1 className="font-display text-2xl font-extrabold text-[#e8ddff]">Resident Registration</h1>
        <p className="text-xs text-[#ffd76a]/80 font-mono mt-1">SHINGAPORE RADHAKUNJ</p>
      </div>

      <form onSubmit={handleSubmit} className="glass-card rounded-3xl p-6 border border-white/15 space-y-3.5 shadow-2xl">
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs">{error}</div>
        )}

        <div>
          <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Full Name</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Suresh Gupta"
            className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Mobile</label>
            <input
              required
              type="tel"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              placeholder="10-digit mobile"
              className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#e8ddff]"
            />
          </div>
          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Email (Optional)</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@email.com"
              className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff]"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">House No</label>
            <input
              required
              value={form.house_no}
              onChange={(e) => setForm({ ...form, house_no: e.target.value })}
              placeholder="B-204"
              className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-sm text-[#e8ddff]"
            />
          </div>
          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Block</label>
            <input
              value={form.block}
              onChange={(e) => setForm({ ...form, block: e.target.value })}
              placeholder="B"
              className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-sm text-[#e8ddff]"
            />
          </div>
          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Members</label>
            <input
              type="number"
              min={1}
              value={form.members_count}
              onChange={(e) => setForm({ ...form, members_count: e.target.value })}
              className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-sm text-[#e8ddff]"
            />
          </div>
        </div>

        <div>
          <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Password</label>
          <input
            required
            type="password"
            minLength={6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="Minimum 6 characters"
            className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ffd76a] via-[#f4bf32] to-[#d946ef] text-[#1a0b3d] font-display font-extrabold text-sm cursor-pointer active:scale-95 transition"
        >
          {submitting ? 'Submitting...' : 'Submit Registration'}
        </button>

        <div className="text-center text-xs text-white/60 pt-1">
          Already registered?{' '}
          <Link href="/login" className="text-[#ffd76a] font-bold hover:underline">
            Sign In
          </Link>
        </div>
      </form>
    </div>
  );
}
