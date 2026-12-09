# Authentication & RBAC

## Three Actor Types
1. `user`: Residents, Security, Committee Members, President, Admin. Authenticated via `mobile` + `password` (bcrypt hashed).
2. `tenant_admin`: Colony-level administrator. Authenticated via `tenants.email` + `tenants.password`.
3. `super_admin`: Platform-level administrator. Authenticated via `super_admins.email` + `super_admins.password`.

## Guards
- `JwtAuthGuard`: Verifies JWT, checks user approval (`approved`) and colony status (`is_active`).
- `ActorGuard`: Enforces `@ActorTypes(...)` separation so Residents/Tenants cannot access SuperAdmin routes.
- `PermissionsGuard`: Enforces `@RequirePermissions(...)` (`admin` and `president` bypass granular checks).
- `ModuleEnabledGuard`: Enforces `@RequireModule(...)` against `modules.json` so inactive modules return `404` for that colony.
