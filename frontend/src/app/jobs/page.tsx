'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function JobsPage() {
  const { user, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (type) params.set('type', type);
    setRes(await apiRequest(`/jobs?${params.toString()}`));
  }, [q, type]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function closeJob(id: string) {
    const r = await apiRequest(`/jobs/${id}/close`, { method: 'POST' });
    showToast(r.message, 'success');
    load();
  }

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader title="Jobs & Local Help" subtitle="COLONY JOB & SERVICE PORTAL" actionHref="/jobs/create" actionLabel="Post Job" showAction={true} />

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, details or contact..." className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
          <select value={type} onChange={(e) => setType(e.target.value)} className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs">
            <option value="">All listing types</option>
            <option value="job">Jobs</option>
            <option value="service">Services</option>
          </select>
        </div>

        <div className="space-y-3">
          {(res?.data || []).map((j: any) => (
            <div key={j.id} className={`glass-card rounded-2xl p-4 border border-white/10 space-y-2.5 ${j.status === 'closed' ? 'opacity-75' : ''}`}>
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h4 className="font-display font-bold text-sm text-[#e8ddff]">{j.title}</h4>
                  <div className="text-[11px] text-white/50">Posted by {j.poster?.name || 'Resident'}</div>
                </div>
                <div className="flex gap-1.5">
                  {j.status === 'closed' && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 font-mono text-[9px] font-bold">
                      CLOSED
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[9px] font-bold uppercase">
                    {j.type}
                  </span>
                </div>
              </div>
              {j.description && <p className="text-xs text-white/70">{j.description}</p>}
              <div className="flex justify-between items-center pt-2 border-t border-white/5 text-xs font-mono">
                {j.status === 'closed' ? (
                  <span className="text-[10px] text-rose-300/80">Closed{j.closed_by_name ? ` by ${j.closed_by_name}` : ''}</span>
                ) : j.can_close ? (
                  <button onClick={() => closeJob(j.id)} className="px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[10px] font-bold cursor-pointer">
                    Close Job
                  </button>
                ) : (
                  <span className="text-[10px] text-white/40">CONTACT</span>
                )}
                <a href={`tel:${j.contact}`} className="text-[#ffd76a] font-bold">{j.contact}</a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
