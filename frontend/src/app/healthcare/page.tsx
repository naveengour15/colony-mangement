'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function HealthcarePage() {
  const { user, canPermission, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [form, setForm] = useState({ name: '', category: '', phone: '', address: '' });

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category) params.set('category', category);
    setRes(await apiRequest(`/healthcare?${params.toString()}`));
  }, [q, category]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function addContact(e: React.FormEvent) {
    e.preventDefault();
    const r = await apiRequest('/healthcare', { method: 'POST', body: JSON.stringify(form) });
    showToast(r.message, 'success');
    setForm({ name: '', category: '', phone: '', address: '' });
    load();
  }

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader title="Healthcare & Emergency" subtitle="HOSPITALS, CLINICS & PHARMACIES" />

        {canPermission('Manage residents') && (
          <form onSubmit={addContact} className="glass-card rounded-2xl p-4 border border-white/15 space-y-2.5">
            <h3 className="font-display text-xs font-bold uppercase text-[#ffd76a]">Add Healthcare Contact</h3>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Facility Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
              <input required placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs font-mono" />
              <input placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
            </div>
            <button type="submit" className="w-full py-2 rounded-xl bg-primary/20 text-primary font-bold text-xs cursor-pointer">Save Contact</button>
          </form>
        )}

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Facility, category, phone or address..." className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs">
            <option value="">All categories</option>
            {(res?.categories || []).map((c: string) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="space-y-4">
          {Object.entries(res?.grouped || {}).map(([cat, items]: [string, any]) => (
            <div key={cat} className="space-y-2">
              <h3 className="font-display font-bold text-xs text-[#ffd76a] uppercase tracking-wider px-1">{cat}</h3>
              {items.map((c: any) => (
                <div key={c.id} className="glass-card rounded-2xl p-3.5 border border-white/10 flex items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display font-bold text-sm text-[#e8ddff]">{c.name}</h4>
                    {c.address && <div className="text-[11px] text-white/50">{c.address}</div>}
                    <div className="font-mono text-xs text-white/70">{c.phone}</div>
                  </div>
                  <a href={`tel:${c.phone}`} className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 font-bold text-xs">Call</a>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
