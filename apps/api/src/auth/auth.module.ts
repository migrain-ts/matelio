import { Module } from '@nestjs/common';
import { AuditCoreModule } from '../audit/audit-core.module';
import { EmailModule } from '../email/email.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';
import { SessionGuard } from './session.guard';
import { TokensService } from './tokens.service';

@Module({
  imports: [EmailModule, AuditCoreModule],
  controllers: [AuthController],
  providers: [AuthService, TokensService, SessionService, SessionGuard],
  exports: [SessionService, SessionGuard, TokensService],
})
export class AuthModule {}
