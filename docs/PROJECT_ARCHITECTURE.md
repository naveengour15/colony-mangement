# Project Architecture

## Monorepo Layout
- `frontend/`: Next.js App Router (TypeScript), centralized API client (`src/lib/api.ts`), Auth context (`src/lib/auth-context.tsx`), mobile-first resident shell (`AppShell`), and SuperAdmin/TenantAdmin shell (`SuperAdminShell`).
- `backend/`: NestJS modular REST API (`src/modules/*`), global guards (`JwtAuthGuard`, `ActorGuard`, `PermissionsGuard`, `ModuleEnabledGuard`), global `AuditLogService`, and dual storage layer (`src/storage/*`).
- `storage/json/`: One JSON file per entity/table with atomic writes, per-collection async lock queues, and automatic `.bak.json` backups.

## Storage Abstraction Layer
All NestJS modules inject `STORAGE_PROVIDER` (`IStorageProvider`). Business logic never touches `fs` or `MongoClient` directly.
Switching between `JsonStorageProvider` and `MongoStorageProvider` is controlled solely by `STORAGE_TYPE=json|mongodb`.
