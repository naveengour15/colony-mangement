export const COLLECTIONS = {
  SUPER_ADMINS: 'super_admins',
  TENANTS: 'tenants',
  ROLES: 'roles',
  USERS: 'users',
  MODULES: 'modules',
  BANK_DETAILS: 'bank_details',
  MAINTENANCE_BILLS: 'maintenance_bills',
  EXPENSES: 'expenses',
  COMPLAINTS: 'complaints',
  COMPLAINT_MESSAGES: 'complaint_messages',
  VISITORS: 'visitors',
  NOTICES: 'notices',
  EVENTS: 'events',
  EVENT_ORGANISERS: 'event_organisers',
  EVENT_RSVPS: 'event_rsvps',
  EVENT_PAYMENTS: 'event_payments',
  PARKING_SLOTS: 'parking_slots',
  SERVICE_PROVIDERS: 'service_providers',
  COMMUNITY_POSTS: 'community_posts',
  COMMUNITY_COMMENTS: 'community_comments',
  COMMUNITY_POLL_VOTES: 'community_poll_votes',
  HEALTHCARE_CONTACTS: 'healthcare_contacts',
  JOB_POSTS: 'job_posts',
  SMART_UTILITIES: 'smart_utilities',
  AUDIT_LOGS: 'audit_logs',
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

export const ALL_COLLECTIONS: string[] = Object.values(COLLECTIONS);
