import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import * as bcrypt from 'bcryptjs';
import { Type } from 'class-transformer';
import { IsEmail, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { ActorTypes, CurrentUser } from '../../common/decorators/auth.decorators';
import { AuthPayload, UserEntity } from '../../common/entities';
import { ActorGuard, JwtAuthGuard } from '../../common/guards/auth.guards';
import { AuditLogService } from '../../common/services/audit-log.service';
import { createMulterOptions } from '../../common/utils/upload.util';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

class UpdateProfileDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(150)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  alt_phone?: string;

  @IsOptional()
  @IsString()
  dob?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  members_count?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;
}

class UpdatePasswordDto {
  @IsString()
  @IsNotEmpty()
  current_password!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  @MinLength(8)
  password_confirmation!: string;
}

@Controller('profile')
@UseGuards(JwtAuthGuard, ActorGuard)
@ActorTypes('user')
export class ProfileController {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly audit: AuditLogService,
  ) {}

  @Get()
  async show(@CurrentUser() actor: AuthPayload) {
    const user = await this.storage.findById<UserEntity>(COLLECTIONS.USERS, actor.sub);
    if (!user) throw new BadRequestException('User not found');
    const { password, ...safe } = user;
    return safe;
  }

  @Put()
  @UseInterceptors(FileInterceptor('photo', createMulterOptions('profile-photos')))
  async update(
    @CurrentUser() actor: AuthPayload,
    @Body() dto: UpdateProfileDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const user = await this.storage.findById<UserEntity>(COLLECTIONS.USERS, actor.sub);
    if (!user) throw new BadRequestException('User not found');

    if (dto.email) {
      const conflict = await this.storage.findOne<UserEntity>(COLLECTIONS.USERS, {
        filter: { tenant_id: user.tenant_id, email: dto.email.trim() },
      });
      if (conflict && conflict.id !== user.id) {
        throw new BadRequestException('Email address is already in use');
      }
    }

    const updated = await this.storage.update<UserEntity>(COLLECTIONS.USERS, user.id, {
      name: dto.name.trim(),
      email: dto.email?.trim() || null,
      alt_phone: dto.alt_phone?.trim() || null,
      dob: dto.dob || null,
      members_count: dto.members_count ?? user.members_count,
      address: dto.address?.trim() || null,
      photo_path: file ? `profile-photos/${file.filename}` : user.photo_path,
    });

    await this.audit.log({
      actor,
      action: 'update_profile',
      entity: 'users',
      entityId: user.id,
    });

    const { password, ...safe } = updated!;
    return { message: 'Profile updated successfully', user: safe };
  }

  @Put('password')
  async updatePassword(@CurrentUser() actor: AuthPayload, @Body() dto: UpdatePasswordDto) {
    if (dto.password !== dto.password_confirmation) {
      throw new BadRequestException('Password confirmation does not match');
    }

    const user = await this.storage.findById<UserEntity>(COLLECTIONS.USERS, actor.sub);
    if (!user) throw new BadRequestException('User not found');

    const matches = await bcrypt.compare(dto.current_password, user.password);
    if (!matches) {
      throw new BadRequestException('Current password is incorrect');
    }

    await this.storage.update<UserEntity>(COLLECTIONS.USERS, user.id, {
      password: await bcrypt.hash(dto.password, 10),
    });

    await this.audit.log({
      actor,
      action: 'update_password',
      entity: 'users',
      entityId: user.id,
    });

    return { message: 'Password updated successfully' };
  }
}
