import { Body, Controller, Get, Inject, Post, Query, UseGuards } from '@nestjs/common';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule } from '../../common/decorators/auth.decorators';
import { AuthPayload, ServiceProviderEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard } from '../../common/guards/auth.guards';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateServiceDto {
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
}

@Controller('services')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard)
@ActorTypes('user')
@RequireModule('service-providers')
export class ServicesController {
  constructor(@Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider) {}

  @Get()
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('verified') verified?: string,
    @Query('page') page = '1',
  ) {
    const filter: Record<string, any> = { tenant_id: actor.tenantId };
    if (category) filter.category = category;
    if (verified === '1' || verified === '0') filter.verified = verified === '1';

    const [result, all] = await Promise.all([
      this.storage.paginate<ServiceProviderEntity>(COLLECTIONS.SERVICE_PROVIDERS, Number(page) || 1, 20, {
        filter,
        search: q?.trim() ? { fields: ['name', 'phone', 'category'], term: q.trim() } : undefined,
        sort: [{ field: 'rating', direction: 'desc' }],
      }),
      this.storage.findAll<ServiceProviderEntity>(COLLECTIONS.SERVICE_PROVIDERS, {
        filter: { tenant_id: actor.tenantId },
      }),
    ]);

    const categories = Array.from(new Set(all.map((p) => p.category))).sort();
    return { ...result, categories };
  }

  @Post()
  async store(@CurrentUser() actor: AuthPayload, @Body() dto: CreateServiceDto) {
    const provider = await this.storage.create<ServiceProviderEntity>(COLLECTIONS.SERVICE_PROVIDERS, {
      tenant_id: actor.tenantId!,
      name: dto.name.trim(),
      category: dto.category.trim(),
      phone: dto.phone.trim(),
      rating: 0,
      verified: actor.permissions.includes('Manage residents'),
      added_by: actor.sub,
    });
    return { message: 'Service provider added', provider };
  }
}
