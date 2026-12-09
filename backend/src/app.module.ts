import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuditLogModule } from './common/services/audit-log.service';
import { AuthModule } from './modules/auth/auth.module';
import { CommunityModule } from './modules/community/community.module';
import { ComplaintsModule } from './modules/complaints/complaints.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { EventsModule } from './modules/events/events.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { HealthcareModule } from './modules/healthcare/healthcare.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { MaintenanceModule } from './modules/maintenance/maintenance.module';
import { NoticesModule } from './modules/notices/notices.module';
import { ParkingModule } from './modules/parking/parking.module';
import { ProfileModule } from './modules/profile/profile.module';
import { ReportsModule } from './modules/reports/reports.module';
import { ResidentsModule } from './modules/residents/residents.module';
import { RolesModule } from './modules/roles/roles.module';
import { ServicesModule } from './modules/services/services.module';
import { SmartModule } from './modules/smart/smart.module';
import { SuperAdminModule } from './modules/superadmin/superadmin.module';
import { VisitorsModule } from './modules/visitors/visitors.module';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    StorageModule,
    AuditLogModule,
    AuthModule,
    DashboardModule,
    ProfileModule,
    ResidentsModule,
    RolesModule,
    MaintenanceModule,
    ExpensesModule,
    ComplaintsModule,
    VisitorsModule,
    NoticesModule,
    EventsModule,
    ParkingModule,
    ServicesModule,
    CommunityModule,
    HealthcareModule,
    JobsModule,
    SmartModule,
    ReportsModule,
    SuperAdminModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
