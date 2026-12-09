import 'dotenv/config';
import * as fs from 'fs';
import * as fsp from 'fs/promises';
import * as path from 'path';
import { MongoClient } from 'mongodb';
import { ALL_COLLECTIONS } from '../src/storage/collections';

interface MigrationSummary {
  dryRun: boolean;
  storageDir: string;
  mongoUri: string;
  totalFiles: number;
  totalRead: number;
  totalInserted: number;
  totalSkippedDuplicates: number;
  errors: string[];
  details: { collection: string; read: number; inserted: number; skipped: number }[];
}

export async function migrateJsonToMongo(options?: {
  storageDir?: string;
  mongoUri?: string;
  dryRun?: boolean;
}): Promise<MigrationSummary> {
  const dryRun = options?.dryRun ?? process.argv.includes('--dry-run');
  const storageDir = path.resolve(
    options?.storageDir || process.env.JSON_STORAGE_DIR || path.join(process.cwd(), '..', 'storage', 'json'),
  );
  const mongoUri = options?.mongoUri || process.env.MONGODB_URI || 'mongodb://localhost:27017/smartcolony';

  const summary: MigrationSummary = {
    dryRun,
    storageDir,
    mongoUri,
    totalFiles: 0,
    totalRead: 0,
    totalInserted: 0,
    totalSkippedDuplicates: 0,
    errors: [],
    details: [],
  };

  // Automatic backup before migration
  if (!dryRun && fs.existsSync(storageDir)) {
    const backupDir = path.join(storageDir, 'backups', `pre-mongo-migration-${Date.now()}`);
    await fsp.mkdir(backupDir, { recursive: true });
    for (const col of ALL_COLLECTIONS) {
      const src = path.join(storageDir, `${col}.json`);
      if (fs.existsSync(src)) {
        await fsp.copyFile(src, path.join(backupDir, `${col}.json`)).catch(() => undefined);
      }
    }
  }

  let client: MongoClient | null = null;
  try {
    if (!dryRun) {
      client = new MongoClient(mongoUri);
      await client.connect();
    }
    const db = client ? client.db() : null;

    for (const col of ALL_COLLECTIONS) {
      const filePath = path.join(storageDir, `${col}.json`);
      if (!fs.existsSync(filePath)) {
        continue;
      }
      summary.totalFiles++;

      let records: any[] = [];
      try {
        const raw = await fsp.readFile(filePath, 'utf-8');
        const parsed = raw.trim() ? JSON.parse(raw) : [];
        if (!Array.isArray(parsed)) {
          throw new Error('Root JSON value is not an array');
        }
        records = parsed;
      } catch (err: any) {
        summary.errors.push(`Failed reading ${col}.json: ${err?.message || err}`);
        continue;
      }

      summary.totalRead += records.length;
      let inserted = 0;
      let skipped = 0;

      for (const rec of records) {
        if (!rec || !rec.id) {
          summary.errors.push(`Skipped invalid record without 'id' in ${col}.json`);
          skipped++;
          continue;
        }

        if (dryRun) {
          inserted++;
          continue;
        }

        const mongoCol = db!.collection(col);
        const exists = await mongoCol.findOne({ id: String(rec.id) });
        if (exists) {
          skipped++;
          continue;
        }
        await mongoCol.insertOne({ ...rec, id: String(rec.id) });
        inserted++;
      }

      summary.totalInserted += inserted;
      summary.totalSkippedDuplicates += skipped;
      summary.details.push({ collection: col, read: records.length, inserted, skipped });
    }
  } finally {
    if (client) {
      await client.close().catch(() => undefined);
    }
  }

  return summary;
}

if (require.main === module) {
  migrateJsonToMongo()
    .then((summary) => {
      console.log('=== JSON to MongoDB Migration Summary ===');
      console.log(JSON.stringify(summary, null, 2));
      process.exit(summary.errors.length > 0 ? 1 : 0);
    })
    .catch((err) => {
      console.error('Migration failed:', err);
      process.exit(1);
    });
}
