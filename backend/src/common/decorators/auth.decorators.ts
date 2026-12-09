import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { AuthPayload } from '../entities';

export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthPayload => {
  const request = ctx.switchToHttp().getRequest();
  return request.user;
});

export const ACTOR_TYPES_KEY = 'actor_types';
export const ActorTypes = (...types: ('user' | 'tenant_admin' | 'super_admin')[]) =>
  SetMetadata(ACTOR_TYPES_KEY, types);

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);

export const MODULE_KEY = 'module_key';
export const RequireModule = (moduleKey: string) => SetMetadata(MODULE_KEY, moduleKey);
