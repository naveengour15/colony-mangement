'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { SuperAdminShell } from '@/components/SuperAdminShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function SuperAdminDashboardPage() {
  const { actorType, showToast } = useAuth();
  const [data, setData] = useState<any>(null);
  const [selectedTenant, setSelectedTenant] = useState('');
  const [showAddColony, setShowAddColony] = useState(false);
  const [newColony, setNewColony] = useState({ name: '', slug: '', email: '', password: '', city: '', state: '' });

  const load = useCallback(async () => {
    const qs = selectedTenant ? `?tenant_id=${selectedTenant}` : '';
    setData(await apiRequest(`/super-admin/dashboard${qs}`));
  }, [selectedTenant]);

  useEffect(() => {
    if (actorType === 'super_admin') load();
  }, [actorType, load]);

  async function toggleStatus(id: string) {
    const r = await apiRequest(`/super-admin/tenants/${id}/status`, { method: 'PATCH' });
    showToast(r.message, 'success');
    load();
  }

  async function createColony(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await apiRequest('/super-admin/tenants', { method: 'POST', body: JSON.stringify(newColony) });
      showToast(r.message, 'success');
      setNewColony({ name: '', slug: '', email: '', password: '', city: '', state: '' });
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  return (
    <SuperAdminShell mode="superadmin">
      <div className="space-y-6">
        <div className="flex flex-wrap justify-between items-center gap-3">
          <div>
            <p className="text-xs text-[#9ca3af] uppercase tracking-wider">PLATFORM OVERVIEW</p>
            <h1 className="text-2xl font-bold text-white">SuperAdmin Dashboard</h1>
          </div>
          <select
            value={selectedTenant}
            onChange={(e) => setSelectedTenant(e.target.value)}
            className="bg-[#151c2e] border border-[#293247] rounded-xl px-3 py-2 text-sm text-white"
          >
            <option value="">All Colonies</option>
            {(data?.tenants || []).map((t: any) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Colonies', value: data?.stats?.totalColonies ?? 0 },
            { label: 'Active Colonies', value: data?.stats?.activeColonies ?? 0 },
            { label: 'Approved Residents', value: data?.stats?.approvedResidents ?? 0 },
            { label: 'Collected (₹)', value: `₹${Number(data?.stats?.totalCollected ?? 0).toLocaleString('en-IN')}` },
          ].map((s) => (
            <div key={s.label} className="bg-[#151c2e] border border-[#293247] rounded-xl p-4">
              <div className="text-xs text-[#9ca3af]">{s.label}</div>
              <div className="text-2xl font-extrabold text-[#f4bf32] mt-1">{s.value}</div>
            </div>
          ))}
        </div>

        <div className="bg-[#151c2e] border border-[#293247] rounded-xl overflow-x-auto">
          <div className="p-4 border-b border-[#293247] flex justify-between items-center">
            <h2 className="font-bold text-base text-white">Colonies & Societies</h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowAddColony((prev) => !prev)}
                className="px-3 py-1.5 rounded-lg bg-[#f4bf32] text-[#111827] text-xs font-bold cursor-pointer"
              >
                {showAddColony ? 'Close' : '+ Add a Colony'}
              </button>
              <Link href="/super-admin/modules" className="text-xs text-[#f4bf32] font-bold hover:underline">
                Manage Modules →
              </Link>
            </div>
          </div>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#293247] text-[#f4bf32] text-xs uppercase">
                <th className="p-3">Colony</th>
                <th className="p-3">Slug</th>
                <th className="p-3">Status</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#293247]">
              {(data?.pagedTenants?.data || []).map((t: any) => (
                <tr key={t.id}>
                  <td className="p-3 font-semibold text-white">{t.name}</td>
                  <td className="p-3 text-[#9ca3af]">{t.slug}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${t.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                      {t.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="p-3 flex gap-2">
                    <button onClick={() => toggleStatus(t.id)} className="px-2.5 py-1 rounded-lg bg-white/10 text-xs font-semibold cursor-pointer">
                      Toggle Status
                    </button>
                    <Link href={`/super-admin/modules?tenant_id=${t.id}`} className="px-2.5 py-1 rounded-lg bg-[#f4bf32]/20 text-[#f4bf32] text-xs font-semibold">
                      Modules
                    </Link>
                    <Link href={`/super-admin/colonies/${t.id}/operations`} className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
                      Operations
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {showAddColony && (
          <form onSubmit={createColony} className="bg-[#151c2e] border border-[#293247] rounded-xl p-5 space-y-3">
          <h2 className="font-bold text-base text-white">Add a Colony</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input required placeholder="Colony Name" value={newColony.name} onChange={(e) => setNewColony({ ...newColony, name: e.target.value })} className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm" />
            <input required placeholder="Slug (e.g. green-valley)" value={newColony.slug} onChange={(e) => setNewColony({ ...newColony, slug: e.target.value })} className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm" />
            <input required type="email" placeholder="Colony Admin Email" value={newColony.email} onChange={(e) => setNewColony({ ...newColony, email: e.target.value })} className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm" />
            <input required type="password" minLength={12} placeholder="Admin Password (12+ chars)" value={newColony.password} onChange={(e) => setNewColony({ ...newColony, password: e.target.value })} className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm" />
            <input placeholder="City" value={newColony.city} onChange={(e) => setNewColony({ ...newColony, city: e.target.value })} className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm" />
            <input placeholder="State" value={newColony.state} onChange={(e) => setNewColony({ ...newColony, state: e.target.value })} className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm" />
          </div>
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#f4bf32] text-[#111827] font-bold text-sm cursor-pointer">
              Create Colony
            </button>
          </form>
        )}
      </div>
    </SuperAdminShell>
  );
}
