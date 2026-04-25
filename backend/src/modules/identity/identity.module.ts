import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuditModule } from '../../shared/audit/audit.module';
import { SmsModule } from '../../infra/sms/sms.module';

@Module({
  imports: [AuditModule, SmsModule],
  controllers: [AuthController],
  providers: [AuthService],
})
export class IdentityModule {}
