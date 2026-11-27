import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { TenantGuard } from './tenant.guard';
import { TenantInterceptor } from './tenant.interceptor';

@Module({
  imports: [AuthModule],
  providers: [TenantGuard, TenantInterceptor],
  exports: [TenantGuard, TenantInterceptor],
})
export class TenancyModule {}
