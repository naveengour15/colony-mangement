'use client';

import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function MaintenanceCreatePage() {
  const { user, showToast } = useAuth();
  const router = useRouter();
  const [meta, setMeta] = useState<any>(null);
  const [nextRate, setNextRate] = useState('500');
  const [form, setForm] = useState({
    user_id: 'all',
    period: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    amount: '500',
    due_date: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
  });

  useEffect(() => {
    if (!user) return;
    apiRequest('/maintenance/meta')
      .then((m) => {
        setMeta(m);
        const def = String(m.currentDefaultAmount ?? 500);
        setNextRate(String(m.nextMonthAmount ?? def));
        setForm((f) => ({ ...f, amount: def }));
      })
      .catch((err) => showToast(err.message, 'error'));
  }, [user, showToast]);

  async function saveNextRate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest('/maintenance/default-amount', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(nextRate) }),
      });
      showToast(res.message, 'success');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  async function submitBill(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest('/maintenance', {
        method: 'POST',
        body: JSON.stringify({ ...form, amount: Number(form.amount) }),
      });
      showToast(res.message, 'success');
      router.push('/maintenance');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  return (
    <AppShell backHref="/maintenance">
      <div className="space-y-5">
        <PageHeader title="Generate Bill" subtitle="MAINTENANCE INVOICE & DUES" />

        {meta?.canConfigureDefaultAmount && (
          <form onSubmit={saveNextRate} className="glass-card rounded-2xl p-5 border border-[#ffd76a]/25 space-y-3">
            <div className="flex justify-between items-center border-b border-white/10 pb-2">
              <div>
                <h3 className="font-display text-xs font-bold text-[#e8ddff] uppercase">Monthly Maintenance Rate</h3>
                <p className="text-[11px] text-white/50">
                  Applies automatically from <strong className="text-[#ffd76a]">{meta.nextMonthLabel}</strong> onwards
                </p>
              </div>
              <span className="font-mono text-[10px] font-bold text-[#ffd76a]">
                Current: ₹{meta.currentDefaultAmount}
              </span>
            </div>
            <div className="flex gap-2 items-end">
              <input
                type="number"
                min={1}
                required
                value={nextRate}
                onChange={(e) => setNextRate(e.target.value)}
                className="flex-1 bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2 text-sm font-mono text-[#e8ddff]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-xs cursor-pointer"
              >
                Save Rate
              </button>
            </div>
          </form>
        )}

        <form onSubmit={submitBill} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3.5">
          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Select Resident</label>
            <select
              value={form.user_id}
              onChange={(e) => setForm({ ...form, user_id: e.target.value })}
              className="w-full bg-[#1e1638] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff]"
            >
              <option value="all">All Residents ({meta?.residents?.length ?? 0} Households)</option>
              {(meta?.residents || []).map((r: any) => (
                <option key={r.id} value={r.id}>
                  {r.name} (House {r.house_no})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Billing Period</label>
            <input
              required
              value={form.period}
              onChange={(e) => setForm({ ...form, period: e.target.value })}
              className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Amount (₹)</label>
              <input
                type="number"
                required
                min={1}
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#e8ddff]"
              />
            </div>
            <div>
              <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Due Date</label>
              <input
                type="date"
                required
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#ffd76a] via-[#f4bf32] to-[#d946ef] text-[#1a0b3d] font-display font-extrabold text-sm cursor-pointer"
          >
            Issue Invoice
          </button>
        </form>
      </div>
    </AppShell>
  );
}
