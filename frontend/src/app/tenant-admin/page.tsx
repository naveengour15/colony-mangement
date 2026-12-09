'use client';

import React, { useEffect, useState } from 'react';
import { SuperAdminShell } from '@/components/SuperAdminShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function TenantAdminDashboardPage() {
  const { actorType } = useAuth();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (actorType === 'tenant_admin') {
      apiRequest('/tenant-admin/dashboard').then(setData);
    }
  }, [actorType]);

  return (
    <SuperAdminShell mode="tenantadmin">
      <div className="space-y-5">
        <div>
          <p className="text-xs text-[#9ca3af] uppercase">COLONY ADMIN WORKSPACE</p>
          <h1 className="text-2xl font-bold text-white">{data?.tenant?.name || 'Colony Dashboard'}</h1>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {(data?.modules || []).filter((m: any) => m.collection).map((m: any) => (
            <div key={m.key} className="bg-[#151c2e] border border-[#293247] rounded-xl p-4 flex justify-between items-center">
              <span className="font-bold text-white text-sm">{m.label}</span>
              <span className="font-mono text-[#f4bf32] font-extrabold">{data?.counts?.[m.key] ?? 0}</span>
            </div>
          ))}
        </div>
      </div>
    </SuperAdminShell>
  );
}
