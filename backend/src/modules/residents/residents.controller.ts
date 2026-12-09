import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Type } from 'class-transformer';
import { IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule, RequirePermissions } from '../../common/decorators/auth.decorators';
import { AuthPayload, RoleEntity, UserEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard, PermissionsGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateResidentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  mobile!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @MinLength(6)
  password!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  house_no!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  block?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  members_count?: number;
}

@Controller('residents')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard, PermissionsGuard)
@ActorTypes('user')
@RequireModule('users')
export class ResidentsController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  @Get()
  @RequirePermissions('View residents')
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('block') block?: string,
    @Query('page') page = '1',
  ) {
    const filter: Record<string, any> = {
      tenant_id: actor.tenantId,
      role: { $in: ['resident', 'president'] },
    };
    if (status) filter.status = status;
    if (block) filter.block = { $contains: block.trim() };

    const result = await this.storage.paginate<UserEntity>(COLLECTIONS.USERS, Number(page) || 1, 15, {
      filter,
      search: q?.trim() ? { fields: ['name', 'house_no', 'mobile', 'block'], term: q.trim() } : undefined,
      sort: [{ field: 'house_no', direction: 'asc' }],
    });

    const [pendingCount, approvedCount] = await Promise.all([
      this.storage.count<UserEntity>(COLLECTIONS.USERS, {
        filter: { tenant_id: actor.tenantId, role: { $in: ['resident', 'president'] }, status: 'pending' },
      }),
      this.storage.count<UserEntity>(COLLECTIONS.USERS, {
        filter: { tenant_id: actor.tenantId, role: { $in: ['resident', 'president'] }, status: 'approved' },
      }),
    ]);

    return {
      ...result,
      data: result.data.map(({ password, ...safe }) => safe),
      pendingCount,
      approvedCount,
    };
  }

  @Post()
  @RequirePermissions('Manage residents')
  async store(@CurrentUser() actor: AuthPayload, @Body() dto: CreateResidentDto) {
    const existing = await this.storage.findOne<UserEntity>(COLLECTIONS.USERS, {
      filter: { tenant_id: actor.tenantId, mobile: dto.mobile.trim() },
    });
    if (existing) {
      throw new ConflictException('A user with this mobile number already exists');
    }

    const residentRole = await this.storage.findOne<RoleEntity>(COLLECTIONS.ROLES, {
      filter: { tenant_id: actor.tenantId, name: 'Resident' },
    });

    const created = await this.storage.create<UserEntity>(COLLECTIONS.USERS, {
      tenant_id: actor.tenantId!,
      name: dto.name.trim(),
      mobile: dto.mobile.trim(),
      email: dto.email?.trim() || null,
      password: await bcrypt.hash(dto.password, 10),
      role: 'resident',
      role_id: residentRole?.id ?? null,
      house_no: dto.house_no.trim(),
      block: dto.block?.trim() || null,
      alt_phone: null,
      dob: null,
      members_count: dto.members_count ?? 1,
      address: null,
      photo_path: null,
      status: 'approved',
      card_no: `SRK-${Date.now().toString().slice(-4)}`,
      member_since: new Date().toISOString().slice(0, 10),
    });

    await this.audit.log({
      actor,
      action: 'create_resident',
      entity: 'users',
      entityId: created.id,
    });

    const { password, ...safe } = created;
    return { message: 'Resident added successfully', resident: safe };
  }

  @Post(':id/approve')
  @RequirePermissions('Manage residents')
  async approve(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const resident = await this.storage.findById<UserEntity>(COLLECTIONS.USERS, id);
    if (!resident || resident.tenant_id !== actor.tenantId) {
      throw new NotFoundException('Resident not found');
    }

    const updated = await this.storage.update<UserEntity>(COLLECTIONS.USERS, id, {
      status: 'approved',
      card_no: resident.card_no || `SRK-${id.slice(0, 4).toUpperCase()}-${new Date().getFullYear().toString().slice(-2)}`,
      member_since: resident.member_since || new Date().toISOString().slice(0, 10),
    });

    await this.audit.log({ actor, action: 'approve_resident', entity: 'users', entityId: id });
    const { password, ...safe } = updated!;
    return { message: `${resident.name} approved as resident`, resident: safe };
  }

  @Post(':id/reject')
  @RequirePermissions('Manage residents')
  async reject(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const resident = await this.storage.findById<UserEntity>(COLLECTIONS.USERS, id);
    if (!resident || resident.tenant_id !== actor.tenantId) {
      throw new NotFoundException('Resident not found');
    }
    if (resident.role === 'president') {
      throw new BadRequestException('Cannot reject president');
    }

    const updated = await this.storage.update<UserEntity>(COLLECTIONS.USERS, id, { status: 'rejected' });
    await this.audit.log({ actor, action: 'reject_resident', entity: 'users', entityId: id });
    const { password, ...safe } = updated!;
    return { message: `${resident.name} registration rejected`, resident: safe };
  }
}
