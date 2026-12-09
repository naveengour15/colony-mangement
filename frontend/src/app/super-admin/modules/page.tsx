'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { SuperAdminShell } from '@/components/SuperAdminShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function SuperAdminModulesPage() {
  return (
    <Suspense fallback={null}>
      <SuperAdminModulesContent />
    </Suspense>
  );
}

function SuperAdminModulesContent() {
  const searchParams = useSearchParams();
  const initialTenantId = searchParams.get('tenant_id') || '';
  const { actorType, showToast } = useAuth();
  const [tenantId, setTenantId] = useState(initialTenantId);
  const [data, setData] = useState<any>(null);
  const [addForm, setAddForm] = useState({ name: '', status: 'active' });

  const load = useCallback(async (tid?: string) => {
    const id = tid ?? tenantId;
    const res = await apiRequest(`/super-admin/modules${id ? `?tenant_id=${id}` : ''}`);
    setData(res);
    if (!id && res.tenants?.[0]?.id) {
      setTenantId(res.tenants[0].id);
    }
  }, [tenantId]);

  useEffect(() => {
    if (actorType === 'super_admin') load();
  }, [actorType, load]);

  async function updateStatus(entryId: string, status: 'active' | 'inactive') {
    const r = await apiRequest(`/super-admin/modules/${entryId}`, {
      method: 'PUT',
      body: JSON.stringify({ tenant_id: tenantId, status }),
    });
    showToast(r.message, 'success');
    load(tenantId);
  }

  async function addModule(e: React.FormEvent) {
    e.preventDefault();
    const r = await apiRequest('/super-admin/modules', {
      method: 'POST',
      body: JSON.stringify({ tenant_id: tenantId, ...addForm }),
    });
    showToast(r.message, 'success');
    setAddForm({ name: '', status: 'active' });
    load(tenantId);
  }

  const labelMap = new Map((data?.modules || []).map((m: any) => [m.key, m.label]));

  return (
    <SuperAdminShell mode="superadmin">
      <div className="space-y-5">
        <div>
          <p className="text-xs text-[#9ca3af] uppercase">COLONY CONFIGURATION</p>
          <h1 className="text-2xl font-bold text-white">Module Management</h1>
        </div>

        <div className="bg-[#151c2e] border border-[#293247] rounded-xl p-4 flex gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs text-[#9ca3af] block mb-1">Select Colony</label>
            <select
              value={tenantId}
              onChange={(e) => {
                setTenantId(e.target.value);
                load(e.target.value);
              }}
              className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white"
            >
              {(data?.tenants || []).map((t: any) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>
        </div>

        {data?.availableModules?.length > 0 && (
          <form onSubmit={addModule} className="bg-[#151c2e] border border-[#293247] rounded-xl p-4 flex flex-wrap gap-3 items-end">
            <select required value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} className="flex-1 bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white">
              <option value="">Select module to add</option>
              {data.availableModules.map((m: any) => (
                <option key={m.key} value={m.key}>{m.label}</option>
              ))}
            </select>
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#f4bf32] text-[#111827] font-bold text-sm cursor-pointer">
              Add Module
            </button>
          </form>
        )}

        <div className="bg-[#151c2e] border border-[#293247] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#293247] text-[#f4bf32] text-xs uppercase">
                <th className="p-3">Module</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#293247]">
              {(data?.entries || []).map((entry: any) => (
                <tr key={entry.id}>
                  <td className="p-3 font-semibold text-white">{String(labelMap.get(entry.name) || entry.name)}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${entry.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                      {entry.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => updateStatus(entry.id, entry.status === 'active' ? 'inactive' : 'active')}
                      className="px-3 py-1 rounded-lg bg-[#f4bf32] text-[#111827] font-bold text-xs cursor-pointer"
                    >
                      Set {entry.status === 'active' ? 'Inactive' : 'Active'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </SuperAdminShell>
  );
}
