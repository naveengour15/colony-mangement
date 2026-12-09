import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Db, MongoClient } from 'mongodb';
import { v4 as uuidv4 } from 'uuid';
import {
  BaseEntity,
  FilterOperator,
  IStorageProvider,
  PaginatedResult,
  QueryOptions,
} from '../storage.interface';

@Injectable()
export class MongoStorageProvider implements IStorageProvider, OnModuleDestroy {
  private readonly logger = new Logger(MongoStorageProvider.name);
  private client: MongoClient | null = null;
  private db: Db | null = null;
  private readonly uri: string;

  constructor(uri?: string) {
    this.uri = uri || process.env.MONGODB_URI || 'mongodb://localhost:27017/smartcolony';
  }

  private async getDb(): Promise<Db> {
    if (this.db) return this.db;
    this.client = new MongoClient(this.uri);
    await this.client.connect();
    this.db = this.client.db();
    this.logger.log(`Connected to MongoDB at ${this.uri}`);
    return this.db;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.close().catch(() => undefined);
      this.client = null;
      this.db = null;
    }
  }

  private buildMongoQuery<T>(options?: QueryOptions<T>): Record<string, any> {
    const query: Record<string, any> = {};

    if (options?.onlyDeleted) {
      query.deletedAt = { $ne: null };
    } else if (!options?.includeDeleted) {
      query.$or = [{ deletedAt: null }, { deletedAt: { $exists: false } }];
    }

    if (options?.filter) {
      for (const [key, value] of Object.entries(options.filter)) {
        if (value === undefined) continue;
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
          const op = value as FilterOperator;
          const mongoOp: Record<string, any> = {};
          if (op.$in !== undefined) mongoOp.$in = op.$in;
          if (op.$nin !== undefined) mongoOp.$nin = op.$nin;
          if (op.$ne !== undefined) mongoOp.$ne = op.$ne;
          if (op.$gte !== undefined) mongoOp.$gte = op.$gte;
          if (op.$lte !== undefined) mongoOp.$lte = op.$lte;
          if (op.$gt !== undefined) mongoOp.$gt = op.$gt;
          if (op.$lt !== undefined) mongoOp.$lt = op.$lt;
          if (op.$contains !== undefined) {
            mongoOp.$regex = op.$contains.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            mongoOp.$options = 'i';
          }
          query[key] = mongoOp;
        } else {
          query[key] = value;
        }
      }
    }

    if (options?.search && options.search.term.trim() !== '') {
      const escaped = options.search.term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const orClause = options.search.fields.map((field) => ({
        [String(field)]: { $regex: escaped, $options: 'i' },
      }));
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: orClause }];
        delete query.$or;
      } else {
        query.$or = orClause;
      }
    }

    return query;
  }

  private buildSort<T>(options?: QueryOptions<T>): Record<string, 1 | -1> | undefined {
    if (!options?.sort || options.sort.length === 0) return undefined;
    const sortObj: Record<string, 1 | -1> = {};
    for (const s of options.sort) {
      sortObj[String(s.field)] = s.direction === 'asc' ? 1 : -1;
    }
    return sortObj;
  }

  private stripInternalId<T>(doc: any): T {
    if (!doc) return doc;
    const { _id, ...rest } = doc;
    return rest as T;
  }

  async findAll<T extends BaseEntity>(collection: string, options?: QueryOptions<T>): Promise<T[]> {
    const db = await this.getDb();
    const cursor = db.collection(collection).find(this.buildMongoQuery(options));
    const sort = this.buildSort(options);
    if (sort) cursor.sort(sort);
    const docs = await cursor.toArray();
    return docs.map((d) => this.stripInternalId<T>(d));
  }

  async findById<T extends BaseEntity>(
    collection: string,
    id: string,
    options?: { includeDeleted?: boolean },
  ): Promise<T | null> {
    const db = await this.getDb();
    const query: Record<string, any> = { id: String(id) };
    if (!options?.includeDeleted) {
      query.$or = [{ deletedAt: null }, { deletedAt: { $exists: false } }];
    }
    const doc = await db.collection(collection).findOne(query);
    return doc ? this.stripInternalId<T>(doc) : null;
  }

  async findOne<T extends BaseEntity>(collection: string, options: QueryOptions<T>): Promise<T | null> {
    const db = await this.getDb();
    const cursor = db.collection(collection).find(this.buildMongoQuery(options)).limit(1);
    const sort = this.buildSort(options);
    if (sort) cursor.sort(sort);
    const docs = await cursor.toArray();
    return docs[0] ? this.stripInternalId<T>(docs[0]) : null;
  }

  async create<T extends BaseEntity>(
    collection: string,
    data: Omit<T, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: string; updatedAt?: string },
  ): Promise<T> {
    const db = await this.getDb();
    const now = new Date().toISOString();
    const id = data.id || uuidv4();
    const entity = {
      ...data,
      id,
      createdAt: data.createdAt || now,
      updatedAt: data.updatedAt || now,
      deletedAt: (data as any).deletedAt ?? null,
    } as T;

    await db.collection(collection).insertOne({ ...entity });
    return entity;
  }

  async update<T extends BaseEntity>(collection: string, id: string, data: Partial<T>): Promise<T | null> {
    const db = await this.getDb();
    const existing = await this.findById<T>(collection, id, { includeDeleted: true });
    if (!existing) return null;

    const updated = {
      ...existing,
      ...data,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    } as T;

    await db.collection(collection).updateOne({ id: String(id) }, { $set: updated });
    return updated;
  }

  async delete(collection: string, id: string, options?: { soft?: boolean }): Promise<boolean> {
    const db = await this.getDb();
    if (options?.soft) {
      const res = await db
        .collection(collection)
        .updateOne({ id: String(id) }, { $set: { deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() } });
      return res.matchedCount > 0;
    }
    const res = await db.collection(collection).deleteOne({ id: String(id) });
    return res.deletedCount > 0;
  }

  async restore<T extends BaseEntity>(collection: string, id: string): Promise<T | null> {
    const db = await this.getDb();
    const res = await db
      .collection(collection)
      .findOneAndUpdate(
        { id: String(id) },
        { $set: { deletedAt: null, updatedAt: new Date().toISOString() } },
        { returnDocument: 'after' },
      );
    return res ? this.stripInternalId<T>(res) : null;
  }

  async count<T extends BaseEntity>(collection: string, options?: QueryOptions<T>): Promise<number> {
    const db = await this.getDb();
    return db.collection(collection).countDocuments(this.buildMongoQuery(options));
  }

  async paginate<T extends BaseEntity>(
    collection: string,
    page: number,
    perPage: number,
    options?: QueryOptions<T>,
  ): Promise<PaginatedResult<T>> {
    const db = await this.getDb();
    const safePage = Math.max(1, Number(page) || 1);
    const safePerPage = Math.max(1, Math.min(1000, Number(perPage) || 15));
    const query = this.buildMongoQuery(options);
    const total = await db.collection(collection).countDocuments(query);
    const totalPages = Math.max(1, Math.ceil(total / safePerPage));
    const cursor = db
      .collection(collection)
      .find(query)
      .skip((safePage - 1) * safePerPage)
      .limit(safePerPage);
    const sort = this.buildSort(options);
    if (sort) cursor.sort(sort);
    const docs = await cursor.toArray();
    return {
      data: docs.map((d) => this.stripInternalId<T>(d)),
      total,
      page: safePage,
      perPage: safePerPage,
      totalPages,
    };
  }
}
