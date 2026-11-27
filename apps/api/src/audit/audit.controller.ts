import { Controller, Get, Query } from '@nestjs/common';
import { UseTenant } from '../tenancy/use-tenant.decorator';
import { RequiresRole } from '../tenancy/requires-role.decorator';
import { AuditService } from './audit.service';

@Controller('organizations/current/audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @UseTenant()
  @RequiresRole('OWNER', 'ADMINISTRATOR')
  list(@Query('limit') limit?: string) {
    return this.audit.listCurrent(limit ? Number(limit) : 50);
  }
}
