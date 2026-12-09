import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule, RequirePermissions } from '../../common/decorators/auth.decorators';
import { AuthPayload, NoticeEntity, UserEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard, PermissionsGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateNoticeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  body!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  tag!: string;
}

@Controller('notices')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard, PermissionsGuard)
@ActorTypes('user')
@RequireModule('notices')
export class NoticesController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  @Get()
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('tag') tag?: string,
    @Query('page') page = '1',
  ) {
    const tenantId = actor.tenantId!;
    const [result, allNotices, users] = await Promise.all([
      this.storage.paginate<NoticeEntity>(COLLECTIONS.NOTICES, Number(page) || 1, 15, {
        filter: { tenant_id: tenantId, ...(tag ? { tag } : {}) },
        search: q?.trim() ? { fields: ['title', 'body', 'tag'], term: q.trim() } : undefined,
        sort: [{ field: 'createdAt', direction: 'desc' }],
      }),
      this.storage.findAll<NoticeEntity>(COLLECTIONS.NOTICES, { filter: { tenant_id: tenantId } }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: tenantId } }),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const tags = Array.from(new Set(allNotices.map((n) => n.tag))).sort();

    return {
      ...result,
      data: result.data.map((n) => ({
        ...n,
        poster: n.posted_by && userMap.has(n.posted_by) ? { id: n.posted_by, name: userMap.get(n.posted_by)!.name } : null,
      })),
      tags,
    };
  }

  @Post()
  @RequirePermissions('Post notices')
  async store(@CurrentUser() actor: AuthPayload, @Body() dto: CreateNoticeDto) {
    const notice = await this.storage.create<NoticeEntity>(COLLECTIONS.NOTICES, {
      tenant_id: actor.tenantId!,
      title: dto.title.trim(),
      body: dto.body.trim(),
      tag: dto.tag.trim(),
      posted_by: actor.sub,
    });

    await this.audit.log({ actor, action: 'create_notice', entity: 'notices', entityId: notice.id });
    return { message: 'Notice published', notice };
  }

  @Delete(':id')
  @RequirePermissions('Post notices')
  async destroy(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const notice = await this.storage.findById<NoticeEntity>(COLLECTIONS.NOTICES, id);
    if (!notice || notice.tenant_id !== actor.tenantId) throw new NotFoundException('Notice not found');

    await this.storage.delete(COLLECTIONS.NOTICES, id);
    await this.audit.log({ actor, action: 'delete_notice', entity: 'notices', entityId: id });
    return { message: 'Notice removed' };
  }
}
