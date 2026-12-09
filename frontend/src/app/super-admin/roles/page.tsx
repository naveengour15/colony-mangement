'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { SuperAdminShell } from '@/components/SuperAdminShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function SuperAdminRolesPage() {
  const { actorType, showToast } = useAuth();
  const [data, setData] = useState<any>(null);
  const [assign, setAssign] = useState({ user_id: '', role_id: '' });

  const load = useCallback(() => {
    apiRequest('/super-admin/roles').then(setData);
  }, []);

  useEffect(() => {
    if (actorType === 'super_admin') load();
  }, [actorType, load]);

  async function assignRole(e: React.FormEvent) {
    e.preventDefault();
    const r = await apiRequest('/super-admin/roles/assign', { method: 'POST', body: JSON.stringify(assign) });
    showToast(r.message, 'success');
    load();
  }

  return (
    <SuperAdminShell mode="superadmin">
      <div className="space-y-5">
        <h1 className="text-2xl font-bold text-white">Roles & Permissions</h1>

        <form onSubmit={assignRole} className="bg-[#151c2e] border border-[#293247] rounded-xl p-4 flex flex-wrap gap-3 items-end">
          <select required value={assign.user_id} onChange={(e) => setAssign({ ...assign, user_id: e.target.value })} className="flex-1 bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white">
            <option value="">Select Resident</option>
            {(data?.users || []).map((u: any) => <option key={u.id} value={u.id}>{u.name} ({u.mobile})</option>)}
          </select>
          <select required value={assign.role_id} onChange={(e) => setAssign({ ...assign, role_id: e.target.value })} className="flex-1 bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white">
            <option value="">Select Role</option>
            {(data?.roles || []).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#f4bf32] text-[#111827] font-bold text-sm cursor-pointer">Assign</button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(data?.roles || []).map((r: any) => (
            <div key={r.id} className="bg-[#151c2e] border border-[#293247] rounded-xl p-4 space-y-2">
              <div className="font-bold text-white">{r.name}</div>
              <div className="flex flex-wrap gap-1.5">
                {(r.permissions || []).map((p: string) => (
                  <span key={p} className="px-2 py-0.5 rounded bg-white/10 text-xs text-[#cbd5e1]">{p}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </SuperAdminShell>
  );
}
