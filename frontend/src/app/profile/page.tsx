'use client';

import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest, getUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function ProfilePage() {
  const { user, refreshMe, logout, showToast } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    email: '',
    alt_phone: '',
    dob: '',
    members_count: '1',
    address: '',
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [pwd, setPwd] = useState({ current_password: '', password: '', password_confirmation: '' });
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showPwd, setShowPwd] = useState({ cur: false, next: false, conf: false });

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        email: user.email || '',
        alt_phone: user.alt_phone || '',
        dob: user.dob || '',
        members_count: String(user.members_count ?? 1),
        address: user.address || '',
      });
    }
  }, [user]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (photoFile) fd.append('photo', photoFile);
      const res = await apiRequest('/profile', { method: 'PUT', body: fd, isFormData: true });
      await refreshMe();
      showToast(res.message || 'Profile updated', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update profile', 'error');
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest('/profile/password', {
        method: 'PUT',
        body: JSON.stringify(pwd),
      });
      setPwd({ current_password: '', password: '', password_confirmation: '' });
      showToast(res.message || 'Password updated', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update password', 'error');
    }
  }

  return (
    <AppShell backHref="/dashboard">
      <div className="space-y-5">
        <PageHeader title="My Profile" subtitle="RESIDENT ACCOUNT & DETAILS" badge={user?.role.toUpperCase()} />

        <div className="glass-card rounded-3xl p-6 border border-white/15 text-center space-y-2">
          <div className="relative inline-block">
            <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-[#ffd76a] via-[#f4bf32] to-[#7c3aed] mx-auto overflow-hidden">
              {photoPreview || user?.photo_path ? (
                <img
                  src={photoPreview || getUploadUrl(user?.photo_path)}
                  alt={user?.name}
                  className="w-full h-full object-cover rounded-full"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-[#160d2f] flex items-center justify-center font-display font-black text-2xl">
                  {user?.name?.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
          </div>
          <h3 className="font-display text-xl font-extrabold text-[#e8ddff]">{user?.name}</h3>
          <div className="text-xs font-mono text-white/50">
            House {user?.house_no || '—'} {user?.block ? `(Block ${user.block})` : ''}
          </div>
          <div className="flex justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowEditProfile((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl bg-primary/20 border border-primary/40 text-primary font-bold text-xs flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">edit</span> Edit Profile
            </button>
            <button
              type="button"
              onClick={() => setShowEditPassword((prev) => !prev)}
              className="px-3.5 py-2 rounded-xl bg-[#ffd76a]/15 border border-[#ffd76a]/35 text-[#ffd76a] font-bold text-xs flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-sm">lock_reset</span> Edit Password
            </button>
          </div>
        </div>

        {showEditProfile && (
          <form id="edit-profile" onSubmit={saveProfile} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3.5">
          <h3 className="font-display text-sm font-bold text-[#e8ddff] uppercase border-b border-white/10 pb-2">
            Account Details
          </h3>

          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Profile Photo</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                setPhotoFile(file);
                if (file) setPhotoPreview(URL.createObjectURL(file));
              }}
              className="w-full text-xs text-white/70 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-primary/20 file:text-primary file:font-bold"
            />
          </div>

          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Full Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff]"
            />
          </div>

          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-mono text-[10px] font-bold text-white/40 uppercase block mb-1">Phone (Locked)</label>
              <input
                disabled
                value={user?.mobile || ''}
                className="w-full bg-white/[0.02] border border-white/5 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white/40"
              />
            </div>
            <div>
              <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Alt Contact</label>
              <input
                value={form.alt_phone}
                onChange={(e) => setForm({ ...form, alt_phone: e.target.value })}
                className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono text-[#e8ddff]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Date of Birth</label>
              <input
                type="date"
                value={form.dob}
                onChange={(e) => setForm({ ...form, dob: e.target.value })}
                className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff]"
              />
            </div>
            <div>
              <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Members</label>
              <input
                type="number"
                min={1}
                value={form.members_count}
                onChange={(e) => setForm({ ...form, members_count: e.target.value })}
                className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-[#e8ddff]"
              />
            </div>
          </div>

          <div>
            <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">Address</label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2 text-sm text-[#e8ddff]"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ffd76a] via-[#f4bf32] to-[#d946ef] text-[#1a0b3d] font-display font-extrabold text-sm cursor-pointer"
          >
            Save Profile Changes
          </button>
        </form>
        )}

        {showEditPassword && (
          <form id="edit-password" onSubmit={savePassword} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3.5">
          <h3 className="font-display text-sm font-bold text-[#e8ddff] uppercase border-b border-white/10 pb-2">
            Edit Password
          </h3>

          {[
            { key: 'current_password', label: 'Current Password', flag: 'cur' as const },
            { key: 'password', label: 'New Password (min 8)', flag: 'next' as const },
            { key: 'password_confirmation', label: 'Confirm New Password', flag: 'conf' as const },
          ].map((f) => (
            <div key={f.key}>
              <label className="font-mono text-[10px] font-bold text-[#ffd76a] uppercase block mb-1">{f.label}</label>
              <div className="relative">
                <input
                  required
                  type={showPwd[f.flag] ? 'text' : 'password'}
                  value={(pwd as any)[f.key]}
                  onChange={(e) => setPwd({ ...pwd, [f.key]: e.target.value })}
                  className="w-full bg-white/[0.04] border border-white/15 rounded-xl pl-3.5 pr-10 py-2.5 text-sm text-[#e8ddff]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd({ ...showPwd, [f.flag]: !showPwd[f.flag] })}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/50 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-lg">
                    {showPwd[f.flag] ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>
          ))}

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-white/[0.08] border border-white/20 text-[#ffd76a] font-display font-extrabold text-sm cursor-pointer"
          >
            Update Password
          </button>
        </form>
        )}

        <button
          onClick={() => {
            logout();
            router.push('/login');
          }}
          className="w-full py-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 font-display font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-base">logout</span>
          <span>Log Out</span>
        </button>
      </div>
    </AppShell>
  );
}
