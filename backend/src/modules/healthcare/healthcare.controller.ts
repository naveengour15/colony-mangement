import { Body, Controller, Get, Inject, Post, Query, UseGuards } from '@nestjs/common';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule, RequirePermissions } from '../../common/decorators/auth.decorators';
import { AuthPayload, HealthcareContactEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard, PermissionsGuard } from '../../common/guards/auth.guards';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateHealthcareDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  category!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  phone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;
}

@Controller('healthcare')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard, PermissionsGuard)
@ActorTypes('user')
@RequireModule('healthcare-contacts')
export class HealthcareController {
  constructor(@Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider) {}

  @Get()
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('category') category?: string,
  ) {
    const filter: Record<string, any> = { tenant_id: actor.tenantId };
    if (category) filter.category = category;

    const [contacts, all] = await Promise.all([
      this.storage.findAll<HealthcareContactEntity>(COLLECTIONS.HEALTHCARE_CONTACTS, {
        filter,
        search: q?.trim() ? { fields: ['name', 'phone', 'address', 'category'], term: q.trim() } : undefined,
        sort: [
          { field: 'category', direction: 'asc' },
          { field: 'name', direction: 'asc' },
        ],
      }),
      this.storage.findAll<HealthcareContactEntity>(COLLECTIONS.HEALTHCARE_CONTACTS, {
        filter: { tenant_id: actor.tenantId },
      }),
    ]);

    const grouped: Record<string, HealthcareContactEntity[]> = {};
    for (const c of contacts) {
      if (!grouped[c.category]) grouped[c.category] = [];
      grouped[c.category].push(c);
    }

    const categories = Array.from(new Set(all.map((c) => c.category))).sort();
    return { grouped, categories };
  }

  @Post()
  @RequirePermissions('Manage residents')
  async store(@CurrentUser() actor: AuthPayload, @Body() dto: CreateHealthcareDto) {
    const contact = await this.storage.create<HealthcareContactEntity>(COLLECTIONS.HEALTHCARE_CONTACTS, {
      tenant_id: actor.tenantId!,
      name: dto.name.trim(),
      category: dto.category.trim(),
      phone: dto.phone.trim(),
      address: dto.address?.trim() || null,
    });
    return { message: 'Contact added', contact };
  }
}
