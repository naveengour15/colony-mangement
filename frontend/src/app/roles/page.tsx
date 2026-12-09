'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function RolesPage() {
  const { user, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [name, setName] = useState('');
  const [color, setColor] = useState('#7c3aed');
  const [perms, setPerms] = useState<string[]>(['View residents']);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    setRes(await apiRequest(`/roles?${params.toString()}`));
  }, [q]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function createRole(e: React.FormEvent) {
    e.preventDefault();
    const r = await apiRequest('/roles', { method: 'POST', body: JSON.stringify({ name, color, permissions: perms }) });
    showToast(r.message, 'success');
    setName('');
    load();
  }

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader title="Roles & Permissions" subtitle="ACCESS CONTROL MATRIX" />

        <form onSubmit={createRole} className="glass-card rounded-2xl p-4 border border-white/15 space-y-3">
          <div className="flex gap-2">
            <input required placeholder="New role name..." value={name} onChange={(e) => setName(e.target.value)} className="flex-1 bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-10 h-9 rounded-lg bg-transparent border border-white/15" />
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {(res?.availablePermissions || []).map((p: string) => (
              <label key={p} className="flex items-center gap-1.5 text-white/80">
                <input
                  type="checkbox"
                  checked={perms.includes(p)}
                  onChange={(e) => setPerms(e.target.checked ? [...perms, p] : perms.filter((x) => x !== p))}
                />
                <span>{p}</span>
              </label>
            ))}
          </div>
          <button type="submit" className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-xs cursor-pointer">
            Create Role
          </button>
        </form>

        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search role name..." className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />

        <div className="space-y-3">
          {(res?.data || []).map((role: any) => (
            <div key={role.id} className="glass-card rounded-2xl p-4 border border-white/15 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full" style={{ background: role.color }} />
                <h4 className="font-display font-bold text-sm text-[#e8ddff]">{role.name}</h4>
              </div>
              <div className="flex flex-wrap gap-1">
                {(role.permissions || []).map((p: string) => (
                  <span key={p} className="px-2 py-0.5 rounded bg-white/5 text-[10px] font-mono text-white/70">{p}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
