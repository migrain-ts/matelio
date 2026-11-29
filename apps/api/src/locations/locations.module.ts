import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { AuditCoreModule } from '../audit/audit-core.module';
import { LocationsController } from './locations.controller';
import { EstablishmentsService } from './establishments.service';
import { LocationsService } from './locations.service';

@Module({
  imports: [AuthModule, TenancyModule, AuditCoreModule],
  controllers: [LocationsController],
  providers: [EstablishmentsService, LocationsService],
  exports: [EstablishmentsService, LocationsService],
})
export class LocationsModule {}
