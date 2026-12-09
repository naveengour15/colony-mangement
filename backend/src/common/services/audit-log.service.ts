import { Global, Inject, Injectable, Module } from '@nestjs/common';
import { AuditLogEntity, AuthPayload } from '../entities';
import { COLLECTIONS } from '../../storage/collections';
import { IStorageProvider, STORAGE_PROVIDER } from '../../storage/storage.interface';

@Injectable()
export class AuditLogService {
  constructor(@Inject(STORAGE_PROVIDER) private readonly storage: IStorageProvider) {}

  async log(params: {
    actor?: AuthPayload | null;
    tenantId?: string | null;
    action: string;
    entity: string;
    entityId?: string | null;
    details?: Record<string, any> | null;
  }): Promise<void> {
    await this.storage.create<AuditLogEntity>(COLLECTIONS.AUDIT_LOGS, {
      tenant_id: params.tenantId ?? params.actor?.tenantId ?? null,
      actor_id: params.actor?.sub ?? 'system',
      actor_type: params.actor?.actorType ?? 'system',
      actor_name: params.actor?.name ?? 'System',
      action: params.action,
      entity: params.entity,
      entity_id: params.entityId ?? null,
      details: params.details ?? null,
    });
  }
}

@Global()
@Module({
  providers: [AuditLogService],
  exports: [AuditLogService],
})
export class AuditLogModule {}
