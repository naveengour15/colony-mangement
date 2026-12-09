'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest, getUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ComplaintsPage() {
  const { user, canPermission, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [msgText, setMsgText] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (status) params.set('status', status);
      if (category) params.set('category', category);
      const data = await apiRequest(`/complaints?${params.toString()}`);
      setRes(data);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [q, status, category, showToast]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function updateStatus(id: string, nextStatus: string) {
    try {
      const r = await apiRequest(`/complaints/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      showToast(r.message, 'success');
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  async function sendMessage(id: string) {
    const body = (msgText[id] || '').trim();
    if (!body) return;
    try {
      await apiRequest(`/complaints/${id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
      setMsgText({ ...msgText, [id]: '' });
      load();
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader
          title="Helpdesk & Issues"
          subtitle="COMPLAINTS & RESOLUTION"
          actionHref="/complaints/create"
          actionLabel="Raise Ticket"
          showAction={true}
        />

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Issue, resident, house..."
            className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]"
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]">
            <option value="">All categories</option>
            <option value="plumbing">Plumbing</option>
            <option value="electrical">Electrical</option>
            <option value="generator">Generator</option>
            <option value="other">Other</option>
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#e8ddff]">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="progress">In Progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        <div className="space-y-3">
          {(res?.data || []).map((c: any) => (
            <div key={c.id} className="glass-card rounded-2xl p-4 border border-white/10 space-y-2.5">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <h4 className="font-display font-bold text-sm text-[#e8ddff]">{c.title}</h4>
                  <div className="font-mono text-[10px] text-white/50">
                    {c.user?.name || 'Resident'} (House {c.user?.house_no || '—'}) · {c.category.toUpperCase()}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-white/10 font-mono text-[9px] font-bold uppercase">
                  {c.status}
                </span>
              </div>

              {c.description && <p className="text-xs text-white/70">{c.description}</p>}
              {c.image_path && (
                <img src={getUploadUrl(c.image_path)} alt={c.title} className="w-full h-40 object-cover rounded-xl border border-white/10" />
              )}

              {canPermission('Manage complaints') && (
                <div className="flex gap-1.5 pt-1">
                  {['pending', 'progress', 'resolved'].map((st) => (
                    <button
                      key={st}
                      onClick={() => updateStatus(c.id, st)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer ${
                        c.status === st ? 'bg-[#ffd76a] text-[#1a0b3d]' : 'bg-white/5 text-white/60'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}

              <div className="pt-2 border-t border-white/5 space-y-1.5">
                {(c.messages || []).map((m: any) => (
                  <div key={m.id} className="text-[11px] bg-white/[0.03] px-2.5 py-1.5 rounded-lg">
                    <strong className="text-[#ffd76a]">{m.author_name}:</strong> {m.body}
                  </div>
                ))}
                <div className="flex gap-1.5">
                  <input
                    value={msgText[c.id] || ''}
                    onChange={(e) => setMsgText({ ...msgText, [c.id]: e.target.value })}
                    placeholder="Add message..."
                    className="flex-1 bg-white/[0.04] border border-white/15 rounded-lg px-2.5 py-1 text-xs"
                  />
                  <button
                    onClick={() => sendMessage(c.id)}
                    className="px-3 py-1 rounded-lg bg-primary/20 text-primary text-xs font-bold cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
