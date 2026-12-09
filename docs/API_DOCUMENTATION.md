# API Documentation

Base URL: `http://localhost:4000/api` (Bearer JWT in `Authorization` header).

## Authentication
- `POST /api/auth/login` — Resident/President/Security login (`mobile`, `password`)
- `POST /api/auth/register` — Resident registration (`pending` approval)
- `POST /api/auth/refresh` — Refresh access token
- `GET /api/auth/me` — Current actor profile + permissions + `enabledModules`
- `POST /api/tenant-admin/auth/login` — Colony Admin login (`email`, `password`)
- `POST /api/super-admin/auth/login` — SuperAdmin login (`email`, `password`)

## Resident & Colony Modules (Module-Gated)
- `GET /api/dashboard` — Stats, Quick Services, Notices/Announcements/Events scrollers, Member QR
- `GET/PUT /api/profile`, `PUT /api/profile/password`
- `GET/POST /api/residents`, `POST /api/residents/:id/approve`, `POST /api/residents/:id/reject`
- `GET/POST /api/maintenance`, `POST /api/maintenance/default-amount`, `POST /api/maintenance/pay-resident`, `POST /api/maintenance/:id/pay`, `DELETE /api/maintenance/:id`, `POST /api/maintenance/bulk-delete`, `POST /api/maintenance/:id/restore`, `POST /api/maintenance/bulk-restore`
- `GET/POST/PUT/DELETE /api/expenses`
- `GET/POST /api/complaints`, `PATCH /api/complaints/:id/status`, `POST /api/complaints/:id/rating`, `POST /api/complaints/:id/messages`
- `GET/POST /api/visitors`, `POST /api/visitors/:id/checkin`, `POST /api/visitors/:id/checkout`
- `GET/POST/DELETE /api/notices`
- `GET/POST /api/events`, `GET /api/events/:id`, `POST /api/events/:id/rsvp`, `POST /api/events/:id/pay`, `POST /api/event-payments/:id/approve`, `POST /api/event-payments/:id/reject`
- `GET/POST /api/parking`
- `GET/POST /api/services`
- `GET/POST/PATCH /api/community`, `POST /api/community/:id/like`, `POST /api/community/:id/comments`, `POST /api/community/:id/vote`
- `GET/POST /api/healthcare`
- `GET/POST /api/jobs`, `POST /api/jobs/:id/close`
- `GET/POST/PUT/DELETE /api/smart`, `POST /api/smart/:id/toggle`
- `GET /api/reports`
- `GET/POST/PUT /api/roles`

## SuperAdmin & TenantAdmin
- `GET /api/super-admin/dashboard`, `POST/PATCH /api/super-admin/tenants`, `PATCH /api/super-admin/tenants/:id/status`
- `GET/POST/PUT /api/super-admin/modules`
- `GET /api/super-admin/audit-logs`
- `GET/POST/PATCH/DELETE /api/super-admin/records/:module`
- `GET/POST/PATCH /api/super-admin/roles`, `POST /api/super-admin/roles/assign`
- `GET/PUT /api/super-admin/settings`, `POST/DELETE /api/super-admin/settings/banks`
- `GET/POST/PATCH /api/super-admin/colonies/:tenantId/operations`
- `GET/POST/PATCH /api/tenant-admin/*`
