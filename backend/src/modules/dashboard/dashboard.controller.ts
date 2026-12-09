import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import * as QRCode from 'qrcode';
import { ActorTypes, CurrentUser } from '../../common/decorators/auth.decorators';
import {
  AuthPayload,
  CommunityPostEntity,
  ComplaintEntity,
  EventEntity,
  EventRsvpEntity,
  MaintenanceBillEntity,
  ModuleEntity,
  NoticeEntity,
  TenantEntity,
  UserEntity,
} from '../../common/entities';
import { ActorGuard, JwtAuthGuard } from '../../common/guards/auth.guards';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

@Controller('dashboard')
@UseGuards(JwtAuthGuard, ActorGuard)
@ActorTypes('user')
export class DashboardController {
  constructor(@Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider) {}

  @Get()
  async index(@CurrentUser() actor: AuthPayload) {
    const tenantId = actor.tenantId!;
    const [user, tenant, modules, allUsers, bills, complaints] = await Promise.all([
      this.storage.findById<UserEntity>(COLLECTIONS.USERS, actor.sub),
      this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, tenantId),
      this.storage.findAll<ModuleEntity>(COLLECTIONS.MODULES, { filter: { tenant_id: tenantId } }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: tenantId } }),
      this.storage.findAll<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
        filter: { tenant_id: tenantId, status: 'paid' },
      }),
      this.storage.findAll<ComplaintEntity>(COLLECTIONS.COMPLAINTS, { filter: { tenant_id: tenantId } }),
    ]);

    const moduleStatusMap = new Map(modules.map((m) => [m.name, m.status]));
    const isEnabled = (key: string) => !moduleStatusMap.has(key) || moduleStatusMap.get(key) === 'active';

    const householdCount = allUsers.filter((u) => ['resident', 'president'].includes(u.role) && u.status === 'approved').length;

    const now = new Date();
    const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const collectedThisMonth = bills
      .filter((b) => (b.paid_at || '').startsWith(currentYm))
      .reduce((sum, b) => sum + Number(b.amount || 0), 0);

    const openComplaints = complaints.filter((c) => c.status !== 'resolved').length;

    const canManageResidents = actor.permissions.includes('Manage residents');
    const pendingApprovals = canManageResidents
      ? allUsers
          .filter((u) => u.status === 'pending')
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .map(({ password, ...safe }) => safe)
      : [];

    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    let notices: any[] = [];
    if (isEnabled('notices')) {
      const raw = await this.storage.findAll<NoticeEntity>(COLLECTIONS.NOTICES, {
        filter: { tenant_id: tenantId },
        sort: [{ field: 'createdAt', direction: 'desc' }],
      });
      notices = raw.map((n) => ({
        ...n,
        poster_name: n.posted_by ? userMap.get(n.posted_by)?.name || 'Admin' : 'Admin',
      }));
    }

    let announcements: any[] = [];
    if (isEnabled('community-posts')) {
      const raw = await this.storage.findAll<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, {
        filter: { tenant_id: tenantId },
        sort: [{ field: 'createdAt', direction: 'desc' }],
      });
      announcements = raw.map((p) => {
        const poster = p.user_id ? userMap.get(p.user_id) : null;
        return {
          ...p,
          author_name: poster?.name || 'Super Admin',
          author_house_no: poster?.house_no || '—',
        };
      });
    }

    let events: any[] = [];
    if (isEnabled('events')) {
      const today = now.toISOString().slice(0, 10);
      const [rawEvents, rsvps] = await Promise.all([
        this.storage.findAll<EventEntity>(COLLECTIONS.EVENTS, {
          filter: { tenant_id: tenantId },
          sort: [{ field: 'event_date', direction: 'asc' }],
        }),
        this.storage.findAll<EventRsvpEntity>(COLLECTIONS.EVENT_RSVPS, {
          filter: { tenant_id: tenantId },
        }),
      ]);
      events = rawEvents
        .filter((e) => e.event_date >= today)
        .map((e) => ({
          ...e,
          rsvps_count: rsvps.filter((r) => r.event_id === e.id).length,
        }));
    }

    const qrPayload = [
      `Colony Name: ${tenant?.name || 'Shingapore Radhakunj'}`,
      `Resident Name: ${user?.name || actor.name}`,
      `Role: ${user?.role || actor.role}`,
      `Birth Date: ${user?.dob || 'N/A'}`,
      `House No: ${user?.house_no || 'N/A'}${user?.block ? ` (Block ${user.block})` : ''}`,
      `Member Since: ${user?.member_since || user?.createdAt?.slice(0, 10) || 'N/A'}`,
      `Family Member Count: ${user?.members_count || 1}`,
      `Mobile No: ${user?.mobile || ''}`,
    ].join('\n');

    const qrCode = await QRCode.toDataURL(qrPayload, { width: 240, margin: 1 });

    return {
      householdCount,
      collectedThisMonth,
      openComplaints,
      pendingApprovals,
      notices,
      announcements,
      events,
      qrPayload,
      qrCode,
      enabledModules: modules.filter((m) => m.status === 'active').map((m) => m.name),
    };
  }
}
