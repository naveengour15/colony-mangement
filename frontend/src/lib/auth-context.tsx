'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, clearTokens, getAccessToken, setTokens } from './api';

export interface AuthUser {
  id: string;
  tenant_id: string;
  name: string;
  mobile: string;
  email: string | null;
  role: 'admin' | 'president' | 'resident' | 'security';
  house_no: string | null;
  block: string | null;
  photo_path: string | null;
  status: string;
  card_no: string | null;
  member_since: string | null;
  dob: string | null;
  members_count: number | null;
  alt_phone: string | null;
  address: string | null;
  permissions: string[];
  enabledModules: string[];
  tenant?: { id: string; name: string; slug: string; logo?: string | null };
}

interface AuthContextValue {
  loading: boolean;
  actorType: 'user' | 'tenant_admin' | 'super_admin' | null;
  user: AuthUser | null;
  tenantAdmin: any | null;
  superAdmin: any | null;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  refreshMe: () => Promise<void>;
  setSession: (accessToken: string, refreshToken: string) => Promise<void>;
  logout: () => void;
  canPermission: (perm: string) => boolean;
  isModuleEnabled: (moduleKey: string) => boolean;
}

const AuthContext = createContext<AuthContextValue>({
  loading: true,
  actorType: null,
  user: null,
  tenantAdmin: null,
  superAdmin: null,
  toast: null,
  showToast: () => {},
  refreshMe: async () => {},
  setSession: async () => {},
  logout: () => {},
  canPermission: () => false,
  isModuleEnabled: () => true,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [actorType, setActorType] = useState<'user' | 'tenant_admin' | 'super_admin' | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tenantAdmin, setTenantAdmin] = useState<any | null>(null);
  const [superAdmin, setSuperAdmin] = useState<any | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshMe = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setActorType(null);
      setUser(null);
      setTenantAdmin(null);
      setSuperAdmin(null);
      setLoading(false);
      return;
    }

    try {
      const data = await apiRequest('/auth/me');
      setActorType(data.actorType);
      setUser(data.user || null);
      setTenantAdmin(data.tenant || null);
      setSuperAdmin(data.superAdmin || null);
    } catch {
      clearTokens();
      setActorType(null);
      setUser(null);
      setTenantAdmin(null);
      setSuperAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const setSession = useCallback(
    async (accessToken: string, refreshToken: string) => {
      setTokens(accessToken, refreshToken);
      await refreshMe();
    },
    [refreshMe],
  );

  const logout = useCallback(() => {
    clearTokens();
    setActorType(null);
    setUser(null);
    setTenantAdmin(null);
    setSuperAdmin(null);
  }, []);

  const canPermission = useCallback(
    (perm: string) => {
      if (!user) return false;
      if (user.role === 'admin' || user.role === 'president') return true;
      return user.permissions?.includes(perm) ?? false;
    },
    [user],
  );

  const isModuleEnabled = useCallback(
    (moduleKey: string) => {
      if (!user?.enabledModules || user.enabledModules.length === 0) return true;
      return user.enabledModules.includes(moduleKey);
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        loading,
        actorType,
        user,
        tenantAdmin,
        superAdmin,
        toast,
        showToast,
        refreshMe,
        setSession,
        logout,
        canPermission,
        isModuleEnabled,
      }}
    >
      {toast && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-[100] max-w-[90%] px-4 py-3 rounded-2xl border shadow-2xl text-xs font-semibold backdrop-blur-xl flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-[#00E5A0]/20 border-[#00E5A0]/60 text-[#00E5A0]'
              : toast.type === 'error'
                ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
                : 'bg-[#221a3c]/90 border-white/20 text-[#e8ddff]'
          }`}
        >
          <span className="material-symbols-outlined text-base">
            {toast.type === 'success' ? 'check_circle' : toast.type === 'error' ? 'error' : 'info'}
          </span>
          <span>{toast.message}</span>
        </div>
      )}
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
