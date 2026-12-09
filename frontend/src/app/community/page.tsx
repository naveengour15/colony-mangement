'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest, getUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function CommunityPage() {
  const { user, canPermission, showToast } = useAuth();
  const [res, setRes] = useState<any>(null);
  const [q, setQ] = useState('');
  const [poll, setPoll] = useState('');
  const [content, setContent] = useState('');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState('');
  const [commentText, setCommentText] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (poll) params.set('poll', poll);
    setRes(await apiRequest(`/community?${params.toString()}`));
  }, [q, poll]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function createPost(e: React.FormEvent) {
    e.preventDefault();
    const r = await apiRequest('/community', {
      method: 'POST',
      body: JSON.stringify({
        content,
        poll_question: pollQuestion || undefined,
        poll_options: pollOptions || undefined,
      }),
    });
    showToast(r.message, 'success');
    setContent('');
    setPollQuestion('');
    setPollOptions('');
    load();
  }

  async function like(id: string) {
    await apiRequest(`/community/${id}/like`, { method: 'POST' });
    load();
  }

  async function vote(id: string, option_index: number) {
    await apiRequest(`/community/${id}/vote`, { method: 'POST', body: JSON.stringify({ option_index }) });
    load();
  }

  async function addComment(id: string) {
    const body = (commentText[id] || '').trim();
    if (!body) return;
    await apiRequest(`/community/${id}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
    setCommentText({ ...commentText, [id]: '' });
    load();
  }

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader title="Announcements & Polls" subtitle="COLONY COMMUNITY FEED" />

        {canPermission('Post notices') && (
          <form onSubmit={createPost} className="glass-card rounded-2xl p-4 border border-white/15 space-y-2.5">
            <textarea required rows={2} placeholder="Share announcement..." value={content} onChange={(e) => setContent(e.target.value)} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
            <input placeholder="Optional poll question..." value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
            {pollQuestion && (
              <textarea rows={2} placeholder="Poll options (one per line)..." value={pollOptions} onChange={(e) => setPollOptions(e.target.value)} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
            )}
            <button type="submit" className="w-full py-2 rounded-xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-xs cursor-pointer">
              Publish Announcement
            </button>
          </form>
        )}

        <div className="glass-card rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search announcements or polls..." className="bg-white/[0.04] border border-white/15 rounded-xl px-3 py-2 text-xs" />
          <select value={poll} onChange={(e) => setPoll(e.target.value)} className="bg-[#1e1638] border border-white/15 rounded-xl px-3 py-2 text-xs">
            <option value="">All announcements</option>
            <option value="yes">With polls</option>
            <option value="no">Without polls</option>
          </select>
        </div>

        <div className="space-y-4">
          {(res?.data || []).map((p: any) => (
            <div key={p.id} className="glass-card rounded-2xl p-4 border border-white/10 space-y-3">
              <div className="font-display font-bold text-xs text-[#ffd76a]">{p.user?.name || 'Super Admin'}</div>
              <p className="text-xs text-white/80 whitespace-pre-line">{p.content}</p>
              {p.image_path && <img src={getUploadUrl(p.image_path)} alt="Post" className="w-full max-h-60 object-cover rounded-xl" />}
              {p.poll_question && p.poll_options && (
                <div className="space-y-1.5 bg-white/[0.03] p-3 rounded-xl border border-white/10">
                  <div className="text-xs font-bold text-[#ffd76a]">{p.poll_question}</div>
                  {p.poll_options.map((opt: string, idx: number) => {
                    const count = (p.poll_votes || []).filter((v: any) => v.option_index === idx).length;
                    return (
                      <button
                        key={idx}
                        onClick={() => vote(p.id, idx)}
                        className={`w-full text-left px-3 py-1.5 rounded-lg text-xs border flex justify-between cursor-pointer ${
                          p.user_vote === idx ? 'bg-primary/20 border-primary text-white' : 'border-white/10 text-white/70'
                        }`}
                      >
                        <span>{opt}</span>
                        <span className="font-mono">{count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="flex items-center gap-4 text-xs text-white/60 pt-1 border-t border-white/5">
                <button onClick={() => like(p.id)} className="flex items-center gap-1 hover:text-[#ffd76a] cursor-pointer">
                  <span className="material-symbols-outlined text-sm">thumb_up</span> {p.likes_count}
                </button>
                <span>{p.comments_count} comments</span>
              </div>
              <div className="space-y-1">
                {(p.comments || []).map((c: any) => (
                  <div key={c.id} className="text-[11px] bg-white/[0.02] px-2.5 py-1 rounded">
                    <strong className="text-primary">{c.author_name}:</strong> {c.body}
                  </div>
                ))}
                <div className="flex gap-1.5">
                  <input value={commentText[p.id] || ''} onChange={(e) => setCommentText({ ...commentText, [p.id]: e.target.value })} placeholder="Comment..." className="flex-1 bg-white/[0.04] border border-white/15 rounded-lg px-2.5 py-1 text-xs" />
                  <button onClick={() => addComment(p.id)} className="px-3 py-1 rounded-lg bg-primary/20 text-primary text-xs font-bold cursor-pointer">Post</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
