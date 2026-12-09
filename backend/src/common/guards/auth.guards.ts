import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  ACTOR_TYPES_KEY,
  MODULE_KEY,
  PERMISSIONS_KEY,
} from '../decorators/auth.decorators';
import { AuthPayload, ModuleEntity, RoleEntity, TenantEntity, UserEntity } from '../entities';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const authHeader: string = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      throw new UnauthorizedException('Authentication token required');
    }

    let decoded: AuthPayload;
    try {
      decoded = await this.jwtService.verifyAsync<AuthPayload>(token, {
        secret: process.env.JWT_SECRET || 'smartcolony-dev-access-secret-2026',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    if (decoded.actorType === 'user') {
      const user = await this.storage.findById<UserEntity>(COLLECTIONS.USERS, decoded.sub);
      if (!user || user.status !== 'approved') {
        throw new ForbiddenException('Your account is pending approval or disabled');
      }
      const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, user.tenant_id);
      if (!tenant || !tenant.is_active) {
        throw new ForbiddenException('Colony is currently inactive');
      }

      let permissions: string[] = [];
      if (user.role === 'admin' || user.role === 'president') {
        permissions = [
          'View residents',
          'Manage residents',
          'Manage bills',
          'Manage complaints',
          'Post notices',
          'Manage events',
          'View reports',
          'Manage roles',
        ];
      } else if (user.role_id) {
        const role = await this.storage.findById<RoleEntity>(COLLECTIONS.ROLES, user.role_id);
        permissions = role?.permissions || [];
      } else {
        const residentRole = await this.storage.findOne<RoleEntity>(COLLECTIONS.ROLES, {
          filter: { tenant_id: user.tenant_id, name: 'Resident' },
        });
        permissions = residentRole?.permissions || ['View residents'];
      }

      req.user = {
        sub: user.id,
        actorType: 'user',
        tenantId: user.tenant_id,
        role: user.role,
        permissions,
        name: user.name,
      } satisfies AuthPayload;
      return true;
    }

    if (decoded.actorType === 'tenant_admin') {
      const tenant = await this.storage.findById<TenantEntity>(COLLECTIONS.TENANTS, decoded.sub);
      if (!tenant || !tenant.is_active) {
        throw new ForbiddenException('Colony admin account inactive');
      }
      req.user = {
        sub: tenant.id,
        actorType: 'tenant_admin',
        tenantId: tenant.id,
        role: 'tenant_admin',
        permissions: ['*'],
        name: tenant.name,
      } satisfies AuthPayload;
      return true;
    }

    if (decoded.actorType === 'super_admin') {
      req.user = decoded;
      return true;
    }

    throw new UnauthorizedException('Unknown actor type');
  }
}

@Injectable()
export class ActorGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<string[]>(ACTOR_TYPES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!allowed || allowed.length === 0) return true;

    const user: AuthPayload = context.switchToHttp().getRequest().user;
    if (!user || !allowed.includes(user.actorType)) {
      throw new ForbiddenException('Access denied for your role');
    }
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const user: AuthPayload = context.switchToHttp().getRequest().user;
    if (!user) throw new UnauthorizedException();
    if (user.actorType === 'super_admin' || user.actorType === 'tenant_admin') return true;
    if (user.role === 'admin' || user.role === 'president') return true;

    const hasAll = required.every((perm) => user.permissions.includes(perm));
    if (!hasAll) {
      throw new ForbiddenException('Missing required permission');
    }
    return true;
  }
}

@Injectable()
export class ModuleEnabledGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const moduleKey = this.reflector.getAllAndOverride<string>(MODULE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!moduleKey) return true;

    const user: AuthPayload = context.switchToHttp().getRequest().user;
    if (!user?.tenantId) return true;

    const mod = await this.storage.findOne<ModuleEntity>(COLLECTIONS.MODULES, {
      filter: { tenant_id: user.tenantId, name: moduleKey },
    });

    if (mod && mod.status !== 'active') {
      throw new NotFoundException(`Module '${moduleKey}' is disabled for this colony`);
    }
    return true;
  }
}
