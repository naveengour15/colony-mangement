'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function EventsCreatePage() {
  const [form, setForm] = useState({
    title: '',
    description: '',
    location: 'Shingapore Radhakunj Community Park',
    event_date: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    amount_type: 'fixed',
    amount: '500',
    organiser_name: '',
    organiser_mobile: '',
  });
  const [banner, setBanner] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const { showToast } = useAuth();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (banner) fd.append('banner', banner);
      const res = await apiRequest('/events', { method: 'POST', body: fd, isFormData: true });
      showToast(res.message, 'success');
      router.push('/events');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  return (
    <AppShell backHref="/events">
      <div className="space-y-5">
        <PageHeader title="Create Event" subtitle="COMMUNITY CELEBRATION & GATHERING" />
        <form onSubmit={submit} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3.5">
          <input required placeholder="Event Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <textarea rows={3} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2.5">
            <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
            <input required type="date" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <select value={form.amount_type} onChange={(e) => setForm({ ...form, amount_type: e.target.value })} className="w-full bg-[#1e1638] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm">
              <option value="fixed">Fixed Per Household</option>
              <option value="open">Open Contribution</option>
            </select>
            {form.amount_type === 'fixed' && (
              <input type="number" placeholder="Amount (₹)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
            )}
          </div>
          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Event Banner (Optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setBanner(file);
                if (file) setPreview(URL.createObjectURL(file));
                else setPreview('');
              }}
              className="w-full text-xs text-white/70"
            />
            {preview && <img src={preview} alt="Preview" className="mt-2 w-full h-36 object-cover rounded-xl" />}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input placeholder="Organiser Name" value={form.organiser_name} onChange={(e) => setForm({ ...form, organiser_name: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
            <input placeholder="Organiser Mobile" value={form.organiser_mobile} onChange={(e) => setForm({ ...form, organiser_mobile: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
          </div>
          <button type="submit" className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ffd76a] via-[#f4bf32] to-[#d946ef] text-[#1a0b3d] font-bold text-sm cursor-pointer">
            Publish Event
          </button>
        </form>
      </div>
    </AppShell>
  );
}
