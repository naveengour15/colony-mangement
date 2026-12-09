import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule, RequirePermissions } from '../../common/decorators/auth.decorators';
import { AuthPayload, ComplaintEntity, ComplaintMessageEntity, UserEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard, PermissionsGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { createMulterOptions } from '../../common/utils/upload.util';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateComplaintDto {
  @IsIn(['plumbing', 'electrical', 'generator', 'other'])
  category!: 'plumbing' | 'electrical' | 'generator' | 'other';

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}

class UpdateComplaintStatusDto {
  @IsIn(['pending', 'progress', 'resolved'])
  status!: 'pending' | 'progress' | 'resolved';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  admin_remark?: string;
}

class RateComplaintDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  rating_remark?: string;
}

class CreateMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  body!: string;
}

@Controller('complaints')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard, PermissionsGuard)
@ActorTypes('user')
@RequireModule('complaints')
export class ComplaintsController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  @Get()
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('category') category?: string,
    @Query('page') page = '1',
  ) {
    const tenantId = actor.tenantId!;
    const [allComplaints, allUsers, allMessages] = await Promise.all([
      this.storage.findAll<ComplaintEntity>(COLLECTIONS.COMPLAINTS, {
        filter: { tenant_id: tenantId, ...(status ? { status } : {}), ...(category ? { category } : {}) },
        sort: [{ field: 'createdAt', direction: 'desc' }],
      }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: tenantId } }),
      this.storage.findAll<ComplaintMessageEntity>(COLLECTIONS.COMPLAINT_MESSAGES, {
        filter: { tenant_id: tenantId },
        sort: [{ field: 'createdAt', direction: 'asc' }],
      }),
    ]);

    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const term = (q || '').trim().toLowerCase();

    const enriched = allComplaints
      .map((c) => {
        const u = userMap.get(c.user_id);
        return {
          ...c,
          user: u ? { id: u.id, name: u.name, house_no: u.house_no } : null,
          messages: allMessages.filter((m) => m.complaint_id === c.id),
        };
      })
      .filter((c) => {
        if (!term) return true;
        return [c.title, c.description, c.category, c.user?.name, c.user?.house_no].some((v) =>
          String(v || '')
            .toLowerCase()
            .includes(term),
        );
      });

    const safePage = Math.max(1, Number(page) || 1);
    const perPage = 15;
    return {
      data: enriched.slice((safePage - 1) * perPage, safePage * perPage),
      total: enriched.length,
      page: safePage,
      perPage,
      totalPages: Math.max(1, Math.ceil(enriched.length / perPage)),
    };
  }

  @Post()
  @UseInterceptors(FileInterceptor('image', createMulterOptions('complaint-images')))
  async store(
    @CurrentUser() actor: AuthPayload,
    @Body() dto: CreateComplaintDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const created = await this.storage.create<ComplaintEntity>(COLLECTIONS.COMPLAINTS, {
      tenant_id: actor.tenantId!,
      user_id: actor.sub,
      category: dto.category,
      title: dto.title.trim(),
      description: dto.description?.trim() || null,
      status: 'pending',
      assigned_to: null,
      image_path: file ? `complaint-images/${file.filename}` : null,
      admin_remark: null,
      rating: null,
      rating_remark: null,
    });

    await this.audit.log({ actor, action: 'create_complaint', entity: 'complaints', entityId: created.id });
    return { message: 'Complaint registered', complaint: created };
  }

  @Patch(':id/status')
  @RequirePermissions('Manage complaints')
  async updateStatus(
    @CurrentUser() actor: AuthPayload,
    @Param('id') id: string,
    @Body() dto: UpdateComplaintStatusDto,
  ) {
    const complaint = await this.storage.findById<ComplaintEntity>(COLLECTIONS.COMPLAINTS, id);
    if (!complaint || complaint.tenant_id !== actor.tenantId) {
      throw new NotFoundException('Complaint not found');
    }

    const updated = await this.storage.update<ComplaintEntity>(COLLECTIONS.COMPLAINTS, id, {
      status: dto.status,
      admin_remark: dto.admin_remark?.trim() || complaint.admin_remark,
    });

    await this.audit.log({
      actor,
      action: 'update_complaint_status',
      entity: 'complaints',
      entityId: id,
      details: { status: dto.status },
    });

    return { message: 'Status updated', complaint: updated };
  }

  @Post(':id/rating')
  async rate(@CurrentUser() actor: AuthPayload, @Param('id') id: string, @Body() dto: RateComplaintDto) {
    const complaint = await this.storage.findById<ComplaintEntity>(COLLECTIONS.COMPLAINTS, id);
    if (!complaint || complaint.tenant_id !== actor.tenantId) {
      throw new NotFoundException('Complaint not found');
    }
    if (complaint.user_id !== actor.sub) {
      throw new ForbiddenException('Only the complaint creator can rate it');
    }
    if (complaint.status !== 'resolved') {
      throw new BadRequestException('Only resolved complaints can be rated');
    }

    const updated = await this.storage.update<ComplaintEntity>(COLLECTIONS.COMPLAINTS, id, {
      rating: dto.rating,
      rating_remark: dto.rating_remark?.trim() || null,
    });

    return { message: 'Thank you for your feedback!', complaint: updated };
  }

  @Post(':id/messages')
  async storeMessage(
    @CurrentUser() actor: AuthPayload,
    @Param('id') id: string,
    @Body() dto: CreateMessageDto,
  ) {
    const complaint = await this.storage.findById<ComplaintEntity>(COLLECTIONS.COMPLAINTS, id);
    if (!complaint || complaint.tenant_id !== actor.tenantId) {
      throw new NotFoundException('Complaint not found');
    }

    const msg = await this.storage.create<ComplaintMessageEntity>(COLLECTIONS.COMPLAINT_MESSAGES, {
      tenant_id: actor.tenantId!,
      complaint_id: complaint.id,
      user_id: actor.sub,
      author_name: actor.name,
      body: dto.body.trim(),
    });

    return { message: 'Message sent', data: msg };
  }
}
