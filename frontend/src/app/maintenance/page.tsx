'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function MaintenancePage() {
  const { user, canPermission, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState('');
  const [status, setStatus] = useState('');

  const loadBills = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (period) params.set('period', period);
      if (status) params.set('status', status);
      const qs = params.toString();
      const data = await apiRequest(`/maintenance${qs ? `?${qs}` : ''}`);
      setRes(data);
    } catch (err: any) {
      showToast(err.message || 'Failed to load maintenance bills', 'error');
    }
  }, [search, period, status, showToast]);

  useEffect(() => {
    if (user) loadBills();
  }, [user, loadBills]);

  async function handlePay(bill: any) {
    try {
      const response = bill.exists
        ? await apiRequest(`/maintenance/${bill.id}/pay`, { method: 'POST' })
        : await apiRequest('/maintenance/pay-resident', {
            method: 'POST',
            body: JSON.stringify({ user_id: bill.user_id, period: bill.period, amount: bill.amount }),
          });
      showToast(response.message, 'success');
      loadBills();
    } catch (err: any) {
      showToast(err.message || 'Payment failed', 'error');
    }
  }

  async function handleRestore(id: string) {
    try {
      const response = await apiRequest(`/maintenance/${id}/restore`, { method: 'POST' });
      showToast(response.message, 'success');
      loadBills();
    } catch (err: any) {
      showToast(err.message || 'Restore failed', 'error');
    }
  }

  const canManage = canPermission('Manage bills');
  const bills = res?.data || [];

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader
          title="Maintenance & Bills"
          subtitle="SOCIETY DUES & PAYMENTS"
          actionHref="/maintenance/create"
          actionLabel="Add Bill"
          showAction={canManage}
        />

        <div className="glass-card rounded-3xl p-5 border border-white/15 bg-gradient-to-br from-[#ffd76a]/10 via-transparent to-[#7c3aed]/10">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ffd76a]">
            {canManage ? 'TOTAL SOCIETY OUTSTANDING' : 'YOUR OUTSTANDING DUES'}
          </span>
          <div className="font-mono text-3xl font-black text-[#ffd76a] mt-1">
            ₹{Number(res?.totalPending ?? 0).toLocaleString('en-IN')}
          </div>
          <p className="text-xs text-white/50 mt-1">
            {res?.selectedPeriod === 'all' ? 'All Months' : res?.selectedPeriod || res?.currentPeriod}
          </p>
        </div>

        <div className="glass-card rounded-2xl p-4 border border-white/15 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search resident, mobile, house..."
              className="w-full bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff] placeholder:text-white/30"
            />
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="w-full bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]"
            >
              <option value="">Current Month ({res?.currentPeriod || 'Current'})</option>
              <option value="all">All Months (Since Registration)</option>
              {(res?.availablePeriods || []).map((p: string) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
            {[
              { val: '', label: 'All' },
              { val: 'pending', label: 'Pending' },
              { val: 'paid', label: 'Paid' },
              { val: 'overdue', label: 'Overdue' },
              ...(canManage ? [{ val: 'trashed', label: 'Trash' }] : []),
            ].map((chip) => (
              <button
                key={chip.val}
                type="button"
                onClick={() => setStatus(chip.val)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition ${
                  status === chip.val
                    ? 'bg-primary/20 border-primary text-primary'
                    : 'border-white/10 text-white/60 hover:text-white'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="glass-card rounded-2xl border border-white/15 overflow-hidden">
          {bills.length === 0 ? (
            <div className="p-8 text-center text-xs text-white/40">No maintenance bills found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-[#ffd76a] font-mono text-[10px] uppercase">
                    <th className="py-2.5 px-3">Resident / Period</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {bills.map((bill: any) => (
                    <tr key={bill.id} className="hover:bg-white/[0.03]">
                      <td className="py-3 px-3">
                        <div className="font-display font-bold text-[#e8ddff]">{bill.user?.name || 'Resident'}</div>
                        <div className="font-mono text-[10px] text-white/50">
                          House {bill.user?.house_no || 'N/A'} · {bill.period}
                        </div>
                        {canManage && !bill.deletedAt && bill.status !== 'paid' && (
                          <button
                            onClick={() => handlePay(bill)}
                            className="mt-1.5 px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-[10px] cursor-pointer"
                          >
                            Pay
                          </button>
                        )}
                        {canManage && bill.deletedAt && (
                          <button
                            onClick={() => handleRestore(bill.id)}
                            className="mt-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold text-[10px] cursor-pointer"
                          >
                            Restore
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#e8ddff]">
                        ₹{Number(bill.amount).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full font-mono text-[9px] font-bold uppercase ${
                            bill.deletedAt
                              ? 'bg-purple-500/20 text-purple-300'
                              : bill.status === 'paid'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {bill.deletedAt ? 'TRASHED' : bill.status.toUpperCase()}
                        </span>
                        {bill.receipt_no && (
                          <div className="text-[9px] font-mono text-emerald-300/80 mt-0.5">{bill.receipt_no}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
