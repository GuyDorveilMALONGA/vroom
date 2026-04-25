import {
  Body,
  Controller,
  HttpCode,
  HttpException,
  Post,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from '../../shared/auth/jwt.guard';
import { CurrentUser } from '../../shared/auth/current-user.decorator';
import type { JwtPayload } from '../../shared/auth/jwt-payload';
import { requestOtpSchema } from './dto/request-otp.schema';
import { verifyOtpSchema } from './dto/verify-otp.schema';
import { refreshSchema } from './dto/refresh.schema';
import { logoutSchema } from './dto/logout.schema';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('request-otp')
  @HttpCode(204)
  async requestOtp(@Body() body: unknown): Promise<void> {
    const parsed = requestOtpSchema.safeParse(body);
    if (!parsed.success) throw new HttpException({ code: 'PHONE_INVALID' }, 422);
    await this.authService.requestOtp(parsed.data.phone);
  }

  @Post('verify-otp')
  @HttpCode(200)
  async verifyOtp(@Body() body: unknown) {
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) throw new HttpException({ code: 'PHONE_INVALID' }, 422);
    return this.authService.verifyOtp(parsed.data.phone, parsed.data.code, parsed.data.device_hint);
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Body() body: unknown) {
    const parsed = refreshSchema.safeParse(body);
    if (!parsed.success) throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
    return this.authService.refresh(parsed.data.refresh_token);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(JwtAuthGuard)
  async logout(@Body() body: unknown, @CurrentUser() user: JwtPayload): Promise<void> {
    const parsed = logoutSchema.safeParse(body);
    if (!parsed.success) throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
    await this.authService.logout(user.sub, parsed.data.refresh_token);
  }
}
