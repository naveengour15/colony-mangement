export interface BaseEntity {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export type FilterOperator = {
  $in?: any[];
  $nin?: any[];
  $ne?: any;
  $gte?: any;
  $lte?: any;
  $gt?: any;
  $lt?: any;
  $contains?: string;
};

export interface QueryOptions<T = any> {
  filter?: Record<string, any>;
  search?: {
    fields: (keyof T | string)[];
    term: string;
  };
  sort?: {
    field: keyof T | string;
    direction: 'asc' | 'desc';
  }[];
  includeDeleted?: boolean;
  onlyDeleted?: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export const STORAGE_PROVIDER = 'STORAGE_PROVIDER';

export interface IStorageProvider {
  findAll<T extends BaseEntity>(collection: string, options?: QueryOptions<T>): Promise<T[]>;
  findById<T extends BaseEntity>(
    collection: string,
    id: string,
    options?: { includeDeleted?: boolean },
  ): Promise<T | null>;
  findOne<T extends BaseEntity>(collection: string, options: QueryOptions<T>): Promise<T | null>;
  create<T extends BaseEntity>(
    collection: string,
    data: Omit<T, 'id' | 'createdAt' | 'updatedAt'> & { id?: string; createdAt?: string; updatedAt?: string },
  ): Promise<T>;
  update<T extends BaseEntity>(collection: string, id: string, data: Partial<T>): Promise<T | null>;
  delete(collection: string, id: string, options?: { soft?: boolean }): Promise<boolean>;
  restore<T extends BaseEntity>(collection: string, id: string): Promise<T | null>;
  count<T extends BaseEntity>(collection: string, options?: QueryOptions<T>): Promise<number>;
  paginate<T extends BaseEntity>(
    collection: string,
    page: number,
    perPage: number,
    options?: QueryOptions<T>,
  ): Promise<PaginatedResult<T>>;
}
