'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ResidentsCreatePage() {
  const [form, setForm] = useState({ name: '', mobile: '', email: '', house_no: '', block: '', members_count: '1', password: '' });
  const { showToast } = useAuth();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest('/residents', {
        method: 'POST',
        body: JSON.stringify({ ...form, members_count: Number(form.members_count) || 1 }),
      });
      showToast(res.message, 'success');
      router.push('/residents');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  return (
    <AppShell backHref="/residents">
      <div className="space-y-5">
        <PageHeader title="Add Resident" subtitle="CREATE APPROVED HOUSEHOLD" />
        <form onSubmit={submit} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3">
          <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <input required placeholder="Mobile" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
          <div className="grid grid-cols-2 gap-2.5">
            <input required placeholder="House No" value={form.house_no} onChange={(e) => setForm({ ...form, house_no: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
            <input placeholder="Block" value={form.block} onChange={(e) => setForm({ ...form, block: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <input required type="password" minLength={6} placeholder="Initial Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <button type="submit" className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-sm cursor-pointer">
            Save Resident
          </button>
        </form>
      </div>
    </AppShell>
  );
}
