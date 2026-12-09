'use client';

import { useParams } from 'next/navigation';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell, PageHeader } from '@/components/AppShell';
import { apiRequest, getUploadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, canPermission, showToast } = useAuth();
  const [event, setEvent] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [proof, setProof] = useState<File | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest(`/events/${id}`);
      setEvent(data);
      if (data.amount_type === 'fixed' && data.amount) setAmount(String(data.amount));
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  }, [id, showToast]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function rsvp() {
    const res = await apiRequest(`/events/${id}/rsvp`, { method: 'POST' });
    showToast(res.message, 'success');
    load();
  }

  async function submitPay(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.append('amount', amount);
    if (proof) fd.append('proof', proof);
    const res = await apiRequest(`/events/${id}/pay`, { method: 'POST', body: fd, isFormData: true });
    showToast(res.message, 'success');
    load();
  }

  async function handlePayment(paymentId: string, action: 'approve' | 'reject') {
    const res = await apiRequest(`/event-payments/${paymentId}/${action}`, { method: 'POST' });
    showToast(res.message, 'success');
    load();
  }

  if (!event) return <AppShell backHref="/events"><div className="p-8 text-center text-xs">Loading...</div></AppShell>;

  return (
    <AppShell backHref="/events">
      <div className="space-y-5">
        <PageHeader title={event.title} subtitle="EVENT DETAILS & CONTRIBUTIONS" badge={event.event_date} />

        <div className="glass-card rounded-3xl overflow-hidden border border-white/15">
          {event.banner_path && (
            <div className="relative w-full overflow-hidden border-b border-white/10 bg-[#120a24]">
              <img src={getUploadUrl(event.banner_path)} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-45" />
              <img src={getUploadUrl(event.banner_path)} alt={event.title} className="relative z-10 w-full h-auto max-h-[28rem] object-contain mx-auto block" />
            </div>
          )}
          <div className="p-5 space-y-3">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-[#ffd76a]">{event.event_date}</span>
              <span className="text-emerald-300 font-bold">COLLECTED ₹{Number(event.totalCollected).toLocaleString('en-IN')}</span>
            </div>
            <h2 className="font-display text-2xl font-black text-[#e8ddff]">{event.title}</h2>
            <div className="text-xs text-white/60">{event.location}</div>
            {event.description && <p className="text-xs text-white/75 bg-white/[0.03] p-3 rounded-xl">{event.description}</p>}
          </div>
        </div>

        <button
          onClick={rsvp}
          disabled={event.userRsvped}
          className={`w-full py-3 rounded-2xl font-bold text-xs cursor-pointer ${
            event.userRsvped ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50' : 'bg-white/[0.06] border border-white/15'
          }`}
        >
          {event.userRsvped ? "You're Attending This Event ✅" : 'Click to RSVP / Confirm Attendance'}
        </button>

        <form onSubmit={submitPay} className="glass-card rounded-2xl p-5 border border-white/15 space-y-3">
          <h3 className="font-display text-sm font-bold uppercase text-[#e8ddff]">Contribute / Pay</h3>
          <input required type="number" min={1} placeholder="Amount (₹)" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full bg-white/[0.04] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-mono" />
          <input type="file" accept="image/*" onChange={(e) => setProof(e.target.files?.[0] || null)} className="w-full text-xs text-white/70" />
          <button type="submit" className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#ffd76a] to-[#f4bf32] text-[#1a0b3d] font-bold text-xs cursor-pointer">
            Submit Payment Proof
          </button>
        </form>

        {canPermission('Manage events') && (
          <div className="glass-card rounded-2xl p-4 border border-white/15 space-y-2.5">
            <h3 className="font-display text-xs font-bold uppercase text-[#ffd76a]">Pending Payment Proofs</h3>
            {(event.payments || []).filter((p: any) => p.status === 'pending').map((p: any) => (
              <div key={p.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
                <div className="flex justify-between text-xs">
                  <span>{p.user?.name} (House {p.user?.house_no})</span>
                  <strong className="text-[#ffd76a]">₹{p.amount}</strong>
                </div>
                {p.proof_path && (
                  <a href={getUploadUrl(p.proof_path)} target="_blank" className="text-primary text-[11px] font-mono hover:underline">
                    View Screenshot
                  </a>
                )}
                <div className="flex gap-2">
                  <button onClick={() => handlePayment(p.id, 'approve')} className="flex-1 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-bold cursor-pointer">
                    Approve
                  </button>
                  <button onClick={() => handlePayment(p.id, 'reject')} className="flex-1 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-xs font-bold cursor-pointer">
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
