import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { ActorTypes, CurrentUser, RequirePermissions } from '../../common/decorators/auth.decorators';
import {
  AuthPayload,
  ComplaintEntity,
  ExpenseEntity,
  MaintenanceBillEntity,
  UserEntity,
} from '../../common/entities';
import { ActorGuard, JwtAuthGuard, PermissionsGuard } from '../../common/guards/auth.guards';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

@Controller('reports')
@UseGuards(JwtAuthGuard, ActorGuard, PermissionsGuard)
@ActorTypes('user')
@RequirePermissions('View reports')
export class ReportsController {
  constructor(@Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider) {}

  @Get()
  async index(@CurrentUser() actor: AuthPayload) {
    const tenantId = actor.tenantId!;
    const [bills, expenses, complaints, users] = await Promise.all([
      this.storage.findAll<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, { filter: { tenant_id: tenantId } }),
      this.storage.findAll<ExpenseEntity>(COLLECTIONS.EXPENSES, { filter: { tenant_id: tenantId } }),
      this.storage.findAll<ComplaintEntity>(COLLECTIONS.COMPLAINTS, { filter: { tenant_id: tenantId } }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: tenantId } }),
    ]);

    const totalCollected = bills.filter((b) => b.status === 'paid').reduce((s, b) => s + Number(b.amount || 0), 0);
    const totalPending = bills.filter((b) => b.status !== 'paid').reduce((s, b) => s + Number(b.amount || 0), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

    const complaintsByStatus = {
      pending: complaints.filter((c) => c.status === 'pending').length,
      progress: complaints.filter((c) => c.status === 'progress').length,
      resolved: complaints.filter((c) => c.status === 'resolved').length,
    };

    const residentsCount = users.filter((u) => ['resident', 'president'].includes(u.role) && u.status === 'approved').length;

    return {
      totalCollected,
      totalPending,
      totalExpenses,
      netBalance: totalCollected - totalExpenses,
      complaintsByStatus,
      totalComplaints: complaints.length,
      residentsCount,
    };
  }
}
