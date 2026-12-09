import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule, RequirePermissions } from '../../common/decorators/auth.decorators';
import { AuthPayload, MaintenanceBillEntity, TenantEntity, UserEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard, PermissionsGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateBillDto {
  @IsString()
  @IsNotEmpty()
  user_id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  period!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount!: number;

  @IsString()
  @IsNotEmpty()
  due_date!: string;
}

class PayResidentDto {
  @IsString()
  @IsNotEmpty()
  user_id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  period!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount?: number;
}

class UpdateDefaultAmountDto {
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount!: number;
}

class BulkIdsDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  bill_ids!: string[];
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatPeriodLabel(date: Date): string {
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

function toYm(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function parseMonthInput(period?: string | null): Date | null {
  if (!period || period === 'all' || period.toLowerCase() === 'all months') return null;
  const trimmed = period.trim();
  const ymMatch = trimmed.match(/^(\d{4})-(\d{2})$/);
  if (ymMatch) {
    return new Date(Number(ymMatch[1]), Number(ymMatch[2]) - 1, 1);
  }
  const parsed = new Date(`${trimmed} 1`);
  if (!Number.isNaN(parsed.getTime())) {
    return new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  }
  return null;
}

@Controller('maintenance')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard, PermissionsGuard)
@ActorTypes('user')
@RequireModule('maintenance-bills')
export class MaintenanceController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  private isPresidentOrAdmin(actor: AuthPayload): boolean {
    return actor.role === 'admin' || actor.role === 'president';
  }

  private async getDefaultMonthlyAmount(tenantId: string, targetDate: Date): Promise<number> {
    const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, tenantId);
    if (!tenant) return 500;
    const ym = toYm(targetDate);
    if (
      tenant.next_maintenance_amount !== null &&
      tenant.next_maintenance_amount !== undefined &&
      tenant.next_maintenance_effective_month &&
      ym >= tenant.next_maintenance_effective_month
    ) {
      return Number(tenant.next_maintenance_amount);
    }
    return Number(tenant.default_maintenance_amount ?? 500);
  }

  @Get()
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('search') search?: string,
    @Query('period') period?: string,
    @Query('status') status?: string,
    @Query('page') page = '1',
  ) {
    const tenantId = actor.tenantId!;
    const canManageBills = actor.permissions.includes('Manage bills');
    const now = new Date();
    const currentPeriod = formatPeriodLabel(now);

    let selectedPeriod: string = currentPeriod;
    if (period !== undefined) {
      const p = period.trim();
      if (!p || p === 'all' || p.toLowerCase() === 'all months') {
        selectedPeriod = 'all';
      } else {
        const parsed = parseMonthInput(p);
        selectedPeriod = parsed ? formatPeriodLabel(parsed) : p;
      }
    }

    const allUsers = await this.storage.findAll<UserEntity>(COLLECTIONS.USERS, {
      filter: { tenant_id: tenantId },
    });
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const term = (search || '').trim().toLowerCase();
    const eligibleResidents = allUsers
      .filter((u) => {
        if (!['resident', 'president'].includes(u.role) || u.status !== 'approved') return false;
        if (!canManageBills && u.id !== actor.sub) return false;
        if (term) {
          const hit = [u.name, u.house_no, u.mobile].some((v) => String(v || '').toLowerCase().includes(term));
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => String(a.house_no || '').localeCompare(String(b.house_no || '')));

    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    let earliestDate = currentMonthStart;
    for (const r of eligibleResidents) {
      const joined = r.member_since || r.createdAt?.slice(0, 10);
      if (joined) {
        const d = new Date(joined);
        if (!Number.isNaN(d.getTime())) {
          const m = new Date(d.getFullYear(), d.getMonth(), 1);
          if (m < earliestDate) earliestDate = m;
        }
      }
    }
    const minAllowed = new Date(now.getFullYear(), now.getMonth() - 35, 1);
    if (earliestDate < minAllowed) earliestDate = minAllowed;

    const monthsSinceRegistration: Date[] = [];
    const cursor = new Date(currentMonthStart);
    while (cursor >= earliestDate) {
      monthsSinceRegistration.push(new Date(cursor));
      cursor.setMonth(cursor.getMonth() - 1);
    }

    const dbBillsRaw = await this.storage.findAll<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
      filter: { tenant_id: tenantId, ...(canManageBills ? {} : { user_id: actor.sub }) },
      includeDeleted: status === 'trashed',
      onlyDeleted: status === 'trashed',
    });

    const filteredDbBills = dbBillsRaw
      .filter((b) => {
        const u = userMap.get(b.user_id);
        if (term && u) {
          const hit = [u.name, u.house_no, u.mobile].some((v) => String(v || '').toLowerCase().includes(term));
          if (!hit) return false;
        }
        if (selectedPeriod !== 'all') {
          const parsed = parseMonthInput(selectedPeriod);
          const matchPeriod = b.period.toLowerCase().includes(selectedPeriod.toLowerCase());
          const matchDue = parsed ? (b.due_date || '').startsWith(toYm(parsed)) : false;
          if (!matchPeriod && !matchDue) return false;
        }
        if (status && status !== 'trashed' && b.status !== status) return false;
        return true;
      })
      .map((b) => {
        const u = userMap.get(b.user_id);
        return {
          ...b,
          exists: true,
          user: u ? { id: u.id, name: u.name, house_no: u.house_no, block: u.block, mobile: u.mobile } : null,
        };
      });

    const virtualBills: any[] = [];
    if (status !== 'trashed' && (!status || status === 'pending')) {
      const targetMonths =
        selectedPeriod === 'all'
          ? monthsSinceRegistration
          : parseMonthInput(selectedPeriod)
            ? [parseMonthInput(selectedPeriod)!]
            : [];

      const allActiveBills = await this.storage.findAll<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
        filter: { tenant_id: tenantId },
      });

      for (const monthDate of targetMonths) {
        const label = formatPeriodLabel(monthDate);
        const ym = toYm(monthDate);
        const monthEnd = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).toISOString().slice(0, 10);
        const defaultAmount = await this.getDefaultMonthlyAmount(tenantId, monthDate);
        const dueDate = `${ym}-${String(Math.min(15, new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate())).padStart(2, '0')}`;

        const existingUsers = new Set(
          allActiveBills
            .filter((b) => b.period.toLowerCase() === label.toLowerCase() || (b.due_date || '').startsWith(ym))
            .map((b) => b.user_id),
        );

        for (const r of eligibleResidents) {
          if (existingUsers.has(r.id)) continue;
          const joinedAt = (r.member_since || r.createdAt || '').slice(0, 10);
          if (joinedAt && joinedAt > monthEnd) continue;

          virtualBills.push({
            id: `virtual-${r.id}-${ym}`,
            tenant_id: tenantId,
            user_id: r.id,
            period: label,
            amount: defaultAmount,
            due_date: dueDate,
            status: 'pending',
            paid_at: null,
            receipt_no: null,
            deletedAt: null,
            createdAt: monthDate.toISOString(),
            updatedAt: monthDate.toISOString(),
            exists: false,
            user: { id: r.id, name: r.name, house_no: r.house_no, block: r.block, mobile: r.mobile },
          });
        }
      }
    }

    const merged = [...filteredDbBills, ...virtualBills].sort((a, b) =>
      String(b.due_date || '').localeCompare(String(a.due_date || '')),
    );

    const totalPending = merged
      .filter((b) => b.status !== 'paid')
      .reduce((sum, b) => sum + Number(b.amount || 0), 0);

    const safePage = Math.max(1, Number(page) || 1);
    const perPage = 30;
    const total = merged.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const pagedData = merged.slice((safePage - 1) * perPage, safePage * perPage);

    const dbPeriods = dbBillsRaw.map((b) => b.period).filter(Boolean);
    const availablePeriods = Array.from(
      new Set([currentPeriod, ...monthsSinceRegistration.map(formatPeriodLabel), ...dbPeriods]),
    );

    const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, tenantId);

    return {
      data: pagedData,
      total,
      page: safePage,
      perPage,
      totalPages,
      totalPending,
      availablePeriods,
      currentPeriod,
      selectedPeriod,
      settings: {
        currentDefaultAmount: await this.getDefaultMonthlyAmount(tenantId, now),
        nextMonthAmount: tenant?.next_maintenance_amount ?? null,
        nextEffectiveMonth: tenant?.next_maintenance_effective_month ?? null,
        nextMonthLabel: formatPeriodLabel(new Date(now.getFullYear(), now.getMonth() + 1, 1)),
        canConfigureDefaultAmount: this.isPresidentOrAdmin(actor),
      },
    };
  }

  @Get('meta')
  @RequirePermissions('Manage bills')
  async createMeta(@CurrentUser() actor: AuthPayload) {
    const tenantId = actor.tenantId!;
    const now = new Date();
    const residents = await this.storage.findAll<UserEntity>(COLLECTIONS.USERS, {
      filter: { tenant_id: tenantId, status: 'approved', role: { $in: ['resident', 'president'] } },
      sort: [{ field: 'house_no', direction: 'asc' }],
    });
    const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, tenantId);
    return {
      residents: residents.map(({ password, ...safe }) => safe),
      currentDefaultAmount: await this.getDefaultMonthlyAmount(tenantId, now),
      nextMonthAmount: tenant?.next_maintenance_amount ?? null,
      nextEffectiveMonth: tenant?.next_maintenance_effective_month ?? null,
      nextMonthLabel: formatPeriodLabel(new Date(now.getFullYear(), now.getMonth() + 1, 1)),
      canConfigureDefaultAmount: this.isPresidentOrAdmin(actor),
    };
  }

  @Post('default-amount')
  async updateDefaultAmount(@CurrentUser() actor: AuthPayload, @Body() dto: UpdateDefaultAmountDto) {
    if (!this.isPresidentOrAdmin(actor)) {
      throw new ForbiddenException('Only President or Admin can update monthly maintenance rate');
    }

    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const effectiveYm = toYm(nextMonth);

    await this.storage.update<TenantEntity>(COLLECTIONS.TENANTS, actor.tenantId!, {
      next_maintenance_amount: dto.amount,
      next_maintenance_effective_month: effectiveYm,
    });

    await this.audit.log({
      actor,
      action: 'update_maintenance_rate',
      entity: 'tenants',
      entityId: actor.tenantId,
      details: { amount: dto.amount, effective_month: effectiveYm },
    });

    return {
      message: `Monthly maintenance amount set to ₹${dto.amount} starting ${formatPeriodLabel(nextMonth)}`,
    };
  }

  @Post()
  @RequirePermissions('Manage bills')
  async store(@CurrentUser() actor: AuthPayload, @Body() dto: CreateBillDto) {
    const tenantId = actor.tenantId!;

    if (dto.user_id === 'all') {
      const residents = await this.storage.findAll<UserEntity>(COLLECTIONS.USERS, {
        filter: { tenant_id: tenantId, status: 'approved', role: { $in: ['resident', 'president'] } },
      });
      if (residents.length === 0) {
        throw new BadRequestException('No approved residents found');
      }

      let createdCount = 0;
      let skippedCount = 0;
      for (const r of residents) {
        const exists = await this.storage.findOne<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
          filter: { tenant_id: tenantId, user_id: r.id, period: dto.period.trim() },
        });
        if (!exists) {
          await this.storage.create<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
            tenant_id: tenantId,
            user_id: r.id,
            period: dto.period.trim(),
            amount: dto.amount,
            due_date: dto.due_date,
            status: 'pending',
            paid_at: null,
            receipt_no: null,
          });
          createdCount++;
        } else {
          skippedCount++;
        }
      }

      return {
        message:
          createdCount === 0
            ? `Maintenance bills for ${dto.period} already exist for all ${skippedCount} residents.`
            : `Generated ${createdCount} maintenance bill(s) for ${dto.period}.`,
      };
    }

    const resident = await this.storage.findById<UserEntity>(COLLECTIONS.USERS, dto.user_id);
    if (!resident || resident.tenant_id !== tenantId || resident.status !== 'approved') {
      throw new BadRequestException('Invalid resident');
    }

    const exists = await this.storage.findOne<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
      filter: { tenant_id: tenantId, user_id: resident.id, period: dto.period.trim() },
    });
    if (exists) {
      throw new BadRequestException(`Bill already exists for ${resident.name} (${dto.period})`);
    }

    const bill = await this.storage.create<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
      tenant_id: tenantId,
      user_id: resident.id,
      period: dto.period.trim(),
      amount: dto.amount,
      due_date: dto.due_date,
      status: 'pending',
      paid_at: null,
      receipt_no: null,
    });

    return { message: 'Bill generated successfully', bill };
  }

  @Post('pay-resident')
  @RequirePermissions('Manage bills')
  async payResident(@CurrentUser() actor: AuthPayload, @Body() dto: PayResidentDto) {
    const tenantId = actor.tenantId!;
    const resident = await this.storage.findById<UserEntity>(COLLECTIONS.USERS, dto.user_id);
    if (
      !resident ||
      resident.tenant_id !== tenantId ||
      resident.status !== 'approved' ||
      !['resident', 'president'].includes(resident.role)
    ) {
      throw new NotFoundException('Resident not found');
    }

    const existing = await this.storage.findOne<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
      filter: { tenant_id: tenantId, user_id: resident.id, period: dto.period.trim() },
    });

    const dateTag = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    if (existing) {
      if (existing.status === 'paid') {
        return { message: `Already paid — receipt ${existing.receipt_no}`, bill: existing };
      }
      const receipt = `RCPT-${dateTag}-${existing.id.slice(0, 6).toUpperCase()}`;
      const updated = await this.storage.update<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, existing.id, {
        status: 'paid',
        paid_at: new Date().toISOString(),
        receipt_no: receipt,
      });
      await this.audit.log({ actor, action: 'pay_maintenance', entity: 'maintenance_bills', entityId: existing.id });
      return { message: `Payment recorded — receipt ${receipt}`, bill: updated };
    }

    const parsedDate = parseMonthInput(dto.period) || new Date();
    const ym = toYm(parsedDate);
    const dueDate = `${ym}-${String(Math.min(15, new Date(parsedDate.getFullYear(), parsedDate.getMonth() + 1, 0).getDate())).padStart(2, '0')}`;
    const amount = dto.amount ?? (await this.getDefaultMonthlyAmount(tenantId, parsedDate));

    const created = await this.storage.create<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
      tenant_id: tenantId,
      user_id: resident.id,
      period: dto.period.trim(),
      amount,
      due_date: dueDate,
      status: 'paid',
      paid_at: new Date().toISOString(),
      receipt_no: null,
    });

    const receipt = `RCPT-${dateTag}-${created.id.slice(0, 6).toUpperCase()}`;
    const updated = await this.storage.update<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, created.id, {
      receipt_no: receipt,
    });

    await this.audit.log({ actor, action: 'pay_maintenance', entity: 'maintenance_bills', entityId: created.id });
    return { message: `Payment recorded — receipt ${receipt}`, bill: updated };
  }

  @Post(':id/pay')
  @RequirePermissions('Manage bills')
  async pay(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const bill = await this.storage.findById<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, id);
    if (!bill || bill.tenant_id !== actor.tenantId) {
      throw new NotFoundException('Bill not found');
    }
    const dateTag = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const receipt = `RCPT-${dateTag}-${bill.id.slice(0, 6).toUpperCase()}`;
    const updated = await this.storage.update<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, id, {
      status: 'paid',
      paid_at: new Date().toISOString(),
      receipt_no: receipt,
    });
    await this.audit.log({ actor, action: 'pay_maintenance', entity: 'maintenance_bills', entityId: id });
    return { message: `Payment recorded — receipt ${receipt}`, bill: updated };
  }

  @Delete(':id')
  @RequirePermissions('Manage bills')
  async destroy(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const bill = await this.storage.findById<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, id);
    if (!bill || bill.tenant_id !== actor.tenantId) throw new NotFoundException('Bill not found');
    await this.storage.delete(COLLECTIONS.MAINTENANCE_BILLS, id, { soft: true });
    return { message: `Maintenance bill (${bill.period}) soft-deleted.` };
  }

  @Post('bulk-delete')
  @RequirePermissions('Manage bills')
  async bulkDestroy(@CurrentUser() actor: AuthPayload, @Body() dto: BulkIdsDto) {
    let count = 0;
    for (const id of dto.bill_ids) {
      const bill = await this.storage.findById<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, id);
      if (bill && bill.tenant_id === actor.tenantId) {
        if (await this.storage.delete(COLLECTIONS.MAINTENANCE_BILLS, id, { soft: true })) count++;
      }
    }
    return { message: `Successfully soft-deleted ${count} maintenance bill(s).` };
  }

  @Post(':id/restore')
  @RequirePermissions('Manage bills')
  async restore(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const bill = await this.storage.findById<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, id, {
      includeDeleted: true,
    });
    if (!bill || bill.tenant_id !== actor.tenantId) throw new NotFoundException('Bill not found');
    await this.storage.restore(COLLECTIONS.MAINTENANCE_BILLS, id);
    return { message: `Maintenance bill (${bill.period}) restored successfully.` };
  }

  @Post('bulk-restore')
  @RequirePermissions('Manage bills')
  async bulkRestore(@CurrentUser() actor: AuthPayload, @Body() dto: BulkIdsDto) {
    let count = 0;
    for (const id of dto.bill_ids) {
      const bill = await this.storage.findById<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, id, {
        includeDeleted: true,
      });
      if (bill && bill.tenant_id === actor.tenantId && bill.deletedAt) {
        if (await this.storage.restore(COLLECTIONS.MAINTENANCE_BILLS, id)) count++;
      }
    }
    return { message: `Successfully restored ${count} maintenance bill(s).` };
  }
}
