# SmartColony — Complete Project & Schema Inventory (Phase 1 & Phase 2)

Source of truth analyzed: `d:\wampserver\www\smartcolony` (Laravel 12 / Blade / MySQL).
Target monorepo: `d:\wampserver\www\smartcolony-next` (Next.js App Router + NestJS + TypeScript + JSON/MongoDB dual storage).

---

## 1. User Roles, Guards & RBAC System

### Authentication Guards
1. **Resident / Colony User (`web` guard)**:
   - Login via `mobile` + `password` (`POST /login`), Registration (`POST /register`, creates `status = 'pending'`).
   - Middleware: `auth`, `approved` (`status === 'approved'`), `tenant.active` (`tenant.is_active === true`).
   - Base roles (`users.role`): `admin`, `president`, `resident`, `security`.
   - Custom roles (`roles` table via `users.role_id`): overrides/extends permissions via `Role::PERMISSIONS`.
   - `isAdmin()`: `role` in `['admin', 'president']` (bypasses permission checks).
   - 8 Granular Permissions (`Role::PERMISSIONS`):
     1. `View residents`
     2. `Manage residents`
     3. `Manage bills`
     4. `Manage complaints`
     5. `Post notices`
     6. `Manage events`
     7. `View reports`
     8. `Manage roles`
2. **Tenant Admin (`tenant` guard)**:
   - Login via `tenants.email` + `tenants.password` (`POST /tenant-admin/login`, throttled 6/min).
   - Middleware: `tenant.admin`, `tenant.admin.context`.
   - Manages colony settings, bank details, colony records (for active modules only), and roles.
3. **SuperAdmin (`superadmin` guard)**:
   - Login via `super_admin.email` + `super_admin.password` (`POST /super-admin/login`, throttled 6/min).
   - Manages all colonies/tenants, tenant status (active/inactive), module enablement per colony (`/super-admin/modules`), colony operations (`/super-admin/colonies/{tenant}/operations`), records CRUD across colonies, roles, settings, and bank details.

---

## 2. Database Entities & JSON Files (`storage/json/`)

Every domain table maps 1:1 to a dedicated JSON file in `storage/json/`:

| # | MySQL Table | JSON File | Key Relationships |
|---|-------------|-----------|-------------------|
| 1 | `super_admin` | `super_admins.json` | Optional `tenant_id` |
| 2 | `tenants` | `tenants.json` | Root colony entity (includes maintenance defaults, settings, credentials) |
| 3 | `roles` | `roles.json` | `tenant_id -> tenants.id`, `permissions` JSON array |
| 4 | `users` | `users.json` | `tenant_id -> tenants.id`, `role_id -> roles.id` |
| 5 | `modules` | `modules.json` | `tenant_id -> tenants.id`, `name`, `status` (`active`/`inactive`) |
| 6 | `bank_details` | `bank_details.json` | `tenant_id -> tenants.id` |
| 7 | `maintenance_bills` | `maintenance_bills.json` | `tenant_id`, `user_id -> users.id`, supports `deletedAt` (soft delete) |
| 8 | `expenses` | `expenses.json` | `tenant_id`, `created_by -> users.id`, `items_detail` JSON array |
| 9 | `complaints` | `complaints.json` | `tenant_id`, `user_id -> users.id`, `status`, `rating`, `admin_remark` |
| 10 | `complaint_messages` | `complaint_messages.json` | `tenant_id`, `complaint_id -> complaints.id`, `user_id -> users.id` |
| 11 | `visitors` | `visitors.json` | `tenant_id`, `resident_id -> users.id` |
| 12 | `notices` | `notices.json` | `tenant_id`, `posted_by -> users.id` |
| 13 | `events` | `events.json` | `tenant_id`, `created_by -> users.id`, `banner_path`, `qr_path` |
| 14 | `event_organisers` | `event_organisers.json` | `tenant_id`, `event_id -> events.id` |
| 15 | `event_rsvps` | `event_rsvps.json` | `tenant_id`, `event_id -> events.id`, `user_id -> users.id` |
| 16 | `event_payments` | `event_payments.json` | `tenant_id`, `event_id -> events.id`, `user_id -> users.id` |
| 17 | `parking_slots` | `parking_slots.json` | `tenant_id`, `user_id -> users.id` |
| 18 | `service_providers` | `service_providers.json` | `tenant_id`, `added_by -> users.id` |
| 19 | `community_posts` | `community_posts.json` | `tenant_id`, `user_id -> users.id`, `poll_options` JSON array |
| 20 | `community_comments` | `community_comments.json` | `tenant_id`, `community_post_id -> community_posts.id`, `user_id -> users.id` |
| 21 | `community_poll_votes` | `community_poll_votes.json` | `tenant_id`, `community_post_id -> community_posts.id`, `user_id -> users.id` |
| 22 | `healthcare_contacts` | `healthcare_contacts.json` | `tenant_id` |
| 23 | `job_posts` | `job_posts.json` | `tenant_id`, `posted_by -> users.id`, `closed_by -> users.id` |
| 24 | `smart_utilities` | `smart_utilities.json` | `tenant_id`, `updated_by -> users.id` |
| 25 | `audit_logs` | `audit_logs.json` | `tenant_id`, `actor_id`, `actor_type`, `action`, `entity` |

