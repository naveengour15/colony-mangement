'use client';

import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ParkingCreatePage() {
  const [form, setForm] = useState({ slot_no: '', type: 'car', house_no: '', vehicle_no: '', user_id: '' });
  const [residents, setResidents] = useState<any[]>([]);
  const { showToast } = useAuth();
  const router = useRouter();

  useEffect(() => {
    apiRequest('/parking').then((d) => setResidents(d.residents || []));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiRequest('/parking', { method: 'POST', body: JSON.stringify(form) });
    showToast(res.message, 'success');
    router.push('/parking');
  }

  return (
    <AppShell backHref="/parking">
      <div className="space-y-5">
        <PageHeader title="Add Parking Slot" subtitle="ALLOCATE SOCIETY PARKING" />
        <form onSubmit={submit} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3">
          <input required placeholder="Slot No (e.g. P-01)" value={form.slot_no} onChange={(e) => setForm({ ...form, slot_no: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="w-full bg-[#1e1638] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm">
            <option value="car">Car</option>
            <option value="bike">Bike</option>
            <option value="other">Other</option>
          </select>
          <select value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })} className="w-full bg-[#1e1638] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm">
            <option value="">-- Vacant --</option>
            {residents.map((r) => <option key={r.id} value={r.id}>{r.name} (House {r.house_no})</option>)}
          </select>
          <input placeholder="Vehicle No" value={form.vehicle_no} onChange={(e) => setForm({ ...form, vehicle_no: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
          <button type="submit" className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-sm cursor-pointer">
            Save Slot
          </button>
        </form>
      </div>
    </AppShell>
  );
}
