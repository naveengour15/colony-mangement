'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { SuperAdminShell } from '@/components/SuperAdminShell';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function SuperAdminColonyOperationsPage() {
  const params = useParams();
  const tenantId = String(params?.tenantId || '');
  const { actorType, showToast } = useAuth();
  const [data, setData] = useState<any>(null);
  const [tab, setTab] = useState<'maintenance' | 'notices' | 'announcements' | 'issues'>('maintenance');

  const [maintForm, setMaintForm] = useState({ user_id: '', title: '', amount: '', due_date: '' });
  const [noticeForm, setNoticeForm] = useState({ title: '', body: '', category: 'general' });
  const [annForm, setAnnForm] = useState({ title: '', content: '', is_pinned: false });
  const [msgText, setMsgText] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!tenantId) return;
    const res = await apiRequest(`/super-admin/colonies/${tenantId}/operations`);
    setData(res);
  }, [tenantId]);

  useEffect(() => {
    if (actorType === 'super_admin' && tenantId) load();
  }, [actorType, tenantId, load]);

  async function submitMaintenance(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest(`/super-admin/colonies/${tenantId}/maintenance`, {
      method: 'POST',
      body: JSON.stringify({ ...maintForm, amount: Number(maintForm.amount) }),
    });
    showToast('Maintenance bill created', 'success');
    setMaintForm({ user_id: '', title: '', amount: '', due_date: '' });
    load();
  }

  async function submitNotice(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest(`/super-admin/colonies/${tenantId}/notices`, {
      method: 'POST',
      body: JSON.stringify(noticeForm),
    });
    showToast('Notice posted', 'success');
    setNoticeForm({ title: '', body: '', category: 'general' });
    load();
  }

  async function submitAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest(`/super-admin/colonies/${tenantId}/announcements`, {
      method: 'POST',
      body: JSON.stringify(annForm),
    });
    showToast('Announcement posted', 'success');
    setAnnForm({ title: '', content: '', is_pinned: false });
    load();
  }

  async function updateIssueStatus(complaintId: string, status: string) {
    await apiRequest(`/super-admin/colonies/${tenantId}/issues/${complaintId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    showToast('Issue status updated', 'success');
    load();
  }

  async function sendIssueMessage(complaintId: string) {
    const message = (msgText[complaintId] || '').trim();
    if (!message) return;
    await apiRequest(`/super-admin/colonies/${tenantId}/issues/${complaintId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
    showToast('Reply sent', 'success');
    setMsgText((prev) => ({ ...prev, [complaintId]: '' }));
    load();
  }

  return (
    <SuperAdminShell>
      <div className="space-y-6">
        <h1 className="text-xl font-bold text-white">{data?.tenant?.name ? `${data.tenant.name} — Operations` : 'Colony Operations'}</h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(['maintenance', 'notices', 'announcements', 'issues'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase cursor-pointer ${
                  tab === t ? 'bg-[#f4bf32] text-[#111827]' : 'bg-[#151c2e] border border-[#293247] text-[#9ca3af]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <Link href="/super-admin" className="text-xs text-[#9ca3af] hover:text-white">
            ← Back to Dashboard
          </Link>
        </div>

        {tab === 'maintenance' && (
          <div className="space-y-4">
            <form onSubmit={submitMaintenance} className="bg-[#151c2e] border border-[#293247] rounded-xl p-5 space-y-3">
              <h2 className="font-bold text-base text-white">Create Maintenance Bill</h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <select
                  required
                  value={maintForm.user_id}
                  onChange={(e) => setMaintForm({ ...maintForm, user_id: e.target.value })}
                  className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white"
                >
                  <option value="">Select Resident</option>
                  {(data?.residents || []).map((r: any) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.house_no})
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="Bill Title"
                  value={maintForm.title}
                  onChange={(e) => setMaintForm({ ...maintForm, title: e.target.value })}
                  className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white"
                />
                <input
                  required
                  type="number"
                  placeholder="Amount"
                  value={maintForm.amount}
                  onChange={(e) => setMaintForm({ ...maintForm, amount: e.target.value })}
                  className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white"
                />
                <input
                  required
                  type="date"
                  value={maintForm.due_date}
                  onChange={(e) => setMaintForm({ ...maintForm, due_date: e.target.value })}
                  className="bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#f4bf32] text-[#111827] font-bold text-xs cursor-pointer">
                Create Bill
              </button>
            </form>

            <div className="bg-[#151c2e] border border-[#293247] rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[#0f1728] text-[#9ca3af] text-xs uppercase">
                  <tr>
                    <th className="p-3 text-left">Title</th>
                    <th className="p-3 text-left">Amount</th>
                    <th className="p-3 text-left">Due Date</th>
                    <th className="p-3 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.maintenanceBills || []).map((b: any) => (
                    <tr key={b.id} className="border-t border-[#293247]">
                      <td className="p-3 text-white font-semibold">{b.title}</td>
                      <td className="p-3 text-[#f4bf32]">₹{b.amount}</td>
                      <td className="p-3 text-[#9ca3af]">{b.due_date}</td>
                      <td className="p-3 text-xs uppercase">{b.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'notices' && (
          <div className="space-y-4">
            <form onSubmit={submitNotice} className="bg-[#151c2e] border border-[#293247] rounded-xl p-5 space-y-3">
              <h2 className="font-bold text-base text-white">Post Notice</h2>
              <input
                required
                placeholder="Notice Title"
                value={noticeForm.title}
                onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white"
              />
              <textarea
                required
                placeholder="Notice Body"
                value={noticeForm.body}
                onChange={(e) => setNoticeForm({ ...noticeForm, body: e.target.value })}
                className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#f4bf32] text-[#111827] font-bold text-xs cursor-pointer">
                Post Notice
              </button>
            </form>
            <div className="space-y-2">
              {(data?.notices || []).map((n: any) => (
                <div key={n.id} className="bg-[#151c2e] border border-[#293247] rounded-xl p-4">
                  <div className="font-bold text-white">{n.title}</div>
                  <div className="text-sm text-[#9ca3af] mt-1">{n.body}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'announcements' && (
          <div className="space-y-4">
            <form onSubmit={submitAnnouncement} className="bg-[#151c2e] border border-[#293247] rounded-xl p-5 space-y-3">
              <h2 className="font-bold text-base text-white">Post Announcement</h2>
              <input
                required
                placeholder="Title"
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white"
              />
              <textarea
                required
                placeholder="Content"
                value={annForm.content}
                onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                className="w-full bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-2 text-sm text-white"
              />
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#f4bf32] text-[#111827] font-bold text-xs cursor-pointer">
                Post Announcement
              </button>
            </form>
            <div className="space-y-2">
              {(data?.announcements || []).map((a: any) => (
                <div key={a.id} className="bg-[#151c2e] border border-[#293247] rounded-xl p-4">
                  <div className="font-bold text-white">{a.title}</div>
                  <div className="text-sm text-[#9ca3af] mt-1">{a.content}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'issues' && (
          <div className="space-y-3">
            {(data?.complaints || []).map((c: any) => (
              <div key={c.id} className="bg-[#151c2e] border border-[#293247] rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">{c.title}</div>
                    <div className="text-xs text-[#9ca3af]">{c.description}</div>
                  </div>
                  <select
                    value={c.status}
                    onChange={(e) => updateIssueStatus(c.id, e.target.value)}
                    className="bg-[#0f1728] border border-[#364158] rounded-lg px-2 py-1 text-xs text-white"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    placeholder="Reply to issue..."
                    value={msgText[c.id] || ''}
                    onChange={(e) => setMsgText((prev) => ({ ...prev, [c.id]: e.target.value }))}
                    className="flex-1 bg-[#0f1728] border border-[#364158] rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    onClick={() => sendIssueMessage(c.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#f4bf32] text-[#111827] font-bold text-xs cursor-pointer"
                  >
                    Send
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </SuperAdminShell>
  );
}