*(Laravel infrastructure tables `migrations`, `cache`, `cache_locks`, `sessions`, `password_reset_tokens` are replaced by NestJS JWT/refresh tokens & in-memory/file storage.)*

---

## 3. Existing Pages, Modules & Features Inventory

### Resident / Colony App (`/`)
1. **Auth**: `/login` (mobile + password), `/register` (resident signup with house_no, block, pending approval).
2. **Dashboard (`/dashboard`)**:
   - Colony stats horizontal scroller (Households, Collected this month, Open issues, Pending approvals).
   - Quick Services horizontal scroller (permission & tenant-module gated).
   - Upcoming/latest horizontal scrollers: Notices, Announcements, Full-width Events.
   - Digital Member ID card + QR code modal + QR download.
   - Admin Pending Resident Approvals (Approve / Reject).
3. **Profile (`/profile`)**: Edit profile details, live avatar preview/upload, Edit Password (`current_password`, `password`, `password_confirmation`), Logout.
4. **Residents (`/residents`, `/residents/create`)**: Search/filter by name/mobile/house/block/status, add resident, approve/reject pending residents.
5. **Maintenance (`/maintenance`, `/maintenance/create`)**:
   - Virtual pending bills for approved residents & president from registration month (`member_since`/`created_at`) without DB insert until paid.
   - Month-wise & resident-wise filtering, search, status chips (`all`, `pending`, `paid`, `overdue`, `trashed`), soft-delete & restore, bulk delete/restore, 1-click Pay (`pay` / `pay-resident` with receipt no).
   - President setting for next-month default maintenance rate (default ₹500).
6. **Expenses (`/expenses`, `/expenses/create`, `/expenses/{id}/edit`)**: Category/date filters, itemized `items_detail`, bill photo upload, edit/delete.
7. **Complaints (`/complaints`, `/complaints/create`)**: Search/category/status filters, image upload, status workflow (`pending` -> `progress` -> `resolved`), admin remark, resident rating & rating remark, threaded `complaint_messages`.
8. **Visitors (`/visitors`, `/visitors/create`)**: Search/status/date filters, pre-register visitor, gate check-in / check-out timestamps.
9. **Notices (`/notices`, `/notices/create`)**: Search/tag filters, post notice, delete notice.
10. **Events (`/events`, `/events/create`, `/events/{id}`)**: Search/type/date filters, banner upload & auto-adjusting display, organiser details, RSVP, payment proof upload, admin approve/reject payment, total collected.
11. **Parking (`/parking`, `/parking/create`)**: Search/type/assignment filters, assign slot to resident.
12. **Services (`/services`, `/services/create`)**: Live + server search (name, category, phone), category/verified filters, add provider.
13. **Community Announcements & Polls (`/community`)**: Search/poll filters, create/edit announcement with optional image & poll options, like, comment, vote on poll.
14. **Healthcare (`/healthcare`)**: Search/category filters, grouped emergency & clinic contacts, add contact.
15. **Jobs & Services (`/jobs`, `/jobs/create`)**: Search/type filters, post job/service, Close Job (creator or President/Admin).
16. **Smart City Grid (`/smart`)**: IoT & infrastructure node status cards, President/Admin ON/OFF toggle, inline edit, add/remove node.
17. **Reports (`/reports`)**: Financial & operational summary (collection, expenses, net balance, complaints, residents).
18. **Roles (`/roles`)**: Search roles, create custom role with color & permission checkboxes, update permissions.

### Tenant Admin (`/tenant-admin`)
- `/tenant-admin/login`, `/tenant-admin` (module dashboard gated by active `TenantModule`s), `/tenant-admin/settings` (colony details, images, bank details CRUD), `/tenant-admin/records/{module}` (list/create/edit/complaint status), `/tenant-admin/roles` (create/update/assign).

### SuperAdmin (`/super-admin`)
- `/super-admin/login`, `/super-admin` (platform stats, colony table, pagination, add/edit colony, toggle active/inactive), `/super-admin/modules` (enable/disable modules per colony), `/super-admin/colonies/{tenant}/operations` (manage colony maintenance/notices/announcements/issues), `/super-admin/records/{module}`, `/super-admin/roles`, `/super-admin/settings`, plus **Audit Logs** & **Overall Analytics**.
