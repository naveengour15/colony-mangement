import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import {
  AuthPayload,
  ModuleEntity,
  RoleEntity,
  ROLE_PERMISSIONS,
  SuperAdminEntity,
  TenantEntity,
  UserEntity,
} from '../../common/entities';
import { AuditLogService } from '../../common/services/audit-log.service';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';
import { EmailLoginDto, RegisterResidentDto, UserLoginDto } from './auth.dto';

@Injectable()
export class AuthService {
  constructor(
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
    private readonly jwtService: JwtService,
    private readonly audit: AuditLogService,
  ) {}

  private sanitizeUser(user: UserEntity) {
    const { password, ...safe } = user;
    return safe;
  }

  private async resolveTenant(slug?: string): Promise<TenantEntity> {
    if (slug) {
      const bySlug = await this.storage.findOne<TenantEntity>(COLLECTIONS.TENANTS, { filter: { slug } });
      if (!bySlug) throw new BadRequestException('Colony not found');
      return bySlug;
    }
    const tenants = await this.storage.findAll<TenantEntity>(COLLECTIONS.TENANTS, {
      sort: [{ field: 'createdAt', direction: 'asc' }],
    });
    if (!tenants[0]) throw new BadRequestException('No colony configured yet');
    return tenants[0];
  }

  private async signTokens(payload: AuthPayload) {
    const accessSecret = process.env.JWT_SECRET || 'smartcolony-dev-access-secret-2026';
    const refreshSecret = process.env.JWT_REFRESH_SECRET || 'smartcolony-dev-refresh-secret-2026';

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: accessSecret,
      expiresIn: (process.env.JWT_EXPIRES_IN || '1d') as any,
    });
    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: refreshSecret,
      expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as any,
    });
    return { accessToken, refreshToken };
  }

  async getEnabledModules(tenantId: string | null): Promise<string[]> {
    if (!tenantId) return [];
    const entries = await this.storage.findAll<ModuleEntity>(COLLECTIONS.MODULES, {
      filter: { tenant_id: tenantId, status: 'active' },
    });
    return entries.map((e) => e.name);
  }

  async loginUser(dto: UserLoginDto) {
    const tenant = await this.resolveTenant(dto.tenantSlug);
    if (!tenant.is_active) {
      throw new ForbiddenException('This colony is currently inactive');
    }

    const user = await this.storage.findOne<UserEntity>(COLLECTIONS.USERS, {
      filter: { tenant_id: tenant.id, mobile: dto.mobile.trim() },
    });

    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('Invalid mobile number or password');
    }

    if (user.status !== 'approved') {
      throw new ForbiddenException(
        user.status === 'pending'
          ? 'Your registration is pending approval by the colony admin'
          : 'Your registration was rejected',
      );
    }

    let permissions: string[] = [];
    if (user.role === 'admin' || user.role === 'president') {
      permissions = [...ROLE_PERMISSIONS];
    } else if (user.role_id) {
      const role = await this.storage.findById<RoleEntity>(COLLECTIONS.ROLES, user.role_id);
      permissions = role?.permissions || [];
    } else {
      const residentRole = await this.storage.findOne<RoleEntity>(COLLECTIONS.ROLES, {
        filter: { tenant_id: tenant.id, name: 'Resident' },
      });
      permissions = residentRole?.permissions || ['View residents'];
    }

    const payload: AuthPayload = {
      sub: user.id,
      actorType: 'user',
      tenantId: tenant.id,
      role: user.role,
      permissions,
      name: user.name,
    };

    const tokens = await this.signTokens(payload);
    const enabledModules = await this.getEnabledModules(tenant.id);

    await this.audit.log({
      actor: payload,
      action: 'login',
      entity: 'users',
      entityId: user.id,
    });

    return {
      ...tokens,
      actorType: 'user',
      user: {
        ...this.sanitizeUser(user),
        permissions,
        tenant: { id: tenant.id, name: tenant.name, slug: tenant.slug, logo: tenant.logo },
        enabledModules,
      },
    };
  }

  async registerResident(dto: RegisterResidentDto) {
    const tenant = await this.resolveTenant(dto.tenantSlug);
    if (!tenant.is_active) {
      throw new ForbiddenException('This colony is currently inactive');
    }

    const existing = await this.storage.findOne<UserEntity>(COLLECTIONS.USERS, {
      filter: { tenant_id: tenant.id, mobile: dto.mobile.trim() },
    });
    if (existing) {
      throw new ConflictException('A resident with this mobile number already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const residentRole = await this.storage.findOne<RoleEntity>(COLLECTIONS.ROLES, {
      filter: { tenant_id: tenant.id, name: 'Resident' },
    });

    const user = await this.storage.create<UserEntity>(COLLECTIONS.USERS, {
      tenant_id: tenant.id,
      name: dto.name.trim(),
      mobile: dto.mobile.trim(),
      email: dto.email?.trim() || null,
      password: passwordHash,
      role: 'resident',
      role_id: residentRole?.id ?? null,
      house_no: dto.house_no.trim(),
      block: dto.block?.trim() || null,
      alt_phone: null,
      dob: null,
      members_count: dto.members_count ?? 1,
      address: null,
      photo_path: null,
      status: 'pending',
      card_no: null,
      member_since: null,
    });

    await this.audit.log({
      tenantId: tenant.id,
      action: 'register',
      entity: 'users',
      entityId: user.id,
      details: { mobile: user.mobile, house_no: user.house_no },
    });

    return {
      message: 'Registration submitted! Your account is pending approval by the colony admin.',
      user: this.sanitizeUser(user),
    };
  }

  async loginTenantAdmin(dto: EmailLoginDto) {
    const tenant = await this.storage.findOne<TenantEntity>(COLLECTIONS.TENANTS, {
      filter: { email: dto.email.trim().toLowerCase() },
    });

    if (!tenant || !tenant.password || !(await bcrypt.compare(dto.password, tenant.password))) {
      throw new UnauthorizedException('Invalid colony admin credentials');
    }
    if (!tenant.is_active) {
      throw new ForbiddenException('This colony is currently inactive');
    }

    const payload: AuthPayload = {
      sub: tenant.id,
      actorType: 'tenant_admin',
      tenantId: tenant.id,
      role: 'tenant_admin',
      permissions: ['*'],
      name: tenant.name,
    };

    const tokens = await this.signTokens(payload);
    await this.audit.log({
      actor: payload,
      action: 'login',
      entity: 'tenants',
      entityId: tenant.id,
    });

    const { password, ...safeTenant } = tenant;
    return {
      ...tokens,
      actorType: 'tenant_admin',
      tenant: safeTenant,
    };
  }

  async loginSuperAdmin(dto: EmailLoginDto) {
    const admin = await this.storage.findOne<SuperAdminEntity>(COLLECTIONS.SUPER_ADMINS, {
      filter: { email: dto.email.trim().toLowerCase() },
    });

    if (!admin || !(await bcrypt.compare(dto.password, admin.password))) {
      throw new UnauthorizedException('Invalid SuperAdmin credentials');
    }
    if (!admin.is_active) {
      throw new ForbiddenException('SuperAdmin account is inactive');
    }

    const payload: AuthPayload = {
      sub: admin.id,
      actorType: 'super_admin',
      tenantId: admin.tenant_id,
      role: 'super_admin',
      permissions: ['*'],
      name: admin.name,
    };

    const tokens = await this.signTokens(payload);
    await this.audit.log({
      actor: payload,
      action: 'login',
      entity: 'super_admins',
      entityId: admin.id,
    });

    const { password, ...safeAdmin } = admin;
    return {
      ...tokens,
      actorType: 'super_admin',
      superAdmin: safeAdmin,
    };
  }

  async refresh(refreshToken: string) {
    try {
      const decoded = await this.jwtService.verifyAsync<AuthPayload>(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET || 'smartcolony-dev-refresh-secret-2026',
      });
      const cleanPayload: AuthPayload = {
        sub: decoded.sub,
        actorType: decoded.actorType,
        tenantId: decoded.tenantId,
        role: decoded.role,
        permissions: decoded.permissions,
        name: decoded.name,
      };
      return this.signTokens(cleanPayload);
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  async me(actor: AuthPayload) {
    if (actor.actorType === 'user') {
      const user = await this.storage.findById<UserEntity>(COLLECTIONS.USERS, actor.sub);
      if (!user) throw new UnauthorizedException();
      const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, user.tenant_id);
      const enabledModules = await this.getEnabledModules(user.tenant_id);
      return {
        actorType: 'user',
        user: {
          ...this.sanitizeUser(user),
          permissions: actor.permissions,
          tenant: tenant ? { id: tenant.id, name: tenant.name, slug: tenant.slug, logo: tenant.logo } : null,
          enabledModules,
        },
      };
    }

    if (actor.actorType === 'tenant_admin') {
      const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, actor.sub);
      if (!tenant) throw new UnauthorizedException();
      const { password, ...safeTenant } = tenant;
      const enabledModules = await this.getEnabledModules(tenant.id);
      return {
        actorType: 'tenant_admin',
        tenant: safeTenant,
        enabledModules,
      };
    }

    const admin = await this.storage.findById<SuperAdminEntity>(COLLECTIONS.SUPER_ADMINS, actor.sub);
    if (!admin) throw new UnauthorizedException();
    const { password, ...safeAdmin } = admin;
    return {
      actorType: 'super_admin',
      superAdmin: safeAdmin,
    };
  }
}
