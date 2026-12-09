'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest, getUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ExpensesPage() {
  const { user, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (category) params.set('category', category);
      const data = await apiRequest(`/expenses?${params.toString()}`);
      setRes(data);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [q, category, showToast]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader
          title="Colony Expenses"
          subtitle="BILLS & EXPENDITURE LEDGER"
          actionHref="/expenses/create"
          actionLabel="Add Expense"
          showAction={!!res?.canManage}
        />

        <div className="glass-card rounded-2xl p-4 border border-white/15">
          <span className="font-mono text-[10px] text-[#ffd76a] uppercase">TOTAL EXPENSES</span>
          <div className="font-mono text-2xl font-black text-[#ffd76a]">
            ₹{Number(res?.totalAmount ?? 0).toLocaleString('en-IN')}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Title, bill no, category..."
            className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]"
          >
            <option value="">All categories</option>
            {(res?.categories || []).map((c: string) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3">
          {(res?.data || []).map((e: any) => (
            <div key={e.id} className="glass-card rounded-2xl p-4 border border-white/10 space-y-2">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h4 className="font-display font-bold text-sm text-[#e8ddff]">{e.title}</h4>
                  <div className="font-mono text-[10px] text-white/50">
                    {e.category} · {e.expense_date} {e.bill_no ? `· Bill #${e.bill_no}` : ''}
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-[#ffd76a]">₹{Number(e.amount).toLocaleString('en-IN')}</span>
              </div>
              {e.description && <p className="text-xs text-white/70">{e.description}</p>}
              <div className="flex justify-between items-center pt-1 text-xs">
                {e.bill_photo ? (
                  <a href={getUploadUrl(e.bill_photo)} target="_blank" className="text-primary font-mono text-[11px] hover:underline">
                    View Bill Photo
                  </a>
                ) : (
                  <span />
                )}
                {res?.canManage && (
                  <Link href={`/expenses/${e.id}/edit`} className="text-[#ffd76a] font-mono text-[11px] hover:underline">
                    Edit →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
