import { BaseEntity } from '../storage/storage.interface';

export const ROLE_PERMISSIONS = [
  'View residents',
  'Manage residents',
  'Manage bills',
  'Manage complaints',
  'Post notices',
  'Manage events',
  'View reports',
  'Manage roles',
] as const;

export type RolePermission = (typeof ROLE_PERMISSIONS)[number];

export interface ModuleDefinition {
  key: string;
  label: string;
  collection: string | null;
}

export const ADMIN_MODULES: ModuleDefinition[] = [
  { key: 'users', label: 'Residents & admins', collection: 'users' },
  { key: 'maintenance-bills', label: 'Maintenance bills', collection: 'maintenance_bills' },
  { key: 'expenses', label: 'Expenses', collection: 'expenses' },
  { key: 'complaints', label: 'Complaints', collection: 'complaints' },
  { key: 'visitors', label: 'Visitors', collection: 'visitors' },
  { key: 'notices', label: 'Notices', collection: 'notices' },
  { key: 'events', label: 'Events', collection: 'events' },
  { key: 'event-organisers', label: 'Event organisers', collection: 'event_organisers' },
  { key: 'event-rsvps', label: 'Event RSVPs', collection: 'event_rsvps' },
  { key: 'event-payments', label: 'Event payments', collection: 'event_payments' },
  { key: 'parking-slots', label: 'Parking slots', collection: 'parking_slots' },
  { key: 'service-providers', label: 'Service providers', collection: 'service_providers' },
  { key: 'community-posts', label: 'Community posts', collection: 'community_posts' },
  { key: 'healthcare-contacts', label: 'Healthcare Contacts', collection: 'healthcare_contacts' },
  { key: 'job-posts', label: 'Jobs & services', collection: 'job_posts' },
  { key: 'smart-city', label: 'Smart City', collection: null },
  { key: 'roles', label: 'Roles', collection: 'roles' },
];

export interface SuperAdminEntity extends BaseEntity {
  tenant_id: string | null;
  name: string;
  mobile: string | null;
  email: string;
  password: string;
  is_active: boolean;
}

