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
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule } from '../../common/decorators/auth.decorators';
import { AuthPayload, JobPostEntity, UserEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class CreateJobDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsIn(['job', 'service'])
  type!: 'job' | 'service';

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  contact!: string;
}

@Controller('jobs')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard)
@ActorTypes('user')
@RequireModule('job-posts')
export class JobsController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  private canClose(job: JobPostEntity, actor: AuthPayload): boolean {
    return job.posted_by === actor.sub || actor.role === 'president' || actor.role === 'admin';
  }

  @Get()
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('type') type?: string,
    @Query('page') page = '1',
  ) {
    const tenantId = actor.tenantId!;
    const [allJobs, users] = await Promise.all([
      this.storage.findAll<JobPostEntity>(COLLECTIONS.JOB_POSTS, {
        filter: { tenant_id: tenantId, ...(type ? { type } : {}) },
        sort: [{ field: 'createdAt', direction: 'desc' }],
      }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: tenantId } }),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const term = (q || '').trim().toLowerCase();

    const sorted = allJobs
      .map((j) => ({
        ...j,
        poster: j.posted_by && userMap.has(j.posted_by) ? { id: j.posted_by, name: userMap.get(j.posted_by)!.name } : null,
        closed_by_name: j.closed_by && userMap.has(j.closed_by) ? userMap.get(j.closed_by)!.name : null,
        can_close: j.status !== 'closed' && this.canClose(j, actor),
      }))
      .filter((j) => {
        if (!term) return true;
        return [j.title, j.description, j.contact, j.poster?.name].some((v) =>
          String(v || '')
            .toLowerCase()
            .includes(term),
        );
      })
      .sort((a, b) => {
        if (a.status === 'open' && b.status !== 'open') return -1;
        if (a.status !== 'open' && b.status === 'open') return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });

    const safePage = Math.max(1, Number(page) || 1);
    const perPage = 15;
    return {
      data: sorted.slice((safePage - 1) * perPage, safePage * perPage),
      total: sorted.length,
      page: safePage,
      perPage,
      totalPages: Math.max(1, Math.ceil(sorted.length / perPage)),
    };
  }

  @Post()
  async store(@CurrentUser() actor: AuthPayload, @Body() dto: CreateJobDto) {
    const job = await this.storage.create<JobPostEntity>(COLLECTIONS.JOB_POSTS, {
      tenant_id: actor.tenantId!,
      posted_by: actor.sub,
      title: dto.title.trim(),
      description: dto.description?.trim() || null,
      type: dto.type,
      contact: dto.contact.trim(),
      status: 'open',
      closed_at: null,
      closed_by: null,
    });
    return { message: 'Posted to job portal', job };
  }

  @Post(':id/close')
  async close(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const job = await this.storage.findById<JobPostEntity>(COLLECTIONS.JOB_POSTS, id);
    if (!job || job.tenant_id !== actor.tenantId) throw new NotFoundException('Job not found');
    if (!this.canClose(job, actor)) {
      throw new ForbiddenException('Only the creator or President can close this job');
    }
    if (job.status === 'closed') {
      return { message: 'Job is already closed', job };
    }

    const updated = await this.storage.update<JobPostEntity>(COLLECTIONS.JOB_POSTS, id, {
      status: 'closed',
      closed_at: new Date().toISOString(),
      closed_by: actor.sub,
    });

    await this.audit.log({ actor, action: 'close_job', entity: 'job_posts', entityId: id });
    return { message: 'Job closed successfully', job: updated };
  }
}
