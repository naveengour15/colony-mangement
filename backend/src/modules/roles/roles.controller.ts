import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ArrayMinSize, IsArray, IsIn, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule, RequirePermissions } from '../../common/decorators/auth.decorators';
import { AuthPayload, ROLE_PERMISSIONS, RoleEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard, PermissionsGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateRoleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsIn([...ROLE_PERMISSIONS], { each: true })
  permissions!: string[];
}

class UpdateRoleDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsIn([...ROLE_PERMISSIONS], { each: true })
  permissions!: string[];
}

@Controller('roles')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard, PermissionsGuard)
@ActorTypes('user')
@RequireModule('roles')
@RequirePermissions('Manage roles')
export class RolesController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  @Get()
  async index(@CurrentUser() actor: AuthPayload, @Query('q') q?: string, @Query('page') page = '1') {
    const result = await this.storage.paginate<RoleEntity>(COLLECTIONS.ROLES, Number(page) || 1, 15, {
      filter: { tenant_id: actor.tenantId },
      search: q?.trim() ? { fields: ['name'], term: q.trim() } : undefined,
      sort: [{ field: 'name', direction: 'asc' }],
    });

    return {
      ...result,
      availablePermissions: ROLE_PERMISSIONS,
    };
  }

  @Post()
  async store(@CurrentUser() actor: AuthPayload, @Body() dto: CreateRoleDto) {
    if (dto.name.trim().toLowerCase() === 'resident') {
      throw new BadRequestException('Resident is the built-in base permission role and cannot be replaced.');
    }

    const role = await this.storage.create<RoleEntity>(COLLECTIONS.ROLES, {
      tenant_id: actor.tenantId!,
      name: dto.name.trim(),
      color: dto.color,
      permissions: dto.permissions,
    });

    await this.audit.log({ actor, action: 'create_role', entity: 'roles', entityId: role.id });
    return { message: 'Role created successfully', role };
  }

  @Put(':id')
  async update(@CurrentUser() actor: AuthPayload, @Param('id') id: string, @Body() dto: UpdateRoleDto) {
    const role = await this.storage.findById<RoleEntity>(COLLECTIONS.ROLES, id);
    if (!role || role.tenant_id !== actor.tenantId) {
      throw new NotFoundException('Role not found');
    }

    const updated = await this.storage.update<RoleEntity>(COLLECTIONS.ROLES, id, {
      permissions: dto.permissions,
    });

    await this.audit.log({ actor, action: 'update_role', entity: 'roles', entityId: id });
    return { message: 'Role permissions updated', role: updated };
  }
}