export interface TenantEntity extends BaseEntity {
  name: string;
  slug: string;
  domain: string | null;
  is_active: boolean;
  default_maintenance_amount: number;
  next_maintenance_amount: number | null;
  next_maintenance_effective_month: string | null;
  state: string | null;
  city: string | null;
  pincode: string | null;
  address: string | null;
  colony_image: string | null;
  email: string | null;
  password: string | null;
  contact: string | null;
  logo: string | null;
  registration_no: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface RoleEntity extends BaseEntity {
  tenant_id: string;
  name: string;
  color: string;
  permissions: string[];
}

export type BaseUserRole = 'admin' | 'president' | 'resident' | 'security';
export type UserApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface UserEntity extends BaseEntity {
  tenant_id: string;
  name: string;
  mobile: string;
  email: string | null;
  password: string;
  role: BaseUserRole;
  role_id: string | null;
  house_no: string | null;
  block: string | null;
  alt_phone: string | null;
  dob: string | null;
  members_count: number | null;
  address: string | null;
  photo_path: string | null;
  status: UserApprovalStatus;
  card_no: string | null;
  member_since: string | null;
}

export interface ModuleEntity extends BaseEntity {
  tenant_id: string;
  name: string;
  status: 'active' | 'inactive';
}

export interface BankDetailEntity extends BaseEntity {
  tenant_id: string;
  bank_account_name: string;
  bank: string;
  bank_account_no: string;
  ifsc_no: string;
  qr_code_photo: string | null;
  status: 'active' | 'inactive';
}

export interface MaintenanceBillEntity extends BaseEntity {
  tenant_id: string;
  user_id: string;
  period: string;
  amount: number;
  due_date: string;
  status: 'pending' | 'paid' | 'overdue';
  paid_at: string | null;
  receipt_no: string | null;
}

export interface ExpenseItemDetail {
  name: string;
  qty?: number;
  rate?: number;
  amount?: number;
}

export interface ExpenseEntity extends BaseEntity {
  tenant_id: string;
  title: string;
  category: string;
  amount: number;
  expense_date: string;
  description: string | null;
  bill_no: string | null;
  bill_photo: string | null;
  items_detail: ExpenseItemDetail[] | null;
  created_by: string | null;
  created_by_name: string | null;
}

export interface ComplaintEntity extends BaseEntity {
  tenant_id: string;
  user_id: string;
  category: 'plumbing' | 'electrical' | 'generator' | 'other';
  title: string;
  description: string | null;
  status: 'pending' | 'progress' | 'resolved';
  assigned_to: string | null;
  image_path: string | null;
  admin_remark: string | null;
  rating: number | null;
  rating_remark: string | null;
}

export interface ComplaintMessageEntity extends BaseEntity {
  tenant_id: string;
  complaint_id: string;
  user_id: string | null;
  author_name: string | null;
  body: string;
}

export interface VisitorEntity extends BaseEntity {
  tenant_id: string;
  resident_id: string;
  visitor_name: string;
  phone: string | null;
  purpose: string | null;
  vehicle_no: string | null;
  entry_time: string | null;
  exit_time: string | null;
  status: 'expected' | 'checked_in' | 'checked_out';
}

export interface NoticeEntity extends BaseEntity {
  tenant_id: string;
  title: string;
  body: string;
  tag: string;
  posted_by: string | null;
}

export interface EventEntity extends BaseEntity {
  tenant_id: string;
  title: string;
  description: string | null;
  location: string | null;
  event_date: string;
  amount_type: 'fixed' | 'open';
  amount: number | null;
  qr_path: string | null;
  banner_path: string | null;
  created_by: string | null;
}

export interface EventOrganiserEntity extends BaseEntity {
  tenant_id: string;
  event_id: string;
  name: string;
  mobile: string;
}

export interface EventRsvpEntity extends BaseEntity {
  tenant_id: string;
  event_id: string;
  user_id: string;
}

export interface EventPaymentEntity extends BaseEntity {
  tenant_id: string;
  event_id: string;
  user_id: string;
  amount: number;
  proof_path: string | null;
  status: 'pending' | 'approved' | 'rejected';
  reject_reason: string | null;
  paid_at: string | null;
}

export interface ParkingSlotEntity extends BaseEntity {
  tenant_id: string;
  slot_no: string;
  house_no: string | null;
  vehicle_no: string | null;
  type: 'car' | 'bike' | 'other';
  user_id: string | null;
}

export interface ServiceProviderEntity extends BaseEntity {
  tenant_id: string;
  name: string;
  category: string;
  phone: string;
  rating: number;
  verified: boolean;
  added_by: string | null;
}

export interface CommunityPostEntity extends BaseEntity {
  tenant_id: string;
  user_id: string | null;
  content: string;
  image_path: string | null;
  likes_count: number;
  poll_question: string | null;
  poll_options: string[] | null;
}

export interface CommunityCommentEntity extends BaseEntity {
  tenant_id: string;
  community_post_id: string;
  user_id: string | null;
  author_name: string | null;
  body: string;
}

export interface CommunityPollVoteEntity extends BaseEntity {
  tenant_id: string;
  community_post_id: string;
  user_id: string;
  option_index: number;
}

export interface HealthcareContactEntity extends BaseEntity {
  tenant_id: string;
  name: string;
  category: string;
  phone: string;
  address: string | null;
}

export interface JobPostEntity extends BaseEntity {
  tenant_id: string;
  posted_by: string;
  title: string;
  description: string | null;
  type: 'job' | 'service';
  contact: string;
  status: 'open' | 'closed';
  closed_at: string | null;
  closed_by: string | null;
}

export interface SmartUtilityEntity extends BaseEntity {
  tenant_id: string;
  label: string;
  status: string;
  is_active: boolean;
  sort_order: number;
  updated_by: string | null;
}

export interface AuditLogEntity extends BaseEntity {
  tenant_id: string | null;
  actor_id: string;
  actor_type: 'user' | 'tenant_admin' | 'super_admin' | 'system';
  actor_name: string;
  action: string;
  entity: string;
  entity_id: string | null;
  details: Record<string, any> | null;
}

export interface AuthPayload {
  sub: string;
  actorType: 'user' | 'tenant_admin' | 'super_admin';
  tenantId: string | null;
  role: string;
  permissions: string[];
  name: string;
}
