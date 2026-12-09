'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function NoticesCreatePage() {
  const [form, setForm] = useState({ title: '', tag: 'Notice', body: '' });
  const { showToast } = useAuth();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest('/notices', { method: 'POST', body: JSON.stringify(form) });
      showToast(res.message, 'success');
      router.push('/notices');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  return (
    <AppShell backHref="/notices">
      <div className="space-y-5">
        <PageHeader title="Post Notice" subtitle="PUBLISH OFFICIAL CIRCULAR" />
        <form onSubmit={submit} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3">
          <input required placeholder="Notice Headline" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <select value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} className="w-full bg-[#1e1638] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm">
            <option value="Notice">Notice</option>
            <option value="Urgent">Urgent</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Security">Security</option>
            <option value="Event">Event</option>
          </select>
          <textarea required rows={4} placeholder="Notice details..." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2 text-sm" />
          <button type="submit" className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-sm cursor-pointer">
            Publish Notice
          </button>
        </form>
      </div>
    </AppShell>
  );
}
