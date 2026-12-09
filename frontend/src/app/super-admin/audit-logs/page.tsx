'use client';

import React, { useEffect, useState } from 'react';
import { SuperAdminShell } from '@/components/SuperAdminShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function SuperAdminAuditLogsPage() {
  const { actorType } = useAuth();
  const [res, setRes] = useState<any>(null);

  useEffect(() => {
    if (actorType === 'super_admin') {
      apiRequest('/super-admin/audit-logs').then(setRes);
    }
  }, [actorType]);

  return (
    <SuperAdminShell mode="superadmin">
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-white">System Audit Logs</h1>
        <div className="bg-[#151c2e] border border-[#293247] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#293247] text-[#f4bf32] uppercase">
                <th className="p-3">Time</th>
                <th className="p-3">Actor</th>
                <th className="p-3">Action</th>
                <th className="p-3">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#293247]">
              {(res?.data || []).map((log: any) => (
                <tr key={log.id}>
                  <td className="p-3 font-mono text-[#9ca3af]">{log.createdAt}</td>
                  <td className="p-3 text-white">{log.actor_name} ({log.actor_type})</td>
                  <td className="p-3 text-[#f4bf32] font-bold">{log.action}</td>
                  <td className="p-3 text-[#9ca3af]">{log.entity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </SuperAdminShell>
  );
}
