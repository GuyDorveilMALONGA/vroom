import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  async send(phone: string, message: string): Promise<void> {
    // v0 stub - real provider wired here when available
    void message; // suppress lint - never logged to avoid OTP leak
    this.logger.log(`[SMS stub] To: ...${phone.slice(-4)}`);
  }
}
