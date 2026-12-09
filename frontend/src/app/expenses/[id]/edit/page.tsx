'use client';

import { useParams, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ExpensesEditPage() {
  const { id } = useParams<{ id: string }>();
  const [form, setForm] = useState({ title: '', category: '', amount: '', expense_date: '', bill_no: '', description: '' });
  const { showToast } = useAuth();
  const router = useRouter();

  useEffect(() => {
    apiRequest(`/expenses/${id}`).then((e) => {
      setForm({
        title: e.title || '',
        category: e.category || '',
        amount: String(e.amount || ''),
        expense_date: e.expense_date || '',
        bill_no: e.bill_no || '',
        description: e.description || '',
      });
    });
  }, [id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(form) });
      showToast(res.message, 'success');
      router.push('/expenses');
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  return (
    <AppShell backHref="/expenses">
      <div className="space-y-5">
        <PageHeader title="Edit Expense" subtitle="UPDATE EXPENDITURE ENTRY" />
        <form onSubmit={submit} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3">
          <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <div className="grid grid-cols-2 gap-2.5">
            <input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
            <input required type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
          </div>
          <input required type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm" />
          <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2 text-sm" />
          <button type="submit" className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-sm cursor-pointer">
            Update Expense
          </button>
        </form>
      </div>
    </AppShell>
  );
}
