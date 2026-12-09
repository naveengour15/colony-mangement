'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function NoticesPage() {
  const { user, canPermission, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (tag) params.set('tag', tag);
      setRes(await apiRequest(`/notices?${params.toString()}`));
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [q, tag, showToast]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function remove(id: string) {
    const r = await apiRequest(`/notices/${id}`, { method: 'DELETE' });
    showToast(r.message, 'success');
    load();
  }

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader
          title="Notices & Circulars"
          subtitle="OFFICIAL SOCIETY ANNOUNCEMENTS"
          actionHref="/notices/create"
          actionLabel="Post Notice"
          showAction={canPermission('Post notices')}
        />

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Headline or notice details..." className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]" />
          <select value={tag} onChange={(e) => setTag(e.target.value)} className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]">
            <option value="">All categories</option>
            {(res?.tags || []).map((t: string) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        <div className="space-y-3">
          {(res?.data || []).map((n: any) => (
            <div key={n.id} className="glass-card rounded-2xl p-4 border border-white/10 space-y-2">
              <div className="flex justify-between items-start gap-2">
                <h4 className="font-display font-bold text-sm text-[#e8ddff]">{n.title}</h4>
                <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary font-mono text-[9px] font-bold uppercase">{n.tag}</span>
              </div>
              <p className="text-xs text-white/75 whitespace-pre-line">{n.body}</p>
              <div className="flex justify-between items-center pt-2 border-t border-white/5 text-[10px] text-white/40 font-mono">
                <span>By {n.poster?.name || 'Admin'}</span>
                {canPermission('Post notices') && (
                  <button onClick={() => remove(n.id)} className="text-rose-300 hover:underline cursor-pointer">Delete</button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
