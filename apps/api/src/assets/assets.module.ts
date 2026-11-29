import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { AuditCoreModule } from '../audit/audit-core.module';
import { CategoriesModule } from '../categories/categories.module';
import { AssetsController } from './assets.controller';
import { AssetsService } from './assets.service';
import { ImportService } from './import.service';
import { ExportService } from './export.service';

@Module({
  imports: [AuthModule, TenancyModule, AuditCoreModule, CategoriesModule],
  controllers: [AssetsController],
  providers: [AssetsService, ImportService, ExportService],
  exports: [AssetsService],
})
export class AssetsModule {}
