'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function SmartPage() {
  const { user, showToast } = useAuth();
  const [utilities, setUtilities] = useState<any[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ label: '', status: '', is_active: true });
  const [newNode, setNewNode] = useState({ label: '', status: '', is_active: true });

  const load = useCallback(async () => {
    const res = await apiRequest('/smart');
    setUtilities(res.utilities || []);
    setCanManage(!!res.canManage);
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function toggleNode(id: string) {
    const r = await apiRequest(`/smart/${id}/toggle`, { method: 'POST' });
    showToast(r.message, 'success');
    load();
  }

  async function saveEdit(e: React.FormEvent, id: string) {
    e.preventDefault();
    const r = await apiRequest(`/smart/${id}`, { method: 'PUT', body: JSON.stringify(editForm) });
    showToast(r.message, 'success');
    setEditingId(null);
    load();
  }

  async function deleteNode(id: string) {
    const r = await apiRequest(`/smart/${id}`, { method: 'DELETE' });
    showToast(r.message, 'success');
    load();
  }

  async function addNode(e: React.FormEvent) {
    e.preventDefault();
    const r = await apiRequest('/smart', { method: 'POST', body: JSON.stringify(newNode) });
    showToast(r.message, 'success');
    setNewNode({ label: '', status: '', is_active: true });
    load();
  }

  const activeCount = utilities.filter((u) => u.is_active).length;
  const badge = utilities.length > 0 && activeCount === utilities.length ? 'ALL ONLINE' : `${activeCount} / ${utilities.length} ONLINE`;

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader title="Smart City Grid" subtitle="IOT & INFRASTRUCTURE STATUS" badge={badge} />

        <div className="space-y-3">
          {utilities.map((u) => {
            const isOn = !!u.is_active;
            return (
              <div key={u.id} className={`glass-card rounded-2xl p-4 border border-white/10 space-y-2.5 ${isOn ? '' : 'opacity-75'}`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${isOn ? 'bg-[#00E5A0]/15 text-[#00E5A0]' : 'bg-rose-500/15 text-rose-300'}`}>
                      <span className="material-symbols-outlined text-2xl">precision_manufacturing</span>
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-display font-bold text-sm text-[#e8ddff] truncate">{u.label}</h4>
                      <div className="text-[11px] text-white/45 font-mono">{isOn ? 'Telemetric Node Active' : 'Node Turned Off'}</div>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold whitespace-nowrap shrink-0 ${isOn ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-300' : 'bg-rose-500/15 border border-rose-500/40 text-rose-300'}`}>
                    {isOn ? 'ON' : 'OFF'}
                  </span>
                </div>

                <div className="rounded-xl bg-white/[0.03] border border-white/5 px-3 py-2 flex justify-between items-center gap-2">
                  <span className="font-mono text-[10px] text-white/40 uppercase">STATUS</span>
                  <span className={`text-xs font-semibold text-right ${isOn ? 'text-emerald-300' : 'text-rose-300'}`}>{u.status}</span>
                </div>

                {canManage && (
                  <div className="pt-1 flex justify-between items-center gap-2">
                    <button
                      onClick={() => toggleNode(u.id)}
                      className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold cursor-pointer ${isOn ? 'bg-rose-500/15 text-rose-300 border border-rose-500/40' : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'}`}
                    >
                      {isOn ? 'Turn OFF' : 'Turn ON'}
                    </button>
                    <button
                      onClick={() => {
                        if (editingId === u.id) setEditingId(null);
                        else {
                          setEditingId(u.id);
                          setEditForm({ label: u.label, status: u.status, is_active: isOn });
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/15 text-xs font-bold cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                )}

                {canManage && editingId === u.id && (
                  <form onSubmit={(e) => saveEdit(e, u.id)} className="pt-2 border-t border-white/10 space-y-2">
                    <input required value={editForm.label} onChange={(e) => setEditForm({ ...editForm, label: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
                    <input required value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
                    <div className="flex gap-2">
                      <button type="submit" className="flex-1 py-2 rounded-xl bg-[#ffd76a] text-[#1a0b3d] font-bold text-xs cursor-pointer">Save Update</button>
                      <button type="button" onClick={() => deleteNode(u.id)} className="px-3 py-2 rounded-xl bg-rose-500/15 text-rose-300 font-bold text-xs cursor-pointer">Remove</button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>

        {canManage && (
          <form onSubmit={addNode} className="glass-card rounded-2xl p-4 border border-white/15 space-y-2.5">
            <h3 className="font-display text-xs font-bold uppercase text-[#ffd76a]">Add Smart Utility Node</h3>
            <input required placeholder="Utility Name" value={newNode.label} onChange={(e) => setNewNode({ ...newNode, label: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <input required placeholder="Status Message" value={newNode.status} onChange={(e) => setNewNode({ ...newNode, status: e.target.value })} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-primary/20 text-primary font-bold text-xs cursor-pointer">Add Utility</button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
