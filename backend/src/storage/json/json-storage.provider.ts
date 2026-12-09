import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as fsp from 'fs/promises';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  BaseEntity,
  FilterOperator,
  IStorageProvider,
  PaginatedResult,
  QueryOptions,
} from '../storage.interface';

@Injectable()
export class JsonStorageProvider implements IStorageProvider {
  private readonly logger = new Logger(JsonStorageProvider.name);
  private readonly locks = new Map<string, Promise<any>>();
  private readonly storageDir: string;
  private readonly backupDir: string;

  constructor(storageDir?: string) {
    this.storageDir = path.resolve(
      storageDir || process.env.JSON_STORAGE_DIR || path.join(process.cwd(), '..', 'storage', 'json'),
    );
    this.backupDir = path.join(this.storageDir, 'backups');
    fs.mkdirSync(this.storageDir, { recursive: true });
    fs.mkdirSync(this.backupDir, { recursive: true });
  }

  private getFilePath(collection: string): string {
    const safeName = collection.replace(/[^a-zA-Z0-9_-]/g, '');
    return path.join(this.storageDir, `${safeName}.json`);
  }

  private async withLock<R>(collection: string, task: () => Promise<R>): Promise<R> {
    const prev = this.locks.get(collection) || Promise.resolve();
    const next = prev.then(task, task);
    this.locks.set(
      collection,
      next.catch(() => undefined),
    );
    return next;
  }

  private async readCollection<T extends BaseEntity>(collection: string): Promise<T[]> {
    const filePath = this.getFilePath(collection);
    if (!fs.existsSync(filePath)) {
      await this.atomicWrite(filePath, []);
      return [];
    }

    const raw = await fsp.readFile(filePath, 'utf-8');
    if (!raw.trim()) {
      return [];
    }

    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch (err) {
      const corruptPath = path.join(
        this.backupDir,
        `${collection}.corrupted.${Date.now()}.json`,
      );
      this.logger.error(`Corrupted JSON in ${filePath}. Backing up to ${corruptPath}`, err as any);
      await fsp.copyFile(filePath, corruptPath).catch(() => undefined);
      await this.atomicWrite(filePath, []);
      return [];
    }
  }

  private async atomicWrite(filePath: string, data: any[]): Promise<void> {
    const dir = path.dirname(filePath);
    await fsp.mkdir(dir, { recursive: true });

    if (fs.existsSync(filePath)) {
      const base = path.basename(filePath, '.json');
      const backupPath = path.join(this.backupDir, `${base}.bak.json`);
      await fsp.copyFile(filePath, backupPath).catch(() => undefined);
    }

    const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
    const content = JSON.stringify(data, null, 2);
    await fsp.writeFile(tmpPath, content, 'utf-8');
    await fsp.rename(tmpPath, filePath);
  }

  private matchesFilter(record: Record<string, any>, filter?: Record<string, any>): boolean {
    if (!filter) return true;
    for (const [key, expected] of Object.entries(filter)) {
      if (expected === undefined) continue;
      const actual = record[key];

      if (expected !== null && typeof expected === 'object' && !Array.isArray(expected)) {
        const op = expected as FilterOperator;
        if (op.$in !== undefined && !op.$in.includes(actual)) return false;
        if (op.$nin !== undefined && op.$nin.includes(actual)) return false;
        if (op.$ne !== undefined && actual === op.$ne) return false;
        if (op.$gte !== undefined && (actual === null || actual === undefined || actual < op.$gte)) return false;
        if (op.$lte !== undefined && (actual === null || actual === undefined || actual > op.$lte)) return false;
        if (op.$gt !== undefined && (actual === null || actual === undefined || actual <= op.$gt)) return false;
        if (op.$lt !== undefined && (actual === null || actual === undefined || actual >= op.$lt)) return false;
        if (
          op.$contains !== undefined &&
          !String(actual ?? '')
            .toLowerCase()
            .includes(String(op.$contains).toLowerCase())
        ) {
          return false;
        }
      } else {
        if (actual !== expected) return false;
      }
    }
    return true;
  }

