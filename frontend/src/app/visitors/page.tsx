'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function VisitorsPage() {
  const { user, canPermission, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (status) params.set('status', status);
    setRes(await apiRequest(`/visitors?${params.toString()}`));
  }, [q, status]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function gateAction(id: string, action: 'checkin' | 'checkout') {
    const r = await apiRequest(`/visitors/${id}/${action}`, { method: 'POST' });
    showToast(r.message, 'success');
    load();
  }

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader title="Gate & Visitors" subtitle="SECURITY & VISITOR LOGS" actionHref="/visitors/create" actionLabel="Add Visitor" showAction={true} />

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Visitor, resident, phone or vehicle..." className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs">
            <option value="">All statuses</option>
            <option value="expected">Expected</option>
            <option value="checked_in">Checked In</option>
            <option value="checked_out">Checked Out</option>
          </select>
        </div>

        <div className="space-y-3">
          {(res?.data || []).map((v: any) => (
            <div key={v.id} className="glass-card rounded-2xl p-4 border border-white/10 space-y-2">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="font-display font-bold text-sm text-[#e8ddff]">{v.visitor_name}</h4>
                  <div className="text-[11px] text-white/50">{v.purpose || 'Guest'} · {v.resident?.name} (House {v.resident?.house_no})</div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white/10 font-mono text-[9px] font-bold uppercase">{v.status}</span>
              </div>
              {(canPermission('Manage residents') || user?.role === 'security') && v.status !== 'checked_out' && (
                <div className="flex gap-2 pt-1">
                  {v.status === 'expected' && (
                    <button onClick={() => gateAction(v.id, 'checkin')} className="px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-bold cursor-pointer">
                      Check In
                    </button>
                  )}
                  {v.status === 'checked_in' && (
                    <button onClick={() => gateAction(v.id, 'checkout')} className="px-3 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold cursor-pointer">
                      Check Out
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
