'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ComplaintsCreatePage() {
  const [form, setForm] = useState({ category: 'plumbing', title: '', description: '' });
  const [image, setImage] = useState<File | null>(null);
  const { showToast } = useAuth();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('category', form.category);
      fd.append('title', form.title);
      fd.append('description', form.description);
      if (image) fd.append('image', image);
      const res = await apiRequest('/complaints', { method: 'POST', body: fd, isFormData: true });
      showToast(res.message, 'success');
      router.push('/complaints');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  return (
    <AppShell backHref="/complaints">
      <div className="space-y-5">
        <PageHeader title="Raise Ticket" subtitle="SUBMIT HELPDESK COMPLAINT" />
        <form onSubmit={submit} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3.5">
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full bg-[#1e1638] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm">
            <option value="plumbing">Plumbing</option>
            <option value="electrical">Electrical</option>
            <option value="generator">Generator</option>
            <option value="other">Other</option>
          </select>
          <input required placeholder="Issue Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <textarea rows={3} placeholder="Detailed description..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2 text-sm" />
          <input type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] || null)} className="w-full text-xs text-white/70" />
          <button type="submit" className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ffd76a] via-[#f4bf32] to-[#d946ef] text-[#1a0b3d] font-bold text-sm cursor-pointer">
            Submit Ticket
          </button>
        </form>
      </div>
    </AppShell>
  );
}
