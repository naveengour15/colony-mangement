'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest, getUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function EventsPage() {
  const { user, canPermission, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [amountType, setAmountType] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (amountType) params.set('amount_type', amountType);
      const data = await apiRequest(`/events?${params.toString()}`);
      setRes(data);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [q, amountType, showToast]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader
          title="Colony Events"
          subtitle="COMMUNITY FESTIVALS & MEETS"
          actionHref="/events/create"
          actionLabel="Create Event"
          showAction={canPermission('Manage events')}
        />

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Event or location..."
            className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]"
          />
          <select
            value={amountType}
            onChange={(e) => setAmountType(e.target.value)}
            className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]"
          >
            <option value="">All contribution types</option>
            <option value="fixed">Fixed</option>
            <option value="open">Open</option>
          </select>
        </div>

        <div className="space-y-4">
          {(res?.data || []).map((e: any) => (
            <div key={e.id} className="glass-card rounded-3xl overflow-hidden border border-white/10 shadow-xl">
              {e.banner_path ? (
                <div className="relative overflow-hidden bg-[#120a24] border-b border-white/10">
                  <img src={getUploadUrl(e.banner_path)} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-45" />
                  <img src={getUploadUrl(e.banner_path)} alt={e.title} className="relative z-10 w-full h-auto max-h-72 object-contain mx-auto block" />
                  <div className="absolute top-3 inset-x-3 z-20 flex justify-between items-start gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-black/55 border border-white/20 font-mono text-[10px] font-bold text-[#ffd76a]">
                      {e.event_date}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-black/55 border border-white/20 font-mono text-[10px] font-bold text-white">
                      {e.amount_type === 'fixed' ? `₹${e.amount} / House` : 'Open Contribution'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="h-28 bg-gradient-to-r from-[#7c3aed] via-[#d946ef] to-[#f4bf32] p-4 flex flex-col justify-between">
                  <div className="flex justify-between">
                    <span className="px-2.5 py-1 rounded-full bg-black/40 font-mono text-[10px] font-bold text-[#ffd76a]">
                      {e.event_date}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-black/40 font-mono text-[10px] font-bold text-white">
                      {e.amount_type === 'fixed' ? `₹${e.amount} / House` : 'Open Contribution'}
                    </span>
                  </div>
                  <h3 className="font-display font-extrabold text-lg text-white truncate">{e.title}</h3>
                </div>
              )}

              <div className="p-4 space-y-3">
                {e.banner_path && <h3 className="font-display font-extrabold text-lg text-[#e8ddff]">{e.title}</h3>}
                <div className="text-xs text-white/70 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-base text-[#ffd76a]">location_on</span>
                  <span>{e.location || 'Shingapore Radhakunj Community Hall'}</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-white/5">
                  <span className="text-xs text-white/50">
                    <strong className="text-primary">{e.rsvps_count}</strong> attending
                  </span>
                  <Link
                    href={`/events/${e.id}`}
                    className="px-4 py-2 rounded-xl bg-white/[0.06] border border-white/15 text-[#e8ddff] font-bold text-xs"
                  >
                    Details & Contribute →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
