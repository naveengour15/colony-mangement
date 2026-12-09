import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule } from '../../common/decorators/auth.decorators';
import { AuthPayload, UserEntity, VisitorEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard } from '../../common/guards/auth.guards';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateVisitorDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  visitor_name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  purpose?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  vehicle_no?: string;
}

@Controller('visitors')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard)
@ActorTypes('user')
@RequireModule('visitors')
export class VisitorsController {
  constructor(@Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider) {}

  @Get()
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('date') date?: string,
    @Query('page') page = '1',
  ) {
    const tenantId = actor.tenantId!;
    const canSeeAll = actor.permissions.includes('Manage residents') || actor.role === 'security';

    const [allVisitors, allUsers] = await Promise.all([
      this.storage.findAll<VisitorEntity>(COLLECTIONS.VISITORS, {
        filter: {
          tenant_id: tenantId,
          ...(canSeeAll ? {} : { resident_id: actor.sub }),
          ...(status ? { status } : {}),
        },
        sort: [{ field: 'createdAt', direction: 'desc' }],
      }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: tenantId } }),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const term = (q || '').trim().toLowerCase();

    const filtered = allVisitors
      .map((v) => {
        const res = userMap.get(v.resident_id);
        return {
          ...v,
          resident: res ? { id: res.id, name: res.name, house_no: res.house_no } : null,
        };
      })
      .filter((v) => {
        if (date && !v.createdAt.startsWith(date)) return false;
        if (!term) return true;
        return [v.visitor_name, v.phone, v.vehicle_no, v.purpose, v.resident?.name, v.resident?.house_no].some((f) =>
          String(f || '')
            .toLowerCase()
            .includes(term),
        );
      });

    const safePage = Math.max(1, Number(page) || 1);
    const perPage = 15;
    return {
      data: filtered.slice((safePage - 1) * perPage, safePage * perPage),
      total: filtered.length,
      page: safePage,
      perPage,
      totalPages: Math.max(1, Math.ceil(filtered.length / perPage)),
    };
  }

  @Post()
  async store(@CurrentUser() actor: AuthPayload, @Body() dto: CreateVisitorDto) {
    const visitor = await this.storage.create<VisitorEntity>(COLLECTIONS.VISITORS, {
      tenant_id: actor.tenantId!,
      resident_id: actor.sub,
      visitor_name: dto.visitor_name.trim(),
      phone: dto.phone?.trim() || null,
      purpose: dto.purpose?.trim() || null,
      vehicle_no: dto.vehicle_no?.trim() || null,
      entry_time: null,
      exit_time: null,
      status: 'expected',
    });

    return { message: 'Visitor pass created', visitor };
  }

  @Post(':id/checkin')
  async checkIn(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    if (!actor.permissions.includes('Manage residents') && actor.role !== 'security') {
      throw new ForbiddenException('Only security or admin can check in visitors');
    }
    const visitor = await this.storage.findById<VisitorEntity>(COLLECTIONS.VISITORS, id);
    if (!visitor || visitor.tenant_id !== actor.tenantId) throw new NotFoundException('Visitor not found');

    const updated = await this.storage.update<VisitorEntity>(COLLECTIONS.VISITORS, id, {
      status: 'checked_in',
      entry_time: new Date().toISOString(),
    });
    return { message: `${visitor.visitor_name} checked in`, visitor: updated };
  }

  @Post(':id/checkout')
  async checkOut(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    if (!actor.permissions.includes('Manage residents') && actor.role !== 'security') {
      throw new ForbiddenException('Only security or admin can check out visitors');
    }
    const visitor = await this.storage.findById<VisitorEntity>(COLLECTIONS.VISITORS, id);
    if (!visitor || visitor.tenant_id !== actor.tenantId) throw new NotFoundException('Visitor not found');

    const updated = await this.storage.update<VisitorEntity>(COLLECTIONS.VISITORS, id, {
      status: 'checked_out',
      exit_time: new Date().toISOString(),
    });
    return { message: `${visitor.visitor_name} checked out`, visitor: updated };
  }
}
