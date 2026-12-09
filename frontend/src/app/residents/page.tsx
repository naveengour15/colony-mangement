'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ResidentsPage() {
  const { user, canPermission, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (status) params.set('status', status);
      const data = await apiRequest(`/residents?${params.toString()}`);
      setRes(data);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [q, status, showToast]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function action(id: string, type: 'approve' | 'reject') {
    try {
      const r = await apiRequest(`/residents/${id}/${type}`, { method: 'POST' });
      showToast(r.message, 'success');
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader
          title="Residents"
          subtitle="COLONY HOUSEHOLD DIRECTORY"
          actionHref="/residents/create"
          actionLabel="Add Resident"
          showAction={canPermission('Manage residents')}
        />

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Name, mobile, block or house..."
            className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]"
          >
            <option value="">All statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="space-y-3">
          {(res?.data || []).map((r: any) => (
            <div key={r.id} className="glass-card rounded-2xl p-4 border border-white/10 space-y-2">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="font-display font-bold text-sm text-[#e8ddff]">{r.name}</h4>
                  <div className="font-mono text-[11px] text-[#ffd76a]">
                    House {r.house_no} {r.block ? `· Block ${r.block}` : ''}
                  </div>
                  <div className="font-mono text-[11px] text-white/50">{r.mobile}</div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 font-mono text-[10px] font-bold uppercase">
                  {r.status}
                </span>
              </div>
              {canPermission('Manage residents') && r.status === 'pending' && (
                <div className="flex gap-2 pt-2 border-t border-white/5">
                  <button
                    onClick={() => action(r.id, 'approve')}
                    className="flex-1 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-bold cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => action(r.id, 'reject')}
                    className="flex-1 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-bold cursor-pointer"
                  >
                    Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
