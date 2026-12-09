'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ServicesPage() {
  const { user, canPermission } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category) params.set('category', category);
    setRes(await apiRequest(`/services?${params.toString()}`));
  }, [q, category]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader title="Local Services" subtitle="COMMUNITY SERVICE DIRECTORY" actionHref="/services/create" actionLabel="Add Provider" showAction={canPermission('Manage residents')} />

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, category or phone..." className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]">
            <option value="">All categories</option>
            {(res?.categories || []).map((c: string) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div className="space-y-3">
          {(res?.data || []).map((p: any) => (
            <div key={p.id} className="glass-card rounded-2xl p-4 border border-white/10 flex items-center justify-between gap-3">
              <div>
                <h4 className="font-display font-bold text-sm text-[#e8ddff]">{p.name}</h4>
                <div className="font-mono text-[10px] text-[#ffd76a] uppercase">{p.category}</div>
                <div className="font-mono text-xs text-white/60 mt-0.5">{p.phone}</div>
              </div>
              <a href={`tel:${p.phone}`} className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-bold text-xs">
                Call
              </a>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
