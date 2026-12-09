'use client';

import { useRouter } from 'next/navigation';
import React, { useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ExpensesCreatePage() {
  const [form, setForm] = useState({
    title: '',
    category: 'Maintenance',
    amount: '',
    expense_date: new Date().toISOString().slice(0, 10),
    bill_no: '',
    description: '',
  });
  const [billPhoto, setBillPhoto] = useState<File | null>(null);
  const { showToast } = useAuth();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (billPhoto) fd.append('bill_photo', billPhoto);
      const res = await apiRequest('/expenses', { method: 'POST', body: fd, isFormData: true });
      showToast(res.message, 'success');
      router.push('/expenses');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  return (
    <AppShell backHref="/expenses">
      <div className="space-y-5">
        <PageHeader title="Add Expense" subtitle="RECORD COLONY EXPENDITURE" />
        <form onSubmit={submit} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3">
          <input required placeholder="Expense Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <div className="grid grid-cols-2 gap-2.5">
            <input required placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
            <input required type="number" min={1} placeholder="Amount (₹)" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <input required type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
            <input placeholder="Bill No (Optional)" value={form.bill_no} onChange={(e) => setForm({ ...form, bill_no: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <textarea rows={2} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2 text-sm" />
          <input type="file" accept="image/*" onChange={(e) => setBillPhoto(e.target.files?.[0] || null)} className="w-full text-xs text-white/70" />
          <button type="submit" className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-sm cursor-pointer">
            Save Expense
          </button>
        </form>
      </div>
    </AppShell>
  );
}
