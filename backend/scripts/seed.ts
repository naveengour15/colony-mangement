import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import {
  ADMIN_MODULES,
  ModuleEntity,
  ROLE_PERMISSIONS,
  RoleEntity,
  SmartUtilityEntity,
  SuperAdminEntity,
  TenantEntity,
  UserEntity,
} from '../src/common/entities';
import { COLLECTIONS } from '../src/storage/collections';
import { JsonStorageProvider } from '../src/storage/json/json-storage.provider';
import { MongoStorageProvider } from '../src/storage/mongodb/mongo-storage.provider';
import { IStorageProvider } from '../src/storage/storage.interface';

function createStorage(): IStorageProvider {
  if ((process.env.STORAGE_TYPE || 'json').toLowerCase() === 'mongodb') {
    return new MongoStorageProvider(process.env.MONGODB_URI);
  }
  return new JsonStorageProvider(process.env.JSON_STORAGE_DIR);
}

export async function runSeed(storage: IStorageProvider): Promise<void> {
  // 1. Seed SuperAdmin
  const superEmail = (process.env.SUPER_ADMIN_EMAIL || 'naveengour15@gmail.com').toLowerCase();
  const existingSuper = await storage.findOne<SuperAdminEntity>(COLLECTIONS.SUPER_ADMINS, {
    filter: { email: superEmail },
  });
  if (!existingSuper) {
    await storage.create<SuperAdminEntity>(COLLECTIONS.SUPER_ADMINS, {
      tenant_id: null,
      name: process.env.SUPER_ADMIN_NAME || 'Superadmin',
      mobile: '9999999999',
      email: superEmail,
      password: await bcrypt.hash(process.env.SUPER_ADMIN_PASSWORD || 'superadmin123456', 10),
      is_active: true,
    });
  }

  // 2. Seed Default Colony (Shingapore Radhakunj)
  let tenant = await storage.findOne<TenantEntity>(COLLECTIONS.TENANTS, {
    filter: { slug: 'shingapore-radhakunj' },
  });
  if (!tenant) {
    tenant = await storage.create<TenantEntity>(COLLECTIONS.TENANTS, {
      name: 'Shingapore Radhakunj',
      slug: 'shingapore-radhakunj',
      domain: null,
      is_active: true,
      default_maintenance_amount: 500,
      next_maintenance_amount: null,
      next_maintenance_effective_month: null,
      state: 'Madhya Pradesh',
      city: 'Bhopal',
      pincode: '462001',
      address: 'Shingapore Radhakunj Colony, Bhopal, MP',
      colony_image: null,
      email: 'admin@shingaporeradhakunj.test',
      password: await bcrypt.hash('tenantadmin123456', 10),
      contact: '9800000001',
      logo: null,
      registration_no: 'SRK-REG-2026',
      latitude: null,
      longitude: null,
    });
  }

  // 3. Seed Modules for Colony
  for (const mod of ADMIN_MODULES) {
    const exists = await storage.findOne<ModuleEntity>(COLLECTIONS.MODULES, {
      filter: { tenant_id: tenant.id, name: mod.key },
    });
    if (!exists) {
      await storage.create<ModuleEntity>(COLLECTIONS.MODULES, {
        tenant_id: tenant.id,
        name: mod.key,
        status: 'active',
      });
    }
  }

  // 4. Seed Roles for Colony
  const roleDefs = [
    { name: 'President', color: '#B8863E', permissions: [...ROLE_PERMISSIONS] },
    {
      name: 'Committee Member',
      color: '#1F4D42',
      permissions: ['View residents', 'Manage complaints', 'Post notices', 'Manage events', 'View reports'],
    },
    { name: 'Resident', color: '#5B6472', permissions: ['View residents'] },
    { name: 'Security', color: '#B8483A', permissions: ['View residents'] },
  ];

  const roleMap = new Map<string, RoleEntity>();
  for (const def of roleDefs) {
    let role = await storage.findOne<RoleEntity>(COLLECTIONS.ROLES, {
      filter: { tenant_id: tenant.id, name: def.name },
    });
    if (!role) {
      role = await storage.create<RoleEntity>(COLLECTIONS.ROLES, {
        tenant_id: tenant.id,
        ...def,
      });
    }
    roleMap.set(def.name, role);
  }

  // 5. Seed President & Sample Resident
  const presidentMobile = '9800000001';
  if (
    !(await storage.findOne<UserEntity>(COLLECTIONS.USERS, {
      filter: { tenant_id: tenant.id, mobile: presidentMobile },
    }))
  ) {
    await storage.create<UserEntity>(COLLECTIONS.USERS, {
      tenant_id: tenant.id,
      name: 'Rajesh Sharma',
      mobile: presidentMobile,
      email: 'rajesh.sharma@email.com',
      password: await bcrypt.hash('password', 10),
      role: 'president',
      role_id: roleMap.get('President')?.id ?? null,
      house_no: 'A-101',
      block: 'A',
      alt_phone: null,
      dob: '1982-05-14',
      members_count: 4,
      address: 'A-101, Shingapore Radhakunj, Bhopal, MP',
      photo_path: null,
      status: 'approved',
      card_no: 'SRK-0101-22',
      member_since: '2022-03-01',
    });
  }

  const residentMobile = '9800000002';
  if (
    !(await storage.findOne<UserEntity>(COLLECTIONS.USERS, {
      filter: { tenant_id: tenant.id, mobile: residentMobile },
    }))
  ) {
    await storage.create<UserEntity>(COLLECTIONS.USERS, {
      tenant_id: tenant.id,
      name: 'Anita Verma',
      mobile: residentMobile,
      email: 'anita.verma@email.com',
      password: await bcrypt.hash('password', 10),
      role: 'resident',
      role_id: roleMap.get('Resident')?.id ?? null,
      house_no: 'B-204',
      block: 'B',
      alt_phone: null,
      dob: '1990-08-22',
      members_count: 3,
      address: 'B-204, Shingapore Radhakunj, Bhopal, MP',
      photo_path: null,
      status: 'approved',
      card_no: 'SRK-0204-24',
      member_since: '2024-01-15',
    });
  }

  // 6. Seed Default Smart Utilities
  const existingSmart = await storage.count<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, {
    filter: { tenant_id: tenant.id },
  });
  if (existingSmart === 0) {
    const defaults = [
      { label: 'Water Supply', status: 'Normal — next refill 6 AM tomorrow', is_active: true, sort_order: 1 },
      { label: 'Power Backup', status: 'Generator fuel at 82%', is_active: true, sort_order: 2 },
      { label: 'Street Lighting', status: 'All zones operational', is_active: true, sort_order: 3 },
      { label: 'Waste Collection', status: 'Scheduled — 7:30 AM daily', is_active: true, sort_order: 4 },
      { label: 'CCTV Network', status: '48 / 48 cameras online', is_active: true, sort_order: 5 },
      { label: 'Gate Access', status: 'Biometric + QR active', is_active: true, sort_order: 6 },
    ];
    for (const d of defaults) {
      await storage.create<SmartUtilityEntity>(COLLECTIONS.SMART_UTILITIES, {
        tenant_id: tenant.id,
        ...d,
        updated_by: null,
      });
    }
  }
}

if (require.main === module) {
  const storage = createStorage();
  runSeed(storage)
    .then(() => {
      console.log('SmartColony seed completed successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
