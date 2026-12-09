import { Module } from '@nestjs/common';
import { SuperAdminController } from './superadmin.controller';
import { TenantAdminController } from './tenant-admin.controller';

@Module({
  controllers: [SuperAdminController, TenantAdminController],
})
export class SuperAdminModule {}
