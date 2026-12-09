'use client';

import React, { useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ReportsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (user) apiRequest('/reports').then(setData);
  }, [user]);

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader title="Society Reports" subtitle="FINANCIAL & OPERATIONAL SUMMARY" />
        <div className="grid grid-cols-2 gap-3">
          <div className="glass-card rounded-2xl p-4 border border-white/10">
            <div className="text-[10px] font-mono text-white/50">COLLECTED</div>
            <div className="font-mono text-xl font-black text-emerald-300 mt-1">₹{Number(data?.totalCollected ?? 0).toLocaleString('en-IN')}</div>
          </div>
          <div className="glass-card rounded-2xl p-4 border border-white/10">
            <div className="text-[10px] font-mono text-white/50">PENDING</div>
            <div className="font-mono text-xl font-black text-amber-300 mt-1">₹{Number(data?.totalPending ?? 0).toLocaleString('en-IN')}</div>
          </div>
          <div className="glass-card rounded-2xl p-4 border border-white/10">
            <div className="text-[10px] font-mono text-white/50">EXPENSES</div>
            <div className="font-mono text-xl font-black text-rose-300 mt-1">₹{Number(data?.totalExpenses ?? 0).toLocaleString('en-IN')}</div>
          </div>
          <div className="glass-card rounded-2xl p-4 border border-white/10">
            <div className="text-[10px] font-mono text-white/50">NET BALANCE</div>
            <div className="font-mono text-xl font-black text-[#ffd76a] mt-1">₹{Number(data?.netBalance ?? 0).toLocaleString('en-IN')}</div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
