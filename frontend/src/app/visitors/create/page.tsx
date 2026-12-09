'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function VisitorsCreatePage() {
  const [form, setForm] = useState({ visitor_name: '', phone: '', purpose: '', vehicle_no: '' });
  const { showToast } = useAuth();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiRequest('/visitors', { method: 'POST', body: JSON.stringify(form) });
    showToast(res.message, 'success');
    router.push('/visitors');
  }

  return (
    <AppShell backHref="/visitors">
      <div className="space-y-5">
        <PageHeader title="Add Visitor Pass" subtitle="PRE-REGISTER EXPECTED GUEST" />
        <form onSubmit={submit} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3">
          <input required placeholder="Visitor Name" value={form.visitor_name} onChange={(e) => setForm({ ...form, visitor_name: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
          <input placeholder="Purpose" value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <input placeholder="Vehicle No" value={form.vehicle_no} onChange={(e) => setForm({ ...form, vehicle_no: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
          <button type="submit" className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-sm cursor-pointer">
            Create Visitor Pass
          </button>
        </form>
      </div>
    </AppShell>
  );
}
