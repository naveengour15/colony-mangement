import {
  BadRequestException,
  Body,
  Controller,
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
import { IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { ActorTypes, CurrentUser, RequireModule, RequirePermissions } from '../../common/decorators/auth.decorators';
import {
  AuthPayload,
  CommunityCommentEntity,
  CommunityPollVoteEntity,
  CommunityPostEntity,
  UserEntity,
} from '../../common/entities';
import { ActorGuard, JwtAuthGuard, ModuleEnabledGuard, PermissionsGuard } from '../../common/guards/auth.guards';
import { createMulterOptions } from '../../common/utils/upload.util';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class UpsertPostDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  content!: string;

  @IsOptional()
  @IsString()
  @MaxLength(191)
  poll_question?: string;

  @IsOptional()
  poll_options?: string[] | string;
}

class CreateCommentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  body!: string;
}

class VoteDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  option_index!: number;
}

@Controller('community')
@UseGuards(JwtAuthGuard, ActorGuard, ModuleEnabledGuard, PermissionsGuard)
@ActorTypes('user')
@RequireModule('community-posts')
export class CommunityController {
  constructor(@Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider) {}

  private parsePollOptions(raw?: string[] | string | null): string[] | null {
    if (!raw) return null;
    const list = Array.isArray(raw) ? raw : String(raw).split('\n');
    const clean = list.map((s) => s.trim()).filter(Boolean);
    return clean.length >= 2 ? clean : null;
  }

  @Get()
  async index(
    @CurrentUser() actor: AuthPayload,
    @Query('q') q?: string,
    @Query('poll') poll?: string,
    @Query('page') page = '1',
  ) {
    const tenantId = actor.tenantId!;
    const [allPosts, users, comments, votes] = await Promise.all([
      this.storage.findAll<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, {
        filter: { tenant_id: tenantId },
        sort: [{ field: 'createdAt', direction: 'desc' }],
      }),
      this.storage.findAll<UserEntity>(COLLECTIONS.USERS, { filter: { tenant_id: tenantId } }),
      this.storage.findAll<CommunityCommentEntity>(COLLECTIONS.COMMUNITY_COMMENTS, {
        filter: { tenant_id: tenantId },
        sort: [{ field: 'createdAt', direction: 'asc' }],
      }),
      this.storage.findAll<CommunityPollVoteEntity>(COLLECTIONS.COMMUNITY_POLL_VOTES, {
        filter: { tenant_id: tenantId },
      }),
    ]);

    const userMap = new Map(users.map((u) => [u.id, u]));
    const term = (q || '').trim().toLowerCase();

    const filtered = allPosts
      .map((post) => {
        const author = post.user_id ? userMap.get(post.user_id) : null;
        const postComments = comments.filter((c) => c.community_post_id === post.id);
        const postVotes = votes.filter((v) => v.community_post_id === post.id);
        const userVote = postVotes.find((v) => v.user_id === actor.sub)?.option_index ?? null;
        return {
          ...post,
          user: author ? { id: author.id, name: author.name, house_no: author.house_no } : null,
          comments: postComments,
          comments_count: postComments.length,
          poll_votes: postVotes,
          poll_votes_count: postVotes.length,
          user_vote: userVote,
        };
      })
      .filter((p) => {
        if (poll === 'yes' && !p.poll_question) return false;
        if (poll === 'no' && p.poll_question) return false;
        if (!term) return true;
        return [p.content, p.poll_question, p.user?.name].some((v) =>
          String(v || '')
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
  @RequirePermissions('Post notices')
  @UseInterceptors(FileInterceptor('image', createMulterOptions('community')))
  async store(
    @CurrentUser() actor: AuthPayload,
    @Body() dto: UpsertPostDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const post = await this.storage.create<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, {
      tenant_id: actor.tenantId!,
      user_id: actor.sub,
      content: dto.content.trim(),
      image_path: file ? `community/${file.filename}` : null,
      likes_count: 0,
      poll_question: dto.poll_question?.trim() || null,
      poll_options: this.parsePollOptions(dto.poll_options),
    });
    return { message: 'Post shared with community', post };
  }

  @Patch(':id')
  @RequirePermissions('Post notices')
  @UseInterceptors(FileInterceptor('image', createMulterOptions('community')))
  async update(
    @CurrentUser() actor: AuthPayload,
    @Param('id') id: string,
    @Body() dto: UpsertPostDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const post = await this.storage.findById<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, id);
    if (!post || post.tenant_id !== actor.tenantId) throw new NotFoundException('Post not found');

    const updated = await this.storage.update<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, id, {
      content: dto.content.trim(),
      poll_question: dto.poll_question?.trim() || null,
      poll_options: this.parsePollOptions(dto.poll_options),
      image_path: file ? `community/${file.filename}` : post.image_path,
    });
    return { message: 'Announcement updated', post: updated };
  }

  @Post(':id/like')
  async like(@CurrentUser() actor: AuthPayload, @Param('id') id: string) {
    const post = await this.storage.findById<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, id);
    if (!post || post.tenant_id !== actor.tenantId) throw new NotFoundException('Post not found');
    const updated = await this.storage.update<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, id, {
      likes_count: Number(post.likes_count || 0) + 1,
    });
    return { message: 'Post liked', likes_count: updated?.likes_count };
  }

  @Post(':id/comments')
  async storeComment(@CurrentUser() actor: AuthPayload, @Param('id') id: string, @Body() dto: CreateCommentDto) {
    const post = await this.storage.findById<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, id);
    if (!post || post.tenant_id !== actor.tenantId) throw new NotFoundException('Post not found');

    const comment = await this.storage.create<CommunityCommentEntity>(COLLECTIONS.COMMUNITY_COMMENTS, {
      tenant_id: actor.tenantId!,
      community_post_id: id,
      user_id: actor.sub,
      author_name: actor.name,
      body: dto.body.trim(),
    });
    return { message: 'Comment added', comment };
  }

  @Post(':id/vote')
  async vote(@CurrentUser() actor: AuthPayload, @Param('id') id: string, @Body() dto: VoteDto) {
    const post = await this.storage.findById<CommunityPostEntity>(COLLECTIONS.COMMUNITY_POSTS, id);
    if (!post || post.tenant_id !== actor.tenantId) throw new NotFoundException('Post not found');
    if (!post.poll_options || dto.option_index >= post.poll_options.length) {
      throw new BadRequestException('Invalid poll option');
    }

    const existing = await this.storage.findOne<CommunityPollVoteEntity>(COLLECTIONS.COMMUNITY_POLL_VOTES, {
      filter: { community_post_id: id, user_id: actor.sub },
    });
    if (existing) {
      await this.storage.update<CommunityPollVoteEntity>(COLLECTIONS.COMMUNITY_POLL_VOTES, existing.id, {
        option_index: dto.option_index,
      });
    } else {
      await this.storage.create<CommunityPollVoteEntity>(COLLECTIONS.COMMUNITY_POLL_VOTES, {
        tenant_id: actor.tenantId!,
        community_post_id: id,
        user_id: actor.sub,
        option_index: dto.option_index,
      });
    }
    return { message: 'Vote recorded' };
  }
}
