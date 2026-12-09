'use client';

import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { apiRequest, getUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function DashboardPage() {
  const { user, canPermission, isModuleEnabled, showToast } = useAuth();
  const [data, setData] = useState<any>(null);
  const [qrOpen, setQrOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiRequest('/dashboard');
      setData(res);
    } catch (err: any) {
      showToast(err.message || 'Failed to load dashboard', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    if (user) loadDashboard();
  }, [user, loadDashboard]);

  async function handleResidentAction(id: string, action: 'approve' | 'reject') {
    try {
      const res = await apiRequest(`/residents/${id}/${action}`, { method: 'POST' });
      showToast(res.message, 'success');
      loadDashboard();
    } catch (err: any) {
      showToast(err.message || 'Action failed', 'error');
    }
  }

  const tiles = [
    { href: '/residents', grad: 'from-[#3b82f6] to-[#1d4ed8]', label: 'Residents', icon: 'groups', mod: 'users', perm: 'View residents' },
    { href: '/maintenance', grad: 'from-[#f59e0b] to-[#d97706]', label: 'Maintenance', icon: 'receipt_long', mod: 'maintenance-bills', perm: 'Manage bills' },
    { href: '/expenses', grad: 'from-[#14b8a6] to-[#0f766e]', label: 'Expenses', icon: 'payments', mod: 'expenses', perm: null },
    { href: '/complaints', grad: 'from-[#ef4444] to-[#b91c1c]', label: 'Complaints', icon: 'report_problem', mod: 'complaints', perm: 'Manage complaints' },
    { href: '/visitors', grad: 'from-[#10b981] to-[#047857]', label: 'Visitors', icon: 'badge', mod: 'visitors', perm: null },
    { href: '/notices', grad: 'from-[#8b5cf6] to-[#6d28d9]', label: 'Notices', icon: 'campaign', mod: 'notices', perm: null },
    { href: '/events', grad: 'from-[#ec4899] to-[#be185d]', label: 'Events', icon: 'event', mod: 'events', perm: null },
    { href: '/parking', grad: 'from-[#06b6d4] to-[#0e7490]', label: 'Parking', icon: 'local_parking', mod: 'parking-slots', perm: null },
    { href: '/services', grad: 'from-[#f97316] to-[#c2410c]', label: 'Services', icon: 'handyman', mod: 'service-providers', perm: null },
    { href: '/community', grad: 'from-[#6366f1] to-[#4338ca]', label: 'Announcements', icon: 'campaign', mod: 'community-posts', perm: null },
    { href: '/healthcare', grad: 'from-[#14b8a6] to-[#0f766e]', label: 'Healthcare', icon: 'local_hospital', mod: 'healthcare-contacts', perm: null },
    { href: '/jobs', grad: 'from-[#eab308] to-[#ca8a04]', label: 'Jobs', icon: 'work', mod: 'job-posts', perm: null },
    { href: '/smart', grad: 'from-[#0284c7] to-[#0369a1]', label: 'Smart City', icon: 'precision_manufacturing', mod: 'smart-city', perm: null },
    { href: '/reports', grad: 'from-[#a855f7] to-[#7e22ce]', label: 'Reports', icon: 'analytics', mod: null, perm: 'View reports' },
    { href: '/roles', grad: 'from-[#64748b] to-[#334155]', label: 'Roles', icon: 'admin_panel_settings', mod: 'roles', perm: 'Manage roles' },
  ].filter((t) => (!t.mod || isModuleEnabled(t.mod)) && (!t.perm || canPermission(t.perm)));

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Hero Header & Stats Horizontal Scroller */}
        <div className="glass-card rounded-3xl p-5 relative overflow-hidden border border-white/15 shadow-2xl bg-gradient-to-br from-white/[0.07] via-white/[0.03] to-transparent">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#ffd76a] px-2.5 py-1 rounded-full bg-[#ffd76a]/10 border border-[#ffd76a]/30">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}
            </span>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Society Active
            </span>
          </div>

          <div className="mt-3.5 mb-1">
            <h2 className="font-display text-2xl font-extrabold text-[#e8ddff] tracking-tight">
              Namaste, {user?.name.split(' ')[0]} 👋
            </h2>
            <p className="text-xs text-[#c9b6ff]/70 mt-0.5">
              {data?.householdCount ?? 0} registered households in {user?.tenant?.name || 'Shingapore Radhakunj'}
            </p>
          </div>

          <div className="flex gap-3 overflow-x-auto pt-4 pb-1 -mx-2 px-2">
            <div className="min-w-[135px] flex-shrink-0 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col justify-between">
              <div className="w-8 h-8 rounded-xl bg-[#7c3aed]/20 border border-[#7c3aed]/40 flex items-center justify-center text-primary mb-2">
                <span className="material-symbols-outlined text-lg">groups</span>
              </div>
              <div>
                <div className="font-mono text-xl font-extrabold text-[#e8ddff]">{data?.householdCount ?? 0}</div>
                <div className="text-[11px] text-white/50 font-medium mt-0.5">Households</div>
              </div>
            </div>

            {isModuleEnabled('maintenance-bills') && (
              <div className="min-w-[145px] flex-shrink-0 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col justify-between">
                <div className="w-8 h-8 rounded-xl bg-[#ffd76a]/20 border border-[#ffd76a]/40 flex items-center justify-center text-[#ffd76a] mb-2">
                  <span className="material-symbols-outlined text-lg">payments</span>
                </div>
                <div>
                  <div className="font-mono text-xl font-extrabold text-[#ffd76a]">
                    ₹{Number(data?.collectedThisMonth ?? 0).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-white/50 font-medium mt-0.5">Collected</div>
                </div>
              </div>
            )}

            {isModuleEnabled('complaints') && (
              <div className="min-w-[135px] flex-shrink-0 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-300">
                    <span className="material-symbols-outlined text-lg">report_problem</span>
                  </div>
                  <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold">
                    {data?.openComplaints ?? 0} open
                  </span>
                </div>
                <div>
                  <div className="font-mono text-xl font-extrabold text-[#e8ddff]">{data?.openComplaints ?? 0}</div>
                  <div className="text-[11px] text-white/50 font-medium mt-0.5">Issues</div>
                </div>
              </div>
            )}

            <div className="min-w-[135px] flex-shrink-0 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 flex flex-col justify-between">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-300 mb-2">
                <span className="material-symbols-outlined text-lg">how_to_reg</span>
              </div>
              <div>
                <div className="font-mono text-xl font-extrabold text-[#e8ddff]">{data?.pendingApprovals?.length ?? 0}</div>
                <div className="text-[11px] text-white/50 font-medium mt-0.5">Approvals</div>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Services Horizontal Scroller */}
        <div>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#ffd76a] to-[#7c3aed]" />
              <h3 className="font-display font-bold text-sm text-[#e8ddff] uppercase tracking-wider">Quick Services</h3>
            </div>
            <span className="font-mono text-[10px] text-white/40">{tiles.length} MODULES</span>
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-1 -mx-2 px-2">
            {tiles.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                className="glass-card-interactive min-w-[88px] flex-shrink-0 flex flex-col items-center justify-center p-3 rounded-2xl text-center group"
              >
                <div
                  className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${t.grad} flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform mb-1.5`}
                >
                  <span className="material-symbols-outlined text-2xl">{t.icon}</span>
                </div>
                <span className="text-[11px] font-semibold text-[#e8ddff] leading-tight truncate w-full">{t.label}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* Notices Scroller */}
        {data?.notices?.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#ffd76a] to-[#8b5cf6]" />
                <h3 className="font-display font-bold text-sm text-[#e8ddff] uppercase tracking-wider">Notices</h3>
              </div>
              <Link href="/notices" className="font-mono text-[10px] text-[#ffd76a] hover:underline uppercase">
                View All →
              </Link>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 -mx-2 px-2">
              {data.notices.map((n: any) => (
                <Link
                  key={n.id}
                  href="/notices"
                  className="glass-card-interactive min-w-[235px] max-w-[235px] flex-shrink-0 rounded-2xl p-3.5 border border-white/10 flex flex-col justify-between space-y-2.5"
                >
                  <div className="space-y-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-primary/20 border border-primary/40 text-primary font-mono text-[9px] font-bold uppercase">
                      {n.tag}
                    </span>
                    <h4 className="font-display font-bold text-xs text-[#e8ddff] truncate">{n.title}</h4>
                    <p className="text-[11px] text-white/60 line-clamp-2">{n.body}</p>
                  </div>
                  <div className="pt-2 border-t border-white/5 flex justify-between text-[10px] text-white/40 font-mono">
                    <span>{n.poster_name}</span>
                    <span className="text-[#ffd76a]">Read →</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Announcements Scroller */}
        {data?.announcements?.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#6366f1] to-[#d946ef]" />
                <h3 className="font-display font-bold text-sm text-[#e8ddff] uppercase tracking-wider">Announcements</h3>
              </div>
              <Link href="/community" className="font-mono text-[10px] text-[#ffd76a] hover:underline uppercase">
                View All →
              </Link>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 -mx-2 px-2">
              {data.announcements.map((p: any) => (
                <Link
                  key={p.id}
                  href="/community"
                  className="glass-card-interactive min-w-[235px] max-w-[235px] flex-shrink-0 rounded-2xl p-3.5 border border-white/10 flex flex-col justify-between space-y-2.5"
                >
                  <div className="space-y-1.5">
                    <div className="font-display font-bold text-[11px] text-[#e8ddff] truncate">{p.author_name}</div>
                    <p className="text-[11px] text-white/75 line-clamp-2">{p.content}</p>
                  </div>
                  <div className="pt-2 border-t border-white/5 flex justify-between text-[10px] text-white/40 font-mono">
                    <span>House {p.author_house_no}</span>
                    <span className="text-[#ffd76a]">Open →</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Full-Width Upcoming Events Scroller */}
        {data?.events?.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#ec4899] to-[#f4bf32]" />
                <h3 className="font-display font-bold text-sm text-[#e8ddff] uppercase tracking-wider">Events</h3>
              </div>
              <Link href="/events" className="font-mono text-[10px] text-[#ffd76a] hover:underline uppercase">
                View All →
              </Link>
            </div>
            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1">
              {data.events.map((e: any) => (
                <Link
                  key={e.id}
                  href={`/events/${e.id}`}
                  className="glass-card-interactive w-full min-w-full flex-shrink-0 snap-center rounded-2xl overflow-hidden border border-white/10"
                >
                  {e.banner_path ? (
                    <div className="relative overflow-hidden bg-[#120a24] border-b border-white/10">
                      <img
                        src={getUploadUrl(e.banner_path)}
                        alt={e.title}
                        className="w-full h-auto max-h-48 object-contain mx-auto block"
                      />
                    </div>
                  ) : (
                    <div className="h-24 bg-gradient-to-r from-[#7c3aed] via-[#d946ef] to-[#f4bf32] p-3 flex justify-between items-start">
                      <span className="px-2.5 py-0.5 rounded-full bg-black/45 font-mono text-[10px] font-bold text-[#ffd76a]">
                        {e.event_date}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-black/45 font-mono text-[10px] font-bold text-white">
                        {e.amount_type === 'fixed' ? `₹${e.amount}` : 'Open'}
                      </span>
                    </div>
                  )}
                  <div className="p-3.5 space-y-1">
                    <h4 className="font-display font-bold text-sm text-[#e8ddff] truncate">{e.title}</h4>
                    <div className="text-xs text-white/60 truncate">{e.location || 'Community Hall'}</div>
                    <div className="pt-1.5 border-t border-white/5 flex justify-between text-[11px] font-mono">
                      <span className="text-primary font-bold">{e.rsvps_count} attending</span>
                      <span className="text-[#ffd76a]">Details →</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Digital Member ID Card */}
        <div>
          <div className="flex items-center justify-between mb-3 px-1">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-[#ffd76a] to-[#7c3aed]" />
              <h3 className="font-display font-bold text-sm text-[#e8ddff] uppercase tracking-wider">Digital Member ID</h3>
            </div>
            <span className="font-mono text-[10px] text-emerald-300 font-bold uppercase">VERIFIED</span>
          </div>

          <div className="glass-card rounded-3xl p-5 border border-white/15 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <div className="font-display font-bold text-sm text-white">
                  {user?.tenant?.name || 'Shingapore Radhakunj'}
                </div>
                <div className="font-mono text-[10px] text-[#ffd76a]">
                  {user?.name} · House {user?.house_no || '—'}
                </div>
              </div>
              {data?.qrCode && (
                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  className="p-1.5 bg-white rounded-xl cursor-pointer hover:scale-105 transition"
                  title="Open QR Modal"
                >
                  <img src={data.qrCode} alt="Member QR" className="w-14 h-14 object-contain" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Admin Pending Approvals */}
        {canPermission('Manage residents') && (
          <div className="glass-card rounded-3xl p-5 border border-white/15 space-y-3">
            <div className="flex justify-between items-center pb-2 border-b border-white/10">
              <h3 className="font-display font-bold text-sm text-[#e8ddff]">Pending Resident Approvals</h3>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                {data?.pendingApprovals?.length ?? 0} PENDING
              </span>
            </div>
            {data?.pendingApprovals?.length > 0 ? (
              <div className="space-y-2.5">
                {data.pendingApprovals.map((p: any) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.03] border border-white/10 gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-xs text-[#e8ddff] truncate">{p.name}</div>
                      <div className="font-mono text-[10px] text-white/50">House {p.house_no}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleResidentAction(p.id, 'approve')}
                        className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">check</span>
                      </button>
                      <button
                        onClick={() => handleResidentAction(p.id, 'reject')}
                        className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-500/50 text-rose-300 flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-base">close</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-3 text-xs text-white/40">No pending resident registrations 👍</div>
            )}
          </div>
        )}
      </div>

      {/* QR Modal */}
      {qrOpen && data?.qrCode && (
        <div
          onClick={() => setQrOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-card rounded-3xl p-6 max-w-sm w-full border border-white/20 text-center space-y-4 bg-[#1c1238]"
          >
            <h3 className="font-display font-extrabold text-base text-white">
              {user?.tenant?.name || 'Shingapore Radhakunj'}
            </h3>
            <div className="inline-block p-3 bg-white rounded-2xl">
              <img src={data.qrCode} alt="Member QR" className="w-48 h-48 object-contain" />
            </div>
            <pre className="text-left text-[11px] font-mono bg-white/[0.04] p-3 rounded-xl text-white/80 whitespace-pre-wrap">
              {data.qrPayload}
            </pre>
            <div className="flex gap-2">
              <a
                href={data.qrCode}
                download={`Member-QR-${user?.card_no || user?.id}.png`}
                className="flex-1 py-2 rounded-xl bg-[#ffd76a] text-[#1a0b3d] font-bold text-xs"
              >
                Download QR
              </a>
              <button
                onClick={() => setQrOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
