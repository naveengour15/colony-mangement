import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import * as bcrypt from 'bcryptjs';
import {
  ADMIN_MODULES,
  AuditLogEntity,
  AuthPayload,
  BankDetailEntity,
  CommunityPostEntity,
  ComplaintEntity,
  ComplaintMessageEntity,
  MaintenanceBillEntity,
  ModuleEntity,
  NoticeEntity,
  ROLE_PERMISSIONS,
  RoleEntity,
  TenantEntity,
  UserEntity,
} from '../../common/entities';
import { ActorTypes, CurrentUser } from '../../common/decorators/auth.decorators';
import { ActorGuard, JwtAuthGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { createMulterOptions } from '../../common/utils/upload.util';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

@Controller('super-admin')
@UseGuards(JwtAuthGuard, ActorGuard)
@ActorTypes('super_admin')
export class SuperAdminController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  @Get('dashboard')
  async dashboard(
    @Query('tenant_id') tenantId?: string,
    @Query('tenant_page') tenantPage = '1',
    @Query('tenant_per_page') tenantPerPage = '10',
  ) {
    const tenants = await this.storage.findAll<TenantEntity>(COLLECTIONS.TENANTS, {
      sort: [{ field: 'name', direction: 'asc' }],
    });

    const counts: Record<string, number> = {};
    let totalRecords = 0;

    for (const mod of ADMIN_MODULES) {
      if (!mod.collection) continue;
      const count = await this.storage.count(mod.collection, {
        filter: tenantId ? { tenant_id: tenantId } : undefined,
      });
      counts[mod.key] = count;
      totalRecords += count;
    }

    const safePage = Math.max(1, Number(tenantPage) || 1);
    const safePerPage = Math.max(1, Math.min(1000, Number(tenantPerPage) || 10));
    const pagedTenants = tenants.slice((safePage - 1) * safePerPage, safePage * safePerPage).map(({ password, ...t }) => t);

    const [bills, expenses, complaints, users] = await Promise.all([
      this.storage.findAll<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
        filter: tenantId ? { tenant_id: tenantId } : undefined,
      }),
      this.storage.findAll(COLLECTIONS.EXPENSES, { filter: tenantId ? { tenant_id: tenantId } : undefined }),
      this.storage.findAll<ComplaintEntity>(COLLECTIONS.COMPLAINTS, {
        filter: tenantId ? { tenant_id: tenantId } : undefined,
      }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, {
        filter: tenantId ? { tenant_id: tenantId } : undefined,
      }),
    ]);

    return {
      tenants: tenants.map(({ password, ...t }) => t),
      pagedTenants: {
        data: pagedTenants,
        total: tenants.length,
        page: safePage,
        perPage: safePerPage,
        totalPages: Math.max(1, Math.ceil(tenants.length / safePerPage)),
      },
      modules: ADMIN_MODULES,
      counts,
      totalRecords,
      stats: {
        totalColonies: tenants.length,
        activeColonies: tenants.filter((t) => t.is_active).length,
        totalUsers: users.length,
        approvedResidents: users.filter((u) => ['resident', 'president'].includes(u.role) && u.status === 'approved').length,
        totalCollected: bills.filter((b) => b.status === 'paid').reduce((s, b) => s + Number(b.amount || 0), 0),
        totalExpenses: (expenses as any[]).reduce((s, e) => s + Number(e.amount || 0), 0),
        openComplaints: complaints.filter((c) => c.status !== 'resolved').length,
      },
    };
  }

  @Post('tenants')
  @UseInterceptors(FileInterceptor('colony_image', createMulterOptions('colonies')))
  async storeTenant(
    @CurrentUser() actor: AuthPayload,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (!body.name?.trim() || !body.slug?.trim() || !body.email?.trim() || !body.password) {
      throw new BadRequestException('name, slug, email, and password are required');
    }
    if (String(body.password).length < 12) {
      throw new BadRequestException('Colony admin password must be at least 12 characters');
    }

    const existingSlug = await this.storage.findOne<TenantEntity>(COLLECTIONS.TENANTS, {
      filter: { slug: body.slug.trim() },
    });
    if (existingSlug) throw new ConflictException('Tenant slug already exists');

    const tenant = await this.storage.create<TenantEntity>(COLLECTIONS.TENANTS, {
      name: body.name.trim(),
      slug: body.slug.trim(),
      domain: body.domain?.trim() || null,
      is_active: true,
      default_maintenance_amount: Number(body.default_maintenance_amount) || 500,
      next_maintenance_amount: null,
      next_maintenance_effective_month: null,
      state: body.state?.trim() || null,
      city: body.city?.trim() || null,
      pincode: body.pincode?.trim() || null,
      address: body.address?.trim() || null,
      colony_image: file ? `colonies/${file.filename}` : null,
      email: body.email.trim().toLowerCase(),
      password: await bcrypt.hash(body.password, 10),
      contact: body.contact?.trim() || null,
      logo: null,
      registration_no: body.registration_no?.trim() || null,
      latitude: null,
      longitude: null,
    });

    for (const mod of ADMIN_MODULES) {
      await this.storage.create<ModuleEntity>(COLLECTIONS.MODULES, {
        tenant_id: tenant.id,
        name: mod.key,
        status: 'active',
      });
    }

    const defaultRoles = [
      { name: 'President', color: '#B8863E', permissions: [...ROLE_PERMISSIONS] },
      { name: 'Resident', color: '#5B6472', permissions: ['View residents'] },
    ];
    for (const r of defaultRoles) {
      await this.storage.create<RoleEntity>(COLLECTIONS.ROLES, { tenant_id: tenant.id, ...r });
    }

    await this.audit.log({ actor, action: 'create_tenant', entity: 'tenants', entityId: tenant.id });
    const { password, ...safe } = tenant;
    return { message: 'Colony created successfully', tenant: safe };
  }

  @Patch('tenants/:id')
  @UseInterceptors(FileInterceptor('colony_image', createMulterOptions('colonies')))
  async updateTenant(
    @CurrentUser() actor: AuthPayload,
    @Param('id') id: string,
    @Body() body: any,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, id);
    if (!tenant) throw new NotFoundException('Colony not found');

    const patch: Partial<TenantEntity> = {
      name: body.name?.trim() || tenant.name,
      slug: body.slug?.trim() || tenant.slug,
      domain: body.domain !== undefined ? body.domain?.trim() || null : tenant.domain,
      email: body.email ? body.email.trim().toLowerCase() : tenant.email,
      state: body.state !== undefined ? body.state?.trim() || null : tenant.state,
      city: body.city !== undefined ? body.city?.trim() || null : tenant.city,
      pincode: body.pincode !== undefined ? body.pincode?.trim() || null : tenant.pincode,
      address: body.address !== undefined ? body.address?.trim() || null : tenant.address,
      colony_image: file ? `colonies/${file.filename}` : tenant.colony_image,
    };

    if (body.password && String(body.password).length >= 12) {
      patch.password = await bcrypt.hash(body.password, 10);
    }

    const updated = await this.storage.update<TenantEntity>(COLLECTIONS.TENANTS, id, patch);
    await this.audit.log({ actor, action: 'update_tenant', entity: 'tenants', entityId: id });
    const { password, ...safe } = updated!;
    return { message: 'Colony updated', tenant: safe };
  }

  @Patch('tenants/:id/status')
  async toggleTenantStatus(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, id);
    if (!tenant) throw new NotFoundException('Colony not found');

    const updated = await this.storage.update<TenantEntity>(COLLECTIONS.TENANTS, id, {
      is_active: !tenant.is_active,
    });
    await this.audit.log({
      actor,
      action: 'toggle_tenant_status',
      entity: 'tenants',
      entityId: id,
      details: { is_active: updated?.is_active },
    });
    const { password, ...safe } = updated!;
    return { message: `Colony ${updated?.is_active ? 'activated' : 'deactivated'}`, tenant: safe };
  }

  @Get('modules')
  async modules(@Query('tenant_id') tenantId?: string) {
    const tenants = await this.storage.findAll<TenantEntity>(COLLECTIONS.TENANTS, {
      sort: [{ field: 'name', direction: 'asc' }],
    });
    const entries = tenantId
      ? await this.storage.findAll<ModuleEntity>(COLLECTIONS.MODULES, { filter: { tenant_id: tenantId } })
      : [];
    const entryNames = new Set(entries.map((e) => e.name));
    const availableModules = ADMIN_MODULES.filter((m) => !entryNames.has(m.key));

    return {
      tenants: tenants.map(({ password, ...t }) => t),
      modules: ADMIN_MODULES,
      entries,
      availableModules,
      selectedTenant: tenantId || null,
    };
  }

  @Post('modules')
  async addModule(@CurrentUser() actor: AuthPayload, @Body() body: { tenant_id: string; name: string; status: 'active' | 'inactive' }) {
    const exists = await this.storage.findOne<ModuleEntity>(COLLECTIONS.MODULES, {
      filter: { tenant_id: body.tenant_id, name: body.name },
    });
    if (exists) throw new ConflictException('Module already configured for this colony');

    const entry = await this.storage.create<ModuleEntity>(COLLECTIONS.MODULES, {
      tenant_id: body.tenant_id,
      name: body.name,
      status: body.status || 'active',
    });
    await this.audit.log({ actor, tenantId: body.tenant_id, action: 'add_module', entity: 'modules', entityId: entry.id });
    return { message: 'Module added', entry };
  }

  @Put('modules/:id')
  async updateModule(
    @CurrentUser() actor: AuthPayload,
    @Param('id') id: string,
    @Body() body: { tenant_id: string; status: 'active' | 'inactive' },
  ) {
    const entry = await this.storage.findById<ModuleEntity>(COLLECTIONS.MODULES, id);
    if (!entry || entry.tenant_id !== body.tenant_id) throw new NotFoundException('Module entry not found');

    const updated = await this.storage.update<ModuleEntity>(COLLECTIONS.MODULES, id, { status: body.status });
    await this.audit.log({
      actor,
      tenantId: body.tenant_id,
      action: 'update_module_status',
      entity: 'modules',
      entityId: id,
      details: { name: entry.name, status: body.status },
    });
    return { message: 'Module status updated successfully', entry: updated };
  }

  @Get('audit-logs')
  async auditLogs(@Query('tenant_id') tenantId?: string, @Query('page') page = '1') {
    return this.storage.paginate<AuditLogEntity>(COLLECTIONS.AUDIT_LOGS, Number(page) || 1, 30, {
      filter: tenantId ? { tenant_id: tenantId } : undefined,
      sort: [{ field: 'createdAt', direction: 'desc' }],
    });
  }

  @Get('records/:module')
  async listRecords(
    @Param('module') moduleKey: string,
    @Query('tenant_id') tenantId?: string,
    @Query('q') q?: string,
    @Query('page') page = '1',
  ) {
    const mod = ADMIN_MODULES.find((m) => m.key === moduleKey && m.collection);
    if (!mod || !mod.collection) throw new NotFoundException('Module not found');

    const result = await this.storage.paginate(mod.collection, Number(page) || 1, 20, {
      filter: tenantId ? { tenant_id: tenantId } : undefined,
      search: q?.trim() ? { fields: ['name', 'title', 'mobile', 'email', 'slot_no', 'visitor_name', 'period'], term: q.trim() } : undefined,
      sort: [{ field: 'createdAt', direction: 'desc' }],
    });

    return {
      ...result,
      data: result.data.map((r: any) => {
        if ('password' in r) {
          const { password, ...safe } = r;
          return safe;
        }
        return r;
      }),
      module: mod,
    };
  }

  @Post('records/:module')
  async createRecord(@CurrentUser() actor: AuthPayload, @Param('module') moduleKey: string, @Body() body: any) {
    const mod = ADMIN_MODULES.find((m) => m.key === moduleKey && m.collection);
    if (!mod || !mod.collection) throw new NotFoundException('Module not found');
    const data = { ...body };
    if (data.password) {
      data.password = await bcrypt.hash(String(data.password), 10);
    }
    const created = await this.storage.create(mod.collection, data);
    await this.audit.log({ actor, tenantId: body.tenant_id || null, action: 'create_record', entity: mod.collection, entityId: created.id });
    return { message: `${mod.label} record created`, record: created };
  }

  @Patch('records/:module/:id')
  async updateRecord(
    @CurrentUser() actor: AuthPayload,
    @Param('module') moduleKey: string,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    const mod = ADMIN_MODULES.find((m) => m.key === moduleKey && m.collection);
    if (!mod || !mod.collection) throw new NotFoundException('Module not found');
    const data = { ...body };
    if (data.password) {
      data.password = await bcrypt.hash(String(data.password), 10);
    }
    const updated = await this.storage.update(mod.collection, id, data);
    if (!updated) throw new NotFoundException('Record not found');
    await this.audit.log({ actor, action: 'update_record', entity: mod.collection, entityId: id });
    return { message: 'Record updated', record: updated };
  }

  @Delete('records/:module/:id')
  async deleteRecord(@CurrentUser() actor: AuthPayload, @Param('module') moduleKey: string, @Param('id') id: string) {
    const mod = ADMIN_MODULES.find((m) => m.key === moduleKey && m.collection);
    if (!mod || !mod.collection) throw new NotFoundException('Module not found');
    const ok = await this.storage.delete(mod.collection, id);
    if (!ok) throw new NotFoundException('Record not found');
    await this.audit.log({ actor, action: 'delete_record', entity: mod.collection, entityId: id });
    return { message: 'Record deleted' };
  }

  @Get('roles')
  async roles(@Query('tenant_id') tenantId?: string) {
    const [roles, users] = await Promise.all([
      this.storage.findAll<RoleEntity>(COLLECTIONS.ROLES, {
        filter: tenantId ? { tenant_id: tenantId } : undefined,
        sort: [{ field: 'name', direction: 'asc' }],
      }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, {
        filter: tenantId ? { tenant_id: tenantId } : undefined,
      }),
    ]);

    return {
      roles,
      users: users.map(({ password, ...u }) => u),
      availablePermissions: ROLE_PERMISSIONS,
    };
  }

  @Post('roles')
  async storeRole(@CurrentUser() actor: AuthPayload, @Body() body: { tenant_id: string; name: string; color: string; permissions: string[] }) {
    const role = await this.storage.create<RoleEntity>(COLLECTIONS.ROLES, {
      tenant_id: body.tenant_id,
      name: body.name.trim(),
      color: body.color || '#7c3aed',
      permissions: body.permissions || [],
    });
    await this.audit.log({ actor, tenantId: body.tenant_id, action: 'create_role', entity: 'roles', entityId: role.id });
    return { message: 'Role created', role };
  }

  @Patch('roles/:id')
  async updateRole(@CurrentUser() actor: AuthPayload, @Param('id') id: string, @Body() body: { permissions: string[] }) {
    const updated = await this.storage.update<RoleEntity>(COLLECTIONS.ROLES, id, { permissions: body.permissions });
    if (!updated) throw new NotFoundException('Role not found');
    return { message: 'Role updated', role: updated };
  }

  @Post('roles/assign')
  async assignRole(@CurrentUser() actor: AuthPayload, @Body() body: { user_id: string; role_id: string | null }) {
    const updated = await this.storage.update<UserEntity>(COLLECTIONS.USERS, body.user_id, { role_id: body.role_id });
    if (!updated) throw new NotFoundException('User not found');
    await this.audit.log({ actor, tenantId: updated.tenant_id, action: 'assign_role', entity: 'users', entityId: updated.id });
    return { message: 'Role assigned to resident' };
  }

  @Get('settings')
  async settings(@Query('tenant_id') tenantId?: string) {
    const tenants = await this.storage.findAll<TenantEntity>(COLLECTIONS.TENANTS, { sort: [{ field: 'name', direction: 'asc' }] });
    const targetId = tenantId || tenants[0]?.id;
    const tenant = targetId ? tenants.find((t) => t.id === targetId) : null;
    const banks = targetId
      ? await this.storage.findAll<BankDetailEntity>(COLLECTIONS.BANK_DETAILS, { filter: { tenant_id: targetId } })
      : [];
    const safeTenant = tenant ? (({ password, ...t }) => t)(tenant) : null;
    return { tenants: tenants.map(({ password, ...t }) => t), tenant: safeTenant, banks };
  }

  @Put('settings/tenant')
  async updateSettings(@CurrentUser() actor: AuthPayload, @Body() body: any) {
    if (!body.tenant_id) throw new BadRequestException('tenant_id is required');
    const updated = await this.storage.update<TenantEntity>(COLLECTIONS.TENANTS, body.tenant_id, {
      name: body.name,
      contact: body.contact,
      address: body.address,
      registration_no: body.registration_no,
    });
    if (!updated) throw new NotFoundException('Colony not found');
    await this.audit.log({ actor, tenantId: body.tenant_id, action: 'update_settings', entity: 'tenants', entityId: body.tenant_id });
    const { password, ...safe } = updated;
    return { message: 'Colony settings saved', tenant: safe };
  }

  @Post('settings/banks')
  async storeBank(@Body() body: any) {
    const bank = await this.storage.create<BankDetailEntity>(COLLECTIONS.BANK_DETAILS, {
      tenant_id: body.tenant_id,
      bank_account_name: body.bank_account_name,
      bank: body.bank,
      bank_account_no: body.bank_account_no,
      ifsc_no: body.ifsc_no,
      qr_code_photo: null,
      status: body.status || 'active',
    });
    return { message: 'Bank detail added', bank };
  }

  @Delete('settings/banks/:id')
  async destroyBank(@Param('id') id: string) {
    await this.storage.delete(COLLECTIONS.BANK_DETAILS, id);
    return { message: 'Bank detail removed' };
  }

  @Get('colonies/:tenantId/operations')
  async colonyOperations(@Param('tenantId') tenantId: string) {
    const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, tenantId);
    if (!tenant) throw new NotFoundException('Colony not found');
    const [bills, notices, announcements, complaints, residents] = await Promise.all([
      this.storage.findAll<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, { filter: { tenant_id: tenantId } }),
      this.storage.findAll<NoticeEntity>(COLLECTIONS.NOTICES, { filter: { tenant_id: tenantId }, sort: [{ field: 'createdAt', direction: 'desc' }] }),
      this.storage.findAll<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, { filter: { tenant_id: tenantId }, sort: [{ field: 'createdAt', direction: 'desc' }] }),
      this.storage.findAll<ComplaintEntity>(COLLECTIONS.COMPLAINTS, { filter: { tenant_id: tenantId }, sort: [{ field: 'createdAt', direction: 'desc' }] }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: tenantId } }),
    ]);

    const { password, ...safeTenant } = tenant;
    return {
      tenant: safeTenant,
      bills,
      notices,
      announcements,
      complaints,
      residents: residents.map(({ password: _p, ...u }) => u),
    };
  }

  @Post('colonies/:tenantId/maintenance')
  async storeColonyMaintenance(@Param('tenantId') tenantId: string, @Body() body: any) {
    const bill = await this.storage.create<MaintenanceBillEntity>(COLLECTIONS.MAINTENANCE_BILLS, {
      tenant_id: tenantId,
      user_id: body.user_id,
      period: body.period,
      amount: Number(body.amount),
      due_date: body.due_date,
      status: 'pending',
      paid_at: null,
      receipt_no: null,
    });
    return { message: 'Maintenance bill created', bill };
  }

  @Post('colonies/:tenantId/notices')
  async storeColonyNotice(@CurrentUser() actor: AuthPayload, @Param('tenantId') tenantId: string, @Body() body: any) {
    const notice = await this.storage.create<NoticeEntity>(COLLECTIONS.NOTICES, {
      tenant_id: tenantId,
      title: body.title,
      body: body.body,
      tag: body.tag || 'Notice',
      posted_by: actor.sub,
    });
    return { message: 'Notice posted', notice };
  }

  @Post('colonies/:tenantId/announcements')
  async storeColonyAnnouncement(@Param('tenantId') tenantId: string, @Body() body: any) {
    const post = await this.storage.create<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, {
      tenant_id: tenantId,
      user_id: null,
      content: body.content,
      image_path: null,
      likes_count: 0,
      poll_question: body.poll_question || null,
      poll_options: body.poll_options || null,
    });
    return { message: 'Announcement posted', post };
  }

  @Patch('colonies/:tenantId/issues/:complaintId/status')
  async updateColonyIssueStatus(@Param('complaintId') complaintId: string, @Body() body: any) {
    const updated = await this.storage.update<ComplaintEntity>(COLLECTIONS.COMPLAINTS, complaintId, {
      status: body.status,
      admin_remark: body.admin_remark || null,
    });
    if (!updated) throw new NotFoundException('Complaint not found');
    return { message: 'Issue status updated', complaint: updated };
  }

  @Post('colonies/:tenantId/issues/:complaintId/messages')
  async storeColonyIssueMessage(
    @CurrentUser() actor: AuthPayload,
    @Param('tenantId') tenantId: string,
    @Param('complaintId') complaintId: string,
    @Body() body: { body: string },
  ) {
    const msg = await this.storage.create<ComplaintMessageEntity>(COLLECTIONS.COMPLAINT_MESSAGES, {
      tenant_id: tenantId,
      complaint_id: complaintId,
      user_id: actor.sub,
      author_name: actor.name,
      body: body.body,
    });
    return { message: 'Message added', data: msg };
  }
}
