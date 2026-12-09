'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { SuperAdminShell } from '@/components/SuperAdminShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function SuperAdminSettingsPage() {
  const { actorType, showToast } = useAuth();
  const [data, setData] = useState<any>(null);
  const [form, setForm] = useState({ tenant_id: '', name: '', contact: '', address: '', registration_no: '' });

  const load = useCallback(async () => {
    const res = await apiRequest('/super-admin/settings');
    setData(res);
    if (res.tenant) {
      setForm({
        tenant_id: res.tenant.id,
        name: res.tenant.name || '',
        contact: res.tenant.contact || '',
        address: res.tenant.address || '',
        registration_no: res.tenant.registration_no || '',
      });
    }
  }, []);

  useEffect(() => {
    if (actorType === 'super_admin') load();
  }, [actorType, load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const r = await apiRequest('/super-admin/settings/tenant', { method: 'PUT', body: JSON.stringify(form) });
    showToast(r.message, 'success');
    load();
  }

  return (
    <SuperAdminShell mode="superadmin">
      <div className="space-y-5">
        <h1 className="text-2xl font-bold text-white">Colony Settings</h1>
        <form onSubmit={save} className="bg-[#151c2e] border border-[#293247] rounded-xl p-5 space-y-3">
          <input required placeholder="Colony Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white" />
          <input placeholder="Contact" value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white" />
          <input placeholder="Registration No" value={form.registration_no} onChange={(e) => setForm({ ...form, registration_no: e.target.value })} className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white" />
          <textarea rows={2} placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white" />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#f4bf32] text-[#111827] font-bold text-sm cursor-pointer">Save Settings</button>
        </form>
      </div>
    </SuperAdminShell>
  );
}
