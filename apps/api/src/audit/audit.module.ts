import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { AuditController } from './audit.controller';
import { AuditCoreModule } from './audit-core.module';

@Module({
  imports: [AuthModule, TenancyModule, AuditCoreModule],
  controllers: [AuditController],
})
export class AuditModule {}
