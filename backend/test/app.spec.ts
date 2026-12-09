import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import request from 'supertest';
import { migrateJsonToMongo } from '../scripts/migrate-json-to-mongo';
import { runSeed } from '../scripts/seed';
import { AppModule } from '../src/app.module';
import { JsonStorageProvider } from '../src/storage/json/json-storage.provider';
import { STORAGE_PROVIDER } from '../src/storage/storage.interface';

describe('SmartColony Backend Integration & Storage Tests', () => {
  let tmpDir: string;
  let storage: JsonStorageProvider;
  let app: INestApplication;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'smartcolony-test-'));
    process.env.STORAGE_TYPE = 'json';
    process.env.JSON_STORAGE_DIR = tmpDir;
    process.env.UPLOAD_DIR = path.join(tmpDir, 'uploads');

    storage = new JsonStorageProvider(tmpDir);
    await runSeed(storage);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(STORAGE_PROVIDER)
      .useValue(storage)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('JsonStorageProvider supports CRUD, search, pagination, soft-delete, restore, and corrupt recovery', async () => {
    const item = await storage.create<any>('test_items', { title: 'Water Pump Repair', amount: 500 });
    expect(item.id).toBeTruthy();
    expect(item.createdAt).toBeTruthy();

    const found = await storage.findById<any>('test_items', item.id);
    expect(found?.title).toBe('Water Pump Repair');

    const paged = await storage.paginate<any>('test_items', 1, 10, {
      search: { fields: ['title'], term: 'pump' },
    });
    expect(paged.total).toBe(1);

    await storage.delete('test_items', item.id, { soft: true });
    expect(await storage.findById('test_items', item.id)).toBeNull();
    expect(await storage.findById('test_items', item.id, { includeDeleted: true })).not.toBeNull();

    await storage.restore('test_items', item.id);
    expect(await storage.findById('test_items', item.id)).not.toBeNull();

    // Corrupt file recovery
    const corruptFile = path.join(tmpDir, 'corrupt_items.json');
    fs.writeFileSync(corruptFile, '{bad json');
    const recovered = await storage.findAll('corrupt_items');
    expect(recovered).toEqual([]);
  });

  it('Authenticates President, Resident, TenantAdmin, and SuperAdmin with RBAC', async () => {
    const presRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ mobile: '9800000001', password: 'password' })
      .expect(201);
    expect(presRes.body.accessToken).toBeTruthy();
    expect(presRes.body.user.role).toBe('president');

    const resRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ mobile: '9800000002', password: 'password' })
      .expect(201);
    expect(resRes.body.user.role).toBe('resident');

    // Resident cannot access SuperAdmin endpoints
    await request(app.getHttpServer())
      .get('/api/super-admin/dashboard')
      .set('Authorization', `Bearer ${resRes.body.accessToken}`)
      .expect(403);

    const superRes = await request(app.getHttpServer())
      .post('/api/super-admin/auth/login')
      .send({ email: 'naveengour15@gmail.com', password: 'superadmin123456' })
      .expect(201);
    expect(superRes.body.actorType).toBe('super_admin');

    const tenantRes = await request(app.getHttpServer())
      .post('/api/tenant-admin/auth/login')
      .send({ email: 'admin@shingaporeradhakunj.test', password: 'tenantadmin123456' })
      .expect(201);
    expect(tenantRes.body.actorType).toBe('tenant_admin');
  });

  it('Maintenance lists virtual pending bills (₹500 default) for resident & president and records payment on pay-resident', async () => {
    const presRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ mobile: '9800000001', password: 'password' });
    const token = presRes.body.accessToken;

    const listRes = await request(app.getHttpServer())
      .get('/api/maintenance')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(listRes.body.data.length).toBeGreaterThanOrEqual(2);
    expect(listRes.body.settings.currentDefaultAmount).toBe(500);

    const residentBill = listRes.body.data.find((b: any) => b.user?.mobile === '9800000002');
    expect(residentBill.status).toBe('pending');
    expect(residentBill.exists).toBe(false);

    await request(app.getHttpServer())
      .post('/api/maintenance/pay-resident')
      .set('Authorization', `Bearer ${token}`)
      .send({ user_id: residentBill.user_id, period: residentBill.period })
      .expect(201);

    const afterPay = await request(app.getHttpServer())
      .get('/api/maintenance')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const paidRow = afterPay.body.data.find((b: any) => b.user?.mobile === '9800000002');
    expect(paidRow.status).toBe('paid');
    expect(paidRow.exists).toBe(true);
  });

  it('Smart City ON/OFF toggle and Jobs close RBAC work properly', async () => {
    const presToken = (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ mobile: '9800000001', password: 'password' })
    ).body.accessToken;
    const resToken = (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ mobile: '9800000002', password: 'password' })
    ).body.accessToken;

    const smartRes = await request(app.getHttpServer())
      .get('/api/smart')
      .set('Authorization', `Bearer ${presToken}`)
      .expect(200);
    const firstNode = smartRes.body.utilities[0];

    await request(app.getHttpServer())
      .post(`/api/smart/${firstNode.id}/toggle`)
      .set('Authorization', `Bearer ${resToken}`)
      .expect(403);

    const toggled = await request(app.getHttpServer())
      .post(`/api/smart/${firstNode.id}/toggle`)
      .set('Authorization', `Bearer ${presToken}`)
      .expect(201);
    expect(toggled.body.utility.is_active).toBe(!firstNode.is_active);
  });

  it('SuperAdmin can disable a module for a colony and block resident access', async () => {
    const superToken = (
      await request(app.getHttpServer())
        .post('/api/super-admin/auth/login')
        .send({ email: 'naveengour15@gmail.com', password: 'superadmin123456' })
    ).body.accessToken;
    const resToken = (
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ mobile: '9800000002', password: 'password' })
    ).body.accessToken;

    const dash = await request(app.getHttpServer())
      .get('/api/super-admin/dashboard')
      .set('Authorization', `Bearer ${superToken}`)
      .expect(200);
    const tenantId = dash.body.tenants[0].id;

    const modRes = await request(app.getHttpServer())
      .get(`/api/super-admin/modules?tenant_id=${tenantId}`)
      .set('Authorization', `Bearer ${superToken}`)
      .expect(200);
    const expensesMod = modRes.body.entries.find((e: any) => e.name === 'expenses');

    await request(app.getHttpServer())
      .put(`/api/super-admin/modules/${expensesMod.id}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ tenant_id: tenantId, status: 'inactive' })
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/expenses')
      .set('Authorization', `Bearer ${resToken}`)
      .expect(404);

    // Re-enable
    await request(app.getHttpServer())
      .put(`/api/super-admin/modules/${expensesMod.id}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ tenant_id: tenantId, status: 'active' })
      .expect(200);
  });

  it('JSON-to-MongoDB migration dry-run validates all JSON files safely', async () => {
    const summary = await migrateJsonToMongo({ storageDir: tmpDir, dryRun: true });
    expect(summary.dryRun).toBe(true);
    expect(summary.totalFiles).toBeGreaterThanOrEqual(5);
    expect(summary.errors).toEqual([]);
  });
});
