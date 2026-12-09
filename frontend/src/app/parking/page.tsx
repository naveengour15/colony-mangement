'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ParkingPage() {
  const { user, canPermission } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (type) params.set('type', type);
    setRes(await apiRequest(`/parking?${params.toString()}`));
  }, [q, type]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader title="Parking Slots" subtitle="VEHICLE & SLOT ALLOCATION" actionHref="/parking/create" actionLabel="Add Slot" showAction={canPermission('Manage residents')} />

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Slot, house, resident or vehicle..." className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
          <select value={type} onChange={(e) => setType(e.target.value)} className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs">
            <option value="">All vehicle types</option>
            <option value="car">Car</option>
            <option value="bike">Bike</option>
            <option value="other">Other</option>
          </select>
        </div>

        <div className="space-y-3">
          {(res?.data || []).map((s: any) => (
            <div key={s.id} className="glass-card rounded-2xl p-4 border border-white/10 flex justify-between items-center">
              <div>
                <h4 className="font-display font-bold text-sm text-[#e8ddff]">Slot {s.slot_no} ({s.type.toUpperCase()})</h4>
                <div className="font-mono text-[11px] text-white/50">
                  {s.user ? `${s.user.name} · House ${s.house_no || s.user.house_no}` : 'Vacant Slot'} {s.vehicle_no ? `· ${s.vehicle_no}` : ''}
                </div>
              </div>
              <span className={`px-2 py-0.5 rounded-full font-mono text-[9px] font-bold ${s.user_id ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-white/50'}`}>
                {s.user_id ? 'ASSIGNED' : 'VACANT'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