  private applyQuery<T extends BaseEntity>(records: T[], options?: QueryOptions<T>): T[] {
    let result = records.filter((rec) => {
      if (options?.onlyDeleted) {
        if (!rec.deletedAt) return false;
      } else if (!options?.includeDeleted) {
        if (rec.deletedAt) return false;
      }
      if (!this.matchesFilter(rec as Record<string, any>, options?.filter)) {
        return false;
      }
      if (options?.search && options.search.term.trim() !== '') {
        const term = options.search.term.trim().toLowerCase();
        const hit = options.search.fields.some((f) =>
          String((rec as any)[f] ?? '')
            .toLowerCase()
            .includes(term),
        );
        if (!hit) return false;
      }
      return true;
    });

    if (options?.sort && options.sort.length > 0) {
      result = [...result].sort((a, b) => {
        for (const s of options.sort!) {
          const av = (a as any)[s.field] ?? '';
          const bv = (b as any)[s.field] ?? '';
          if (av < bv) return s.direction === 'asc' ? -1 : 1;
          if (av > bv) return s.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }

    return result;
  }

  async findAll<T extends BaseEntity>(collection: string, options?: QueryOptions<T>): Promise<T[]> {
    const records = await this.readCollection<T>(collection);
    return this.applyQuery(records, options);
  }

  async findById<T extends BaseEntity>(
    collection: string,
    id: string,
    options?: { includeDeleted?: boolean },
  ): Promise<T | null> {
    const records = await this.readCollection<T>(collection);
    const found = records.find((r) => String(r.id) === String(id));
    if (!found) return null;
    if (!options?.includeDeleted && found.deletedAt) return null;
    return found;
  }

  async findOne<T extends BaseEntity>(collection: string, options: QueryOptions<T>): Promise<T | null> {
    const all = await this.findAll<T>(collection, options);
    return all[0] ?? null;
  }

  async create<T extends BaseEntity>(
    collection: string,
    data: Omit<T, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: string; updatedAt?: string },
  ): Promise<T> {
    return this.withLock(collection, async () => {
      const records = await this.readCollection<T>(collection);
      const now = new Date().toISOString();
      const id = data.id || uuidv4();

      if (records.some((r) => String(r.id) === String(id))) {
        throw new Error(`Duplicate id '${id}' in collection '${collection}'`);
      }

      const entity = {
        ...data,
        id,
        createdAt: data.createdAt || now,
        updatedAt: data.updatedAt || now,
        deletedAt: (data as any).deletedAt ?? null,
      } as T;

      records.push(entity);
      await this.atomicWrite(this.getFilePath(collection), records);
      return entity;
    });
  }

  async update<T extends BaseEntity>(collection: string, id: string, data: Partial<T>): Promise<T | null> {
    return this.withLock(collection, async () => {
      const records = await this.readCollection<T>(collection);
      const idx = records.findIndex((r) => String(r.id) === String(id));
      if (idx === -1) return null;

      const updated = {
        ...records[idx],
        ...data,
        id: records[idx].id,
        createdAt: records[idx].createdAt,
        updatedAt: new Date().toISOString(),
      } as T;

      records[idx] = updated;
      await this.atomicWrite(this.getFilePath(collection), records);
      return updated;
    });
  }

  async delete(collection: string, id: string, options?: { soft?: boolean }): Promise<boolean> {
    return this.withLock(collection, async () => {
      const records = await this.readCollection<BaseEntity>(collection);
      const idx = records.findIndex((r) => String(r.id) === String(id));
      if (idx === -1) return false;

      if (options?.soft) {
        records[idx] = {
          ...records[idx],
          deletedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      } else {
        records.splice(idx, 1);
      }

      await this.atomicWrite(this.getFilePath(collection), records);
      return true;
    });
  }

  async restore<T extends BaseEntity>(collection: string, id: string): Promise<T | null> {
    return this.withLock(collection, async () => {
      const records = await this.readCollection<T>(collection);
      const idx = records.findIndex((r) => String(r.id) === String(id));
      if (idx === -1) return null;

      records[idx] = {
        ...records[idx],
        deletedAt: null,
        updatedAt: new Date().toISOString(),
      };
      await this.atomicWrite(this.getFilePath(collection), records);
      return records[idx];
    });
  }

  async count<T extends BaseEntity>(collection: string, options?: QueryOptions<T>): Promise<number> {
    const matched = await this.findAll<T>(collection, options);
    return matched.length;
  }

  async paginate<T extends BaseEntity>(
    collection: string,
    page: number,
    perPage: number,
    options?: QueryOptions<T>,
  ): Promise<PaginatedResult<T>> {
    const safePage = Math.max(1, Number(page) || 1);
    const safePerPage = Math.max(1, Math.min(1000, Number(perPage) || 15));
    const all = await this.findAll<T>(collection, options);
    const total = all.length;
    const totalPages = Math.max(1, Math.ceil(total / safePerPage));
    const start = (safePage - 1) * safePerPage;
    return {
      data: all.slice(start, start + safePerPage),
      total,
      page: safePage,
      perPage: safePerPage,
      totalPages,
    };
  }
}
