'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';

export function SuperAdminShell({
  children,
  mode = 'superadmin',
}: {
  children: React.ReactNode;
  mode?: 'superadmin' | 'tenantadmin';
}) {
  const { loading, actorType, superAdmin, tenantAdmin, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const expectedActor = mode === 'superadmin' ? 'super_admin' : 'tenant_admin';
  const loginRoute = mode === 'superadmin' ? '/super-admin/login' : '/tenant-admin/login';

  useEffect(() => {
    if (!loading && actorType !== expectedActor) {
      router.replace(loginRoute);
    }
  }, [loading, actorType, expectedActor, loginRoute, router]);

  if (loading || actorType !== expectedActor) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0b1020] text-[#e5e7eb]">
        <div className="w-10 h-10 border-4 border-amber-400/30 border-t-[#f4bf32] rounded-full animate-spin" />
      </div>
    );
  }

  const navItems =
    mode === 'superadmin'
      ? [
          { href: '/super-admin', label: 'Dashboard', icon: 'dashboard' },
          { href: '/super-admin/modules', label: 'Modules', icon: 'extension' },
          { href: '/super-admin/roles', label: 'Roles', icon: 'admin_panel_settings' },
          { href: '/super-admin/settings', label: 'Settings', icon: 'settings' },
          { href: '/super-admin/audit-logs', label: 'Audit Logs', icon: 'history' },
        ]
      : [
          { href: '/tenant-admin', label: 'Dashboard', icon: 'dashboard' },
        ];

  return (
    <div className="min-h-screen bg-[#0b1020] text-[#e5e7eb] flex flex-col md:flex-row">
      <aside className="w-full md:w-64 bg-[#111827] border-b md:border-b-0 md:border-r border-[#293247] p-4 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center gap-2.5 px-2 pb-4 border-b border-[#293247]">
            <div className="w-9 h-9 rounded-xl bg-[#f4bf32] text-[#111827] font-extrabold flex items-center justify-center text-sm">
              SC
            </div>
            <div>
              <div className="font-bold text-sm text-white">
                {mode === 'superadmin' ? 'SmartColony SuperAdmin' : tenantAdmin?.name || 'Colony Admin'}
              </div>
              <div className="text-[11px] text-[#9ca3af]">
                {mode === 'superadmin' ? superAdmin?.email : tenantAdmin?.email}
              </div>
            </div>
          </div>

          <nav className="mt-4 space-y-1">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-semibold transition ${
                    active ? 'bg-[#f4bf32]/15 text-[#f4bf32]' : 'text-[#aeb8cb] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="material-symbols-outlined text-lg">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <button
          onClick={() => {
            logout();
            router.push(loginRoute);
          }}
          className="mt-6 w-full py-2.5 px-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-rose-500/25 cursor-pointer"
        >
          <span className="material-symbols-outlined text-base">logout</span>
          <span>Sign Out</span>
        </button>
      </aside>

      <main className="flex-1 p-5 md:p-8 max-w-6xl">{children}</main>
    </div>
  );
}
