'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';

export default function HomePage() {
  const { loading, actorType } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (actorType === 'user') router.replace('/dashboard');
    else if (actorType === 'super_admin') router.replace('/super-admin');
    else if (actorType === 'tenant_admin') router.replace('/tenant-admin');
    else router.replace('/login');
  }, [loading, actorType, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#160d2f]">
      <div className="w-10 h-10 border-4 border-primary/30 border-t-[#ffd76a] rounded-full animate-spin" />
    </div>
  );
}
