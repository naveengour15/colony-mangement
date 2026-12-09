'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect } from 'react';
import { getUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export function PageHeader({
  title,
  subtitle,
  badge,
  actionHref,
  actionLabel,
  actionIcon = 'add',
  showAction = false,
}: {
  title: string;
  subtitle: string;
  badge?: string;
  actionHref?: string;
  actionLabel?: string;
  actionIcon?: string;
  showAction?: boolean;
}) {
  return (
    <div className="glass-card rounded-2xl p-4 border border-white/10 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display font-extrabold text-lg text-[#e8ddff] tracking-tight truncate">{title}</h2>
        <p className="font-mono text-[10px] text-[#ffd76a]/80 uppercase tracking-widest truncate mt-0.5">{subtitle}</p>
      </div>
      {showAction && actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-display font-extrabold text-xs flex items-center gap-1 shadow-md active:scale-95 transition shrink-0"
        >
          <span className="material-symbols-outlined text-base font-bold">{actionIcon}</span>
          <span>{actionLabel}</span>
        </Link>
      ) : badge ? (
        <span className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/15 font-mono text-[10px] font-bold text-[#ffd76a] shrink-0">
          {badge}
        </span>
      ) : null}
    </div>
  );
}

export function AppShell({
  children,
  backHref,
}: {
  children: React.ReactNode;
  backHref?: string;
}) {
  const { loading, actorType, user, isModuleEnabled } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!loading && actorType !== 'user') {
      router.replace('/login');
    }
  }, [loading, actorType, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#160d2f] text-[#e8ddff]">
        <div className="w-10 h-10 border-4 border-primary/30 border-t-[#ffd76a] rounded-full animate-spin" />
      </div>
    );
  }

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const bottomNav = [
    { href: '/dashboard', label: 'Home', icon: 'dashboard', moduleKey: null },
    { href: '/maintenance', label: 'Bills', icon: 'receipt_long', moduleKey: 'maintenance-bills' },
    { href: '/expenses', label: 'Expenses', icon: 'payments', moduleKey: 'expenses' },
    { href: '/complaints', label: 'Issues', icon: 'report_problem', moduleKey: 'complaints' },
    { href: '/notices', label: 'Notices', icon: 'campaign', moduleKey: 'notices' },
    { href: '/profile', label: 'Profile', icon: 'person', moduleKey: null },
  ].filter((item) => !item.moduleKey || isModuleEnabled(item.moduleKey));

  return (
    <div className="min-h-screen bg-[#160d2f] text-[#e8ddff] relative pb-24">
      <div className="glow-orb-bg bg-[#7c3aed]/20 -top-24 -left-24" />
      <div className="glow-orb-bg bg-[#d946ef]/15 bottom-0 -right-24" />

      {/* Top Header */}
      <header className="fixed top-0 w-full z-40 h-16 max-w-md mx-auto left-1/2 -translate-x-1/2 bg-[#160d2f]/80 backdrop-blur-xl border-b border-white/10">
        <div className="flex justify-between items-center px-4 h-full w-full">
          <div className="flex items-center gap-2.5 min-w-0">
            {backHref ? (
              <Link
                href={backHref}
                className="w-9 h-9 rounded-xl bg-white/5 border border-white/15 flex items-center justify-center text-white/80 hover:text-white active:scale-95 transition-all shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]">arrow_back</span>
              </Link>
            ) : (
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#ffd76a] via-[#f4bf32] to-[#7c3aed] flex items-center justify-center font-display font-extrabold text-[#1a0b3d] text-xs shadow-[0_0_12px_rgba(244,191,50,0.35)] shrink-0">
                SRK
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <h1 className="font-display font-bold text-sm text-[#e8ddff] leading-tight truncate">
                {user.tenant?.name || 'Shingapore Radhakunj'}
              </h1>
              <span className="text-[10px] font-mono text-[#ffd76a]/80 tracking-wider uppercase truncate">
                Powered by NDM
              </span>
            </div>
          </div>

          <Link
            href="/profile"
            className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#7c3aed] to-[#d946ef] p-0.5 flex items-center justify-center overflow-hidden border border-white/20 shadow-md hover:scale-105 active:scale-95 transition-transform shrink-0"
            title="My Profile"
          >
            {user.photo_path ? (
              <img src={getUploadUrl(user.photo_path)} alt={user.name} className="w-full h-full object-cover rounded-full" />
            ) : (
              <span className="font-display font-bold text-xs text-white">{initials || 'U'}</span>
            )}
          </Link>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-md mx-auto pt-20 px-4 relative z-10">{children}</main>

      {/* Bottom Menu */}
      <nav className="fixed bottom-0 w-full z-40 bg-[#160d2f]/85 backdrop-blur-xl border-t border-white/10 px-2 pb-5 pt-2 max-w-md mx-auto left-1/2 -translate-x-1/2">
        <div className="flex justify-around items-center w-full">
          {bottomNav.map((item) => {
            const active = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 transition-all duration-200 py-1 px-2.5 rounded-xl ${
                  active ? 'text-[#ffd76a] scale-105 font-bold' : 'text-white/60 hover:text-white opacity-80'
                }`}
              >
                <span className="material-symbols-outlined text-2xl">{item.icon}</span>
                <span className="text-[10px] uppercase tracking-wider">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
