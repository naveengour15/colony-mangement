import {
  Body,
  Controller,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Type } from 'class-transformer';
import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule, RequirePermissions } from '../../common/decorators/auth.decorators';
import {
  AuthPayload,
  EventEntity,
  EventOrganiserEntity,
  EventPaymentEntity,
  EventRsvpEntity,
  UserEntity,
} from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard, PermissionsGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { createMulterOptions } from '../../common/utils/upload.util';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  location?: string;

  @IsString()
  @IsNotEmpty()
  event_date!: string;

  @IsIn(['fixed', 'open'])
  amount_type!: 'fixed' | 'open';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  organiser_name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  organiser_mobile?: string;
}

class SubmitPaymentDto {
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  amount!: number;
}

class RejectPaymentDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}

@Controller()
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard, PermissionsGuard)
@ActorTypes('user')
@RequireModule('events')
export class EventsController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  @Get('events')
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('amount_type') amountType?: string,
    @Query('date_from') dateFrom?: string,
    @Query('date_to') dateTo?: string,
    @Query('page') page = '1',
  ) {
    const filter: Record<string, any> = { tenant_id: actor.tenantId };
    if (amountType) filter.amount_type = amountType;
    if (dateFrom || dateTo) {
      filter.event_date = {
        ...(dateFrom ? { $gte: dateFrom } : {}),
        ...(dateTo ? { $lte: dateTo } : {}),
      };
    }

    const [result, rsvps] = await Promise.all([
      this.storage.paginate<EventEntity>(COLLECTIONS.EVENTS, Number(page) || 1, 10, {
        filter,
        search: q?.trim() ? { fields: ['title', 'location', 'description'], term: q.trim() } : undefined,
        sort: [{ field: 'event_date', direction: 'asc' }],
      }),
      this.storage.findAll<EventRsvpEntity>(COLLECTIONS.EVENT_RSVPS, {
        filter: { tenant_id: actor.tenantId },
      }),
    ]);

    return {
      ...result,
      data: result.data.map((e) => ({
        ...e,
        rsvps_count: rsvps.filter((r) => r.event_id === e.id).length,
      })),
    };
  }

  @Post('events')
  @RequirePermissions('Manage events')
  @UseInterceptors(FileInterceptor('banner', createMulterOptions('event-banners')))
  async store(
    @CurrentUser() actor: AuthPayload,
    @Body() dto: CreateEventDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const event = await this.storage.create<EventEntity>(COLLECTIONS.EVENTS, {
      tenant_id: actor.tenantId!,
      title: dto.title.trim(),
      description: dto.description?.trim() || null,
      location: dto.location?.trim() || null,
      event_date: dto.event_date,
      amount_type: dto.amount_type,
      amount: dto.amount ?? null,
      qr_path: null,
      banner_path: file ? `event-banners/${file.filename}` : null,
      created_by: actor.sub,
    });

    if (dto.organiser_name?.trim()) {
      await this.storage.create<EventOrganiserEntity>(COLLECTIONS.EVENT_ORGANISERS, {
        tenant_id: actor.tenantId!,
        event_id: event.id,
        name: dto.organiser_name.trim(),
        mobile: dto.organiser_mobile?.trim() || '',
      });
    }

    await this.audit.log({ actor, action: 'create_event', entity: 'events', entityId: event.id });
    return { message: 'Event created', event };
  }

  @Get('events/:id')
  async show(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const event = await this.storage.findById<EventEntity>(COLLECTIONS.EVENTS, id);
    if (!event || event.tenant_id !== actor.tenantId) throw new NotFoundException('Event not found');

    const [organisers, payments, rsvps, users] = await Promise.all([
      this.storage.findAll<EventOrganiserEntity>(COLLECTIONS.EVENT_ORGANISERS, { filter: { event_id: id } }),
      this.storage.findAll<EventPaymentEntity>(COLLECTIONS.EVENT_PAYMENTS, {
        filter: { event_id: id },
        sort: [{ field: 'createdAt', direction: 'desc' }],
      }),
      this.storage.findAll<EventRsvpEntity>(COLLECTIONS.EVENT_RSVPS, { filter: { event_id: id } }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: actor.tenantId } }),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const totalCollected = payments
      .filter((p) => p.status === 'approved')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    return {
      ...event,
      organisers,
      rsvps_count: rsvps.length,
      userRsvped: rsvps.some((r) => r.user_id === actor.sub),
      totalCollected,
      payments: payments.map((p) => {
        const u = userMap.get(p.user_id);
        return {
          ...p,
          user: u ? { id: u.id, name: u.name, house_no: u.house_no } : null,
        };
      }),
    };
  }

  @Post('events/:id/rsvp')
  async rsvp(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const event = await this.storage.findById<EventEntity>(COLLECTIONS.EVENTS, id);
    if (!event || event.tenant_id !== actor.tenantId) throw new NotFoundException('Event not found');

    const existing = await this.storage.findOne<EventRsvpEntity>(COLLECTIONS.EVENT_RSVPS, {
      filter: { event_id: id, user_id: actor.sub },
    });
    if (!existing) {
      await this.storage.create<EventRsvpEntity>(COLLECTIONS.EVENT_RSVPS, {
        tenant_id: actor.tenantId!,
        event_id: id,
        user_id: actor.sub,
      });
    }
    return { message: 'RSVP confirmed' };
  }

  @Post('events/:id/pay')
  @UseInterceptors(FileInterceptor('proof', createMulterOptions('payment-proofs')))
  async submitPayment(
    @CurrentUser() actor: AuthPayload,
    @Param('id') id: string,
    @Body() dto: SubmitPaymentDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const event = await this.storage.findById<EventEntity>(COLLECTIONS.EVENTS, id);
    if (!event || event.tenant_id !== actor.tenantId) throw new NotFoundException('Event not found');

    const payment = await this.storage.create<EventPaymentEntity>(COLLECTIONS.EVENT_PAYMENTS, {
      tenant_id: actor.tenantId!,
      event_id: id,
      user_id: actor.sub,
      amount: dto.amount,
      proof_path: file ? `payment-proofs/${file.filename}` : null,
      status: 'pending',
      reject_reason: null,
      paid_at: null,
    });

    return { message: 'Payment submitted for approval', payment };
  }

  @Post('event-payments/:paymentId/approve')
  @RequirePermissions('Manage events')
  async approvePayment(@CurrentUser() actor: AuthPayload, @Param('paymentId') paymentId: string) {
    const payment = await this.storage.findById<EventPaymentEntity>(COLLECTIONS.EVENT_PAYMENTS, paymentId);
    if (!payment || payment.tenant_id !== actor.tenantId) throw new NotFoundException('Payment not found');

    const updated = await this.storage.update<EventPaymentEntity>(COLLECTIONS.EVENT_PAYMENTS, paymentId, {
      status: 'approved',
      paid_at: new Date().toISOString(),
    });
    return { message: 'Payment approved', payment: updated };
  }

  @Post('event-payments/:paymentId/reject')
  @RequirePermissions('Manage events')
  async rejectPayment(
    @CurrentUser() actor: AuthPayload,
    @Param('paymentId') paymentId: string,
    @Body() dto: RejectPaymentDto,
  ) {
    const payment = await this.storage.findById<EventPaymentEntity>(COLLECTIONS.EVENT_PAYMENTS, paymentId);
    if (!payment || payment.tenant_id !== actor.tenantId) throw new NotFoundException('Payment not found');

    const updated = await this.storage.update<EventPaymentEntity>(COLLECTIONS.EVENT_PAYMENTS, paymentId, {
      status: 'rejected',
      reject_reason: dto.reason?.trim() || 'Not verified',
    });
    return { message: 'Payment rejected', payment: updated };
  }
}
