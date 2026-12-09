'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ServicesCreatePage() {
  const [form, setForm] = useState({ name: '', category: '', phone: '' });
  const { showToast } = useAuth();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiRequest('/services', { method: 'POST', body: JSON.stringify(form) });
    showToast(res.message, 'success');
    router.push('/services');
  }

  return (
    <AppShell backHref="/services">
      <div className="space-y-5">
        <PageHeader title="Add Service Provider" subtitle="VERIFIED LOCAL CONTACT" />
        <form onSubmit={submit} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3">
          <input required placeholder="Provider Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <input required placeholder="Category (e.g. Plumber, Electrician)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <input required placeholder="Phone Number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
          <button type="submit" className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-sm cursor-pointer">
            Add Provider
          </button>
        </form>
      </div>
    </AppShell>
  );
}
