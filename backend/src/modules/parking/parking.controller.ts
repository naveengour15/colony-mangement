import { Body, Controller, Get, Inject, Post, Query, UseGuards } from '@nestjs/common';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule, RequirePermissions } from '../../common/decorators/auth.decorators';
import { AuthPayload, ParkingSlotEntity, UserEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard, PermissionsGuard } from '../../common/guards/auth.guards';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateParkingDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  slot_no!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  house_no?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  vehicle_no?: string;

  @IsIn(['car', 'bike', 'other'])
  type!: 'car' | 'bike' | 'other';

  @IsOptional()
  @IsString()
  user_id?: string;
}

@Controller('parking')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard, PermissionsGuard)
@ActorTypes('user')
@RequireModule('parking-slots')
export class ParkingController {
  constructor(@Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider) {}

  @Get()
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('type') type?: string,
    @Query('assignment') assignment?: string,
    @Query('page') page = '1',
  ) {
    const tenantId = actor.tenantId!;
    const [slots, users] = await Promise.all([
      this.storage.findAll<ParkingSlotEntity>(COLLECTIONS.PARKING_SLOTS, {
        filter: { tenant_id: tenantId, ...(type ? { type } : {}) },
        sort: [{ field: 'slot_no', direction: 'asc' }],
      }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: tenantId } }),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const term = (q || '').trim().toLowerCase();

    const filtered = slots
      .map((s) => {
        const u = s.user_id ? userMap.get(s.user_id) : null;
        return { ...s, user: u ? { id: u.id, name: u.name, house_no: u.house_no } : null };
      })
      .filter((s) => {
        if (assignment === 'assigned' && !s.user_id) return false;
        if (assignment === 'vacant' && s.user_id) return false;
        if (!term) return true;
        return [s.slot_no, s.house_no, s.vehicle_no, s.user?.name].some((v) =>
          String(v || '')
            .toLowerCase()
            .includes(term),
        );
      });

    const safePage = Math.max(1, Number(page) || 1);
    const perPage = 20;
    return {
      data: filtered.slice((safePage - 1) * perPage, safePage * perPage),
      total: filtered.length,
      page: safePage,
      perPage,
      totalPages: Math.max(1, Math.ceil(filtered.length / perPage)),
      residents: users
        .filter((u) => ['resident', 'president'].includes(u.role) && u.status === 'approved')
        .map(({ password, ...safe }) => safe),
    };
  }

  @Post()
  @RequirePermissions('Manage residents')
  async store(@CurrentUser() actor: AuthPayload, @Body() dto: CreateParkingDto) {
    const slot = await this.storage.create<ParkingSlotEntity>(COLLECTIONS.PARKING_SLOTS, {
      tenant_id: actor.tenantId!,
      slot_no: dto.slot_no.trim(),
      house_no: dto.house_no?.trim() || null,
      vehicle_no: dto.vehicle_no?.trim() || null,
      type: dto.type,
      user_id: dto.user_id || null,
    });
    return { message: 'Parking slot saved', slot };
  }
}
