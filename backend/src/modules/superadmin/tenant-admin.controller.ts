import {
  Body,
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
  UseGuards,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import {
  ADMIN_MODULES,
  AuthPayload,
  BankDetailEntity,
  ModuleEntity,
  ROLE_PERMISSIONS,
  RoleEntity,
  TenantEntity,
  UserEntity,
} from '../../common/entities';
import { ActorTypes, CurrentUser } from '../../common/decorators/auth.decorators';
import { ActorGuard, JwtAuthGuard } from '../../common/guards/auth.guards';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

@Controller('tenant-admin')
@UseGuards(JwtAuthGuard, ActorGuard)
@ActorTypes('tenant_admin')
export class TenantAdminController {
  constructor(@Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider) {}

  private async getEnabledModules(tenantId: string) {
    const entries = await this.storage.findAll<ModuleEntity>(COLLECTIONS.MODULES, {
      filter: { tenant_id: tenantId, status: 'active' },
    });
    const enabledSet = new Set(entries.map((e) => e.name));
    return ADMIN_MODULES.filter((m) => enabledSet.has(m.key));
  }

  @Get('dashboard')
  async dashboard(@CurrentUser() actor: AuthPayload) {
    const tenantId = actor.tenantId!;
    const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, tenantId);
    const enabledModules = await this.getEnabledModules(tenantId);

    const counts: Record<string, number> = {};
    let totalRecords = 0;
    for (const mod of enabledModules) {
      if (!mod.collection) continue;
      const c = await this.storage.count(mod.collection, { filter: { tenant_id: tenantId } });
      counts[mod.key] = c;
      totalRecords += c;
    }

    const safeTenant = tenant ? (({ password, ...t }) => t)(tenant) : null;
    return { tenant: safeTenant, modules: enabledModules, counts, totalRecords };
  }

  @Get('records/:module')
  async records(@CurrentUser() actor: AuthPayload, @Param('module') moduleKey: string, @Query('page') page = '1') {
    const tenantId = actor.tenantId!;
    const enabled = await this.getEnabledModules(tenantId);
    const mod = enabled.find((m) => m.key === moduleKey && m.collection);
    if (!mod || !mod.collection) throw new NotFoundException('Module is disabled or not found');

    const result = await this.storage.paginate(mod.collection, Number(page) || 1, 20, {
      filter: { tenant_id: tenantId },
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
    const tenantId = actor.tenantId!;
    const enabled = await this.getEnabledModules(tenantId);
    const mod = enabled.find((m) => m.key === moduleKey && m.collection);
    if (!mod || !mod.collection) throw new NotFoundException('Module is disabled or not found');

    const data = { ...body, tenant_id: tenantId };
    if (data.password) data.password = await bcrypt.hash(String(data.password), 10);
    const record = await this.storage.create(mod.collection, data);
    return { message: `${mod.label} created`, record };
  }

  @Patch('records/:module/:id')
  async updateRecord(
    @CurrentUser() actor: AuthPayload,
    @Param('module') moduleKey: string,
    @Param('id') id: string,
    @Body() body: any,
  ) {
    const tenantId = actor.tenantId!;
    const enabled = await this.getEnabledModules(tenantId);
    const mod = enabled.find((m) => m.key === moduleKey && m.collection);
    if (!mod || !mod.collection) throw new NotFoundException('Module is disabled or not found');

    const existing: any = await this.storage.findById(mod.collection, id);
    if (!existing || existing.tenant_id !== tenantId) throw new NotFoundException('Record not found');

    const data = { ...body };
    if (data.password) data.password = await bcrypt.hash(String(data.password), 10);
    const updated = await this.storage.update(mod.collection, id, data);
    return { message: 'Record updated', record: updated };
  }

  @Get('settings')
  async settings(@CurrentUser() actor: AuthPayload) {
    const tenantId = actor.tenantId!;
    const [tenant, banks] = await Promise.all([
      this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, tenantId),
      this.storage.findAll<BankDetailEntity>(COLLECTIONS.BANK_DETAILS, { filter: { tenant_id: tenantId } }),
    ]);
    const safeTenant = tenant ? (({ password, ...t }) => t)(tenant) : null;
    return { tenant: safeTenant, banks };
  }

  @Put('settings/tenant')
  async updateSettings(@CurrentUser() actor: AuthPayload, @Body() body: any) {
    const updated = await this.storage.update<TenantEntity>(COLLECTIONS.TENANTS, actor.tenantId!, {
      name: body.name,
      contact: body.contact,
      address: body.address,
      registration_no: body.registration_no,
    });
    const { password, ...safe } = updated!;
    return { message: 'Colony settings updated', tenant: safe };
  }

  @Post('settings/banks')
  async storeBank(@CurrentUser() actor: AuthPayload, @Body() body: any) {
    const bank = await this.storage.create<BankDetailEntity>(COLLECTIONS.BANK_DETAILS, {
      tenant_id: actor.tenantId!,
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
  async destroyBank(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const bank = await this.storage.findById<BankDetailEntity>(COLLECTIONS.BANK_DETAILS, id);
    if (!bank || bank.tenant_id !== actor.tenantId) throw new NotFoundException('Bank detail not found');
    await this.storage.delete(COLLECTIONS.BANK_DETAILS, id);
    return { message: 'Bank detail deleted' };
  }

  @Get('roles')
  async roles(@CurrentUser() actor: AuthPayload) {
    const tenantId = actor.tenantId!;
    const [roles, users] = await Promise.all([
      this.storage.findAll<RoleEntity>(COLLECTIONS.ROLES, { filter: { tenant_id: tenantId } }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: tenantId } }),
    ]);
    return {
      roles,
      users: users.map(({ password, ...u }) => u),
      availablePermissions: ROLE_PERMISSIONS,
    };
  }
}
