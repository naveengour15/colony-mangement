'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function JobsCreatePage() {
  const [form, setForm] = useState({ title: '', type: 'job', contact: '', description: '' });
  const { showToast } = useAuth();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiRequest('/jobs', { method: 'POST', body: JSON.stringify(form) });
    showToast(res.message, 'success');
    router.push('/jobs');
  }

  return (
    <AppShell backHref="/jobs">
      <div className="space-y-5">
        <PageHeader title="Post Job / Service" subtitle="COMMUNITY JOB BOARD" />
        <form onSubmit={submit} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3">
          <input required placeholder="Job or Service Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full bg-[#1e1638] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm">
            <option value="job">Job Opening</option>
            <option value="service">Service Offered</option>
          </select>
          <input required placeholder="Contact Number" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
          <textarea rows={3} placeholder="Details..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2 text-sm" />
          <button type="submit" className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-sm cursor-pointer">
            Publish Listing
          </button>
        </form>
      </div>
    </AppShell>
  );
}
