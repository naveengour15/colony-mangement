import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule } from '../../common/decorators/auth.decorators';
import { AuthPayload, SmartUtilityEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class UpsertSmartUtilityDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  label!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  status!: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

@Controller('smart')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard)
@ActorTypes('user')
@RequireModule('smart-city')
export class SmartController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  private canManage(actor: AuthPayload): boolean {
    return actor.role === 'admin' || actor.role === 'president';
  }

  @Get()
  async index(@CurrentUser() actor: AuthPayload) {
    const tenantId = actor.tenantId!;
    let utilities = await this.storage.findAll<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, {
      filter: { tenant_id: tenantId },
      sort: [{ field: 'sort_order', direction: 'asc' }],
    });

    if (utilities.length === 0) {
      const defaults = [
        { label: 'Water Supply', status: 'Normal — next refill 6 AM tomorrow', is_active: true, sort_order: 1 },
        { label: 'Power Backup', status: 'Generator fuel at 82%', is_active: true, sort_order: 2 },
        { label: 'Street Lighting', status: 'All zones operational', is_active: true, sort_order: 3 },
        { label: 'Waste Collection', status: 'Scheduled — 7:30 AM daily', is_active: true, sort_order: 4 },
        { label: 'CCTV Network', status: '48 / 48 cameras online', is_active: true, sort_order: 5 },
        { label: 'Gate Access', status: 'Biometric + QR active', is_active: true, sort_order: 6 },
      ];
      for (const d of defaults) {
        await this.storage.create<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, {
          tenant_id: tenantId,
          ...d,
          updated_by: null,
        });
      }
      utilities = await this.storage.findAll<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, {
        filter: { tenant_id: tenantId },
        sort: [{ field: 'sort_order', direction: 'asc' }],
      });
    }

    return { utilities, canManage: this.canManage(actor) };
  }

  @Post()
  async store(@CurrentUser() actor: AuthPayload, @Body() dto: UpsertSmartUtilityDto) {
    if (!this.canManage(actor)) throw new ForbiddenException('Only President or Admin can add utilities');
    const existing = await this.storage.findAll<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, {
      filter: { tenant_id: actor.tenantId },
    });
    const maxOrder = existing.reduce((m, u) => Math.max(m, u.sort_order || 0), 0);

    const utility = await this.storage.create<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, {
      tenant_id: actor.tenantId!,
      label: dto.label.trim(),
      status: dto.status.trim(),
      is_active: dto.is_active ?? true,
      sort_order: maxOrder + 1,
      updated_by: actor.sub,
    });
    await this.audit.log({ actor, action: 'create_smart_utility', entity: 'smart_utilities', entityId: utility.id });
    return { message: 'Smart utility node added', utility };
  }

  @Put(':id')
  async update(@CurrentUser() actor: AuthPayload, @Param('id') id: string, @Body() dto: UpsertSmartUtilityDto) {
    if (!this.canManage(actor)) throw new ForbiddenException('Only President or Admin can update utilities');
    const utility = await this.storage.findById<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, id);
    if (!utility || utility.tenant_id !== actor.tenantId) throw new NotFoundException('Utility not found');

    const updated = await this.storage.update<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, id, {
      label: dto.label.trim(),
      status: dto.status.trim(),
      is_active: dto.is_active ?? utility.is_active,
      updated_by: actor.sub,
    });
    await this.audit.log({ actor, action: 'update_smart_utility', entity: 'smart_utilities', entityId: id });
    return { message: `${updated?.label} updated`, utility: updated };
  }

  @Post(':id/toggle')
  async toggle(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    if (!this.canManage(actor)) throw new ForbiddenException('Only President or Admin can toggle utilities');
    const utility = await this.storage.findById<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, id);
    if (!utility || utility.tenant_id !== actor.tenantId) throw new NotFoundException('Utility not found');

    const updated = await this.storage.update<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, id, {
      is_active: !utility.is_active,
      updated_by: actor.sub,
    });
    await this.audit.log({
      actor,
      action: 'toggle_smart_utility',
      entity: 'smart_utilities',
      entityId: id,
      details: { is_active: updated?.is_active },
    });
    return { message: `${utility.label} turned ${updated?.is_active ? 'ON' : 'OFF'}`, utility: updated };
  }

  @Delete(':id')
  async destroy(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    if (!this.canManage(actor)) throw new ForbiddenException('Only President or Admin can remove utilities');
    const utility = await this.storage.findById<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, id);
    if (!utility || utility.tenant_id !== actor.tenantId) throw new NotFoundException('Utility not found');

    await this.storage.delete(COLLECTIONS.SMART_UTILITIES, id);
    return { message: `${utility.label} removed` };
  }
}
