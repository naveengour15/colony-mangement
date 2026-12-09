'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { SuperAdminShell } from '@/components/SuperAdminShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function SuperAdminRecordsPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const moduleName = String(params?.module || 'users');
  const initialTenantId = searchParams.get('tenant_id') || '';

  const { actorType, showToast } = useAuth();
  const [tenantId, setTenantId] = useState(initialTenantId);
  const [records, setRecords] = useState<any[]>([]);
  const [jsonPayload, setJsonPayload] = useState('{\n  \n}');

  const load = useCallback(async () => {
    const qs = tenantId ? `?tenant_id=${tenantId}` : '';
    const res = await apiRequest(`/super-admin/records/${moduleName}${qs}`);
    setRecords(res?.data || res || []);
  }, [moduleName, tenantId]);

  useEffect(() => {
    if (actorType === 'super_admin') load();
  }, [actorType, load]);

  async function createRecord(e: React.FormEvent) {
    e.preventDefault();
    try {
      const parsed = JSON.parse(jsonPayload);
      if (tenantId && !parsed.tenant_id) parsed.tenant_id = tenantId;
      await apiRequest(`/super-admin/records/${moduleName}`, {
        method: 'POST',
        body: JSON.stringify(parsed),
      });
      showToast('Record created', 'success');
      setJsonPayload('{\n  \n}');
      load();
    } catch {
      showToast('Invalid JSON payload', 'error');
    }
  }

  async function deleteRecord(id: string) {
    await apiRequest(`/super-admin/records/${moduleName}/${id}`, { method: 'DELETE' });
    showToast('Record deleted', 'success');
    load();
  }

  return (
    <SuperAdminShell>
      <div className="space-y-6">
        <h1 className="text-xl font-bold text-white">Records — {moduleName}</h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            placeholder="Filter by Tenant ID (optional)"
            value={tenantId}
            onChange={(e) => setTenantId(e.target.value)}
            className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white w-72"
          />
          <Link href="/super-admin" className="text-xs text-[#9ca3af] hover:text-white">
            ← Back to Dashboard
          </Link>
        </div>

        <form onSubmit={createRecord} className="bg-[#151c2e] border border-[#293247] rounded-xl p-5 space-y-3">
          <h2 className="font-bold text-base text-white">Create {moduleName} Record (JSON)</h2>
          <textarea
            rows={4}
            value={jsonPayload}
            onChange={(e) => setJsonPayload(e.target.value)}
            className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-xs font-mono text-white"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#f4bf32] text-[#111827] font-bold text-xs cursor-pointer">
            Create Record
          </button>
        </form>

        <div className="space-y-2">
          {records.map((r: any) => (
            <div key={r.id} className="bg-[#151c2e] border border-[#293247] rounded-xl p-4 flex items-start justify-between gap-4">
              <pre className="text-xs text-[#d1d5db] overflow-x-auto flex-1">{JSON.stringify(r, null, 2)}</pre>
              <button
                onClick={() => deleteRecord(r.id)}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </div>
    </SuperAdminShell>
  );
}
