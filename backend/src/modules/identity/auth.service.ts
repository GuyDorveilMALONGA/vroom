import {
  ForbiddenException,
  HttpException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import * as argon2 from 'argon2';
import * as jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { AuditService } from '../../shared/audit/audit.service';
import { SmsService } from '../../infra/sms/sms.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sms: SmsService,
  ) {}

  async requestOtp(phone: string): Promise<void> {
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const count = await this.prisma.otpChallenge.count({
      where: { phone, created_at: { gte: hourAgo } },
    });
    if (count >= 10) {
      throw new HttpException({ code: 'OTP_RATE_LIMIT' }, 429);
    }

    const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const code_hash = this.hashOtp(otp);
    const expires_at = new Date(Date.now() + 5 * 60 * 1000);

    await this.prisma.otpChallenge.create({ data: { phone, code_hash, expires_at } });
    await this.sms.send(phone, `Votre code Vroom : ${otp}`);
  }

  async verifyOtp(phone: string, code: string, deviceHint?: string) {
    const challenge = await this.prisma.otpChallenge.findFirst({
      where: { phone, consumed: false, expires_at: { gt: new Date() } },
      orderBy: { created_at: 'desc' },
    });

    if (!challenge) {
      throw new HttpException({ code: 'OTP_EXPIRED' }, 422);
    }

    if (challenge.attempts >= 3) {
      throw new HttpException({ code: 'OTP_LOCKED' }, 429);
    }

    const expected = this.hashOtp(code);
    const valid = this.timingSafeCompare(expected, challenge.code_hash);

    if (!valid) {
      const newAttempts = challenge.attempts + 1;
      await this.prisma.otpChallenge.update({
        where: { id: challenge.id },
        data: { attempts: newAttempts },
      });
      await this.audit.log({
        type: 'auth.otp.failed',
        payload: { phone_last4: phone.slice(-4), attempts_remaining: 3 - newAttempts },
      });
      if (newAttempts >= 3) {
        throw new HttpException({ code: 'OTP_LOCKED' }, 429);
      }
      throw new HttpException({ code: 'OTP_INVALID', attempts_remaining: 3 - newAttempts }, 422);
    }

    let userId!: string;
    let userType!: string;
    let isNew = false;
    let refreshToken!: string;
    const jwtSecret = this.getJwtSecret();

    await this.prisma.$transaction(async (tx) => {
      await tx.otpChallenge.update({
        where: { id: challenge.id },
        data: { consumed: true, consumed_at: new Date() },
      });

      let user = await tx.user.findUnique({ where: { phone } });

      if (user?.status === 'suspended') throw new ForbiddenException({ code: 'USER_SUSPENDED' });
      if (user?.status === 'blocked') throw new ForbiddenException({ code: 'USER_BLOCKED' });

      if (!user) {
        user = await tx.user.create({
          data: {
            phone,
            type: 'rider',
            status: 'active',
            rider_profile: { create: { preferred_lang: 'fr' } },
          },
        });
        isNew = true;
      }

      userId = user.id;
      userType = user.type;

      refreshToken = await this.createRefreshToken(tx, userId, deviceHint);

      await this.audit.logWith(tx, {
        type: 'auth.otp.verified',
        actor_user_id: userId,
        payload: { phone_last4: phone.slice(-4), user_type: userType, is_new: isNew },
      });
    });

    const accessToken = this.signAccessToken(userId, userType, jwtSecret);
    return { access_token: accessToken, refresh_token: refreshToken, user_type: userType };
  }

  async refresh(rawToken: string) {
    const parsed = this.parseRefreshToken(rawToken);
    if (!parsed) throw new UnauthorizedException({ code: 'TOKEN_INVALID' });

    const { tokenId, secret } = parsed;

    const stored = await this.prisma.refreshToken.findUnique({ where: { id: tokenId } });
    if (!stored || stored.revoked_at || stored.expires_at < new Date()) {
      throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
    }

    let valid: boolean;
    try {
      valid = await argon2.verify(stored.secret_hash, secret);
    } catch {
      throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
    }
    if (!valid) throw new UnauthorizedException({ code: 'TOKEN_INVALID' });

    const user = await this.prisma.user.findUnique({ where: { id: stored.user_id } });
    if (!user) throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
    if (user.status === 'suspended') throw new ForbiddenException({ code: 'USER_SUSPENDED' });
    if (user.status === 'blocked') throw new ForbiddenException({ code: 'USER_BLOCKED' });

    let result!: { accessToken: string; refreshToken: string };
    const jwtSecret = this.getJwtSecret();

    await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: { id: tokenId, revoked_at: null, expires_at: { gt: new Date() } },
        data: { revoked_at: new Date() },
      });

      if (revoked.count !== 1) {
        throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
      }

      const refreshToken = await this.createRefreshToken(
        tx,
        user.id,
        stored.device_hint ?? undefined,
      );
      result = {
        accessToken: this.signAccessToken(user.id, user.type, jwtSecret),
        refreshToken,
      };
    });

    return { access_token: result.accessToken, refresh_token: result.refreshToken };
  }

  async logout(userId: string, rawToken: string): Promise<void> {
    const parsed = this.parseRefreshToken(rawToken);
    if (!parsed) throw new UnauthorizedException({ code: 'TOKEN_INVALID' });

    const { tokenId, secret } = parsed;
    const stored = await this.prisma.refreshToken.findUnique({ where: { id: tokenId } });

    if (
      !stored ||
      stored.user_id !== userId ||
      stored.revoked_at ||
      stored.expires_at < new Date()
    ) {
      throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
    }

    let valid: boolean;
    try {
      valid = await argon2.verify(stored.secret_hash, secret);
    } catch {
      throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
    }
    if (!valid) throw new UnauthorizedException({ code: 'TOKEN_INVALID' });

    await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: { id: tokenId, user_id: userId, revoked_at: null, expires_at: { gt: new Date() } },
        data: { revoked_at: new Date() },
      });

      if (revoked.count !== 1) {
        throw new UnauthorizedException({ code: 'TOKEN_INVALID' });
      }

      await this.audit.logWith(tx, { type: 'auth.logout', actor_user_id: userId });
    });
  }

  private async createRefreshToken(
    db: PrismaService | Prisma.TransactionClient,
    userId: string,
    deviceHint?: string,
  ): Promise<string> {
    const secret = randomBytes(32).toString('base64url');
    const secret_hash = await argon2.hash(secret, { type: argon2.argon2id });

    const token = await db.refreshToken.create({
      data: {
        user_id: userId,
        secret_hash,
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        device_hint: deviceHint ? deviceHint.slice(0, 256) : null,
      },
    });

    return `rt_${token.id}.${secret}`;
  }

  private signAccessToken(
    userId: string,
    userType: string,
    jwtSecret = this.getJwtSecret(),
  ): string {
    return jwt.sign({ sub: userId, type: userType }, jwtSecret, {
      expiresIn: '15m',
      algorithm: 'HS256',
    });
  }

  private getJwtSecret(): string {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) throw new Error('JWT_SECRET not configured');
    return jwtSecret;
  }

  private hashOtp(otp: string): string {
    const secret = process.env.OTP_SECRET;
    if (!secret) throw new Error('OTP_SECRET not configured');
    return createHmac('sha256', secret).update(otp).digest('hex');
  }

  private timingSafeCompare(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }

  private parseRefreshToken(raw: string): { tokenId: string; secret: string } | null {
    if (!raw.startsWith('rt_')) return null;
    const withoutPrefix = raw.slice(3);
    const dotIdx = withoutPrefix.indexOf('.');
    if (dotIdx === -1) return null;
    const tokenId = withoutPrefix.slice(0, dotIdx);
    const secret = withoutPrefix.slice(dotIdx + 1);
    const uuidV4ish = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidV4ish.test(tokenId) || secret.length === 0) return null;
    return {
      tokenId,
      secret,
    };
  }
}
