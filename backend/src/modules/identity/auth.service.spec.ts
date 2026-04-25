import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, HttpException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

vi.mock('argon2', () => ({
  hash: vi.fn().mockResolvedValue('$argon2id$mock-hash'),
  verify: vi.fn().mockResolvedValue(true),
  argon2id: 2,
}));

vi.mock('jsonwebtoken', () => ({
  sign: vi.fn().mockReturnValue('mock-access-token'),
  verify: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Prisma mock
// ---------------------------------------------------------------------------

const makePrisma = () => ({
  otpChallenge: {
    count: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
  refreshToken: {
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  auditEvent: { create: vi.fn() },
  $transaction: vi.fn(),
});

// ---------------------------------------------------------------------------
// Audit + SMS mocks
// ---------------------------------------------------------------------------

const makeAudit = () => ({
  log: vi.fn().mockResolvedValue(undefined),
  logWith: vi.fn().mockResolvedValue(undefined),
});
const makeSms = () => ({ send: vi.fn().mockResolvedValue(undefined) });

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const PHONE = '+221770001234';
const CODE = '123456';
const HMAC_HEX = 'a'.repeat(64); // fake hash - timingSafeCompare always false unless we match

function makeService(prisma: ReturnType<typeof makePrisma>) {
  const audit = makeAudit();
  const sms = makeSms();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const svc = new AuthService(prisma as any, audit as any, sms as any);
  return { svc, audit, sms };
}

beforeEach(() => {
  process.env.OTP_SECRET = 'test-otp-secret-32bytes-minimum!!';
  process.env.JWT_SECRET = 'test-jwt-secret-32bytes-minimum!!';
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// requestOtp
// ---------------------------------------------------------------------------

describe('requestOtp', () => {
  it('throws OTP_RATE_LIMIT when >= 10 OTPs in last hour', async () => {
    const prisma = makePrisma();
    prisma.otpChallenge.count.mockResolvedValue(10);
    const { svc } = makeService(prisma);

    await expect(svc.requestOtp(PHONE)).rejects.toThrow(HttpException);
    const err = await svc.requestOtp(PHONE).catch((e: HttpException) => e);
    expect((err as HttpException).getResponse()).toMatchObject({ code: 'OTP_RATE_LIMIT' });
    expect((err as HttpException).getStatus()).toBe(429);
    expect(prisma.otpChallenge.create).not.toHaveBeenCalled();
  });

  it('creates OTP challenge and sends SMS when under rate limit', async () => {
    const prisma = makePrisma();
    prisma.otpChallenge.count.mockResolvedValue(0);
    prisma.otpChallenge.create.mockResolvedValue({});
    const { svc, sms } = makeService(prisma);

    await svc.requestOtp(PHONE);

    expect(prisma.otpChallenge.create).toHaveBeenCalledOnce();
    const created = prisma.otpChallenge.create.mock.calls[0][0].data;
    expect(created.phone).toBe(PHONE);
    expect(created.code_hash).not.toContain(CODE); // never stores OTP in clear
    expect(typeof created.code_hash).toBe('string');
    expect(sms.send).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// verifyOtp
// ---------------------------------------------------------------------------

describe('verifyOtp', () => {
  it('throws OTP_EXPIRED when no active challenge found', async () => {
    const prisma = makePrisma();
    prisma.otpChallenge.findFirst.mockResolvedValue(null);
    const { svc } = makeService(prisma);

    await expect(svc.verifyOtp(PHONE, CODE)).rejects.toMatchObject({
      response: { code: 'OTP_EXPIRED' },
    });
  });

  it('throws OTP_LOCKED when challenge already at 3 attempts', async () => {
    const prisma = makePrisma();
    prisma.otpChallenge.findFirst.mockResolvedValue({
      id: 'otp-1',
      attempts: 3,
      code_hash: HMAC_HEX,
    });
    const { svc } = makeService(prisma);

    await expect(svc.verifyOtp(PHONE, CODE)).rejects.toMatchObject({
      response: { code: 'OTP_LOCKED' },
    });
  });

  it('increments attempts on wrong OTP and returns OTP_INVALID with attempts_remaining', async () => {
    const prisma = makePrisma();
    prisma.otpChallenge.findFirst.mockResolvedValue({
      id: 'otp-1',
      attempts: 0,
      // code_hash does not match any real HMAC of CODE (different OTP_SECRET required)
      code_hash: 'b'.repeat(64),
    });
    prisma.otpChallenge.update.mockResolvedValue({});
    const { svc, audit } = makeService(prisma);

    await expect(svc.verifyOtp(PHONE, CODE)).rejects.toMatchObject({
      response: { code: 'OTP_INVALID', attempts_remaining: 2 },
    });
    expect(prisma.otpChallenge.update).toHaveBeenCalledWith({
      where: { id: 'otp-1' },
      data: { attempts: 1 },
    });
    expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({ type: 'auth.otp.failed' }));
  });

  it('locks OTP when 3rd wrong attempt is reached', async () => {
    const prisma = makePrisma();
    prisma.otpChallenge.findFirst.mockResolvedValue({
      id: 'otp-1',
      attempts: 2,
      code_hash: 'b'.repeat(64),
    });
    prisma.otpChallenge.update.mockResolvedValue({});
    const { svc } = makeService(prisma);

    const err = await svc.verifyOtp(PHONE, CODE).catch((e: unknown) => e);
    expect((err as HttpException).getResponse()).toMatchObject({ code: 'OTP_LOCKED' });
    expect((err as HttpException).getStatus()).toBe(429);
  });

  it('creates new rider + rider_profile on valid OTP for unknown phone', async () => {
    // Use real HMAC so timingSafeCompare succeeds
    const { createHmac } = await import('crypto');
    const realHash = createHmac('sha256', process.env.OTP_SECRET!).update(CODE).digest('hex');

    const prisma = makePrisma();
    prisma.otpChallenge.findFirst.mockResolvedValue({
      id: 'otp-1',
      attempts: 0,
      code_hash: realHash,
    });
    const newUser = { id: 'user-1', type: 'rider', status: 'active', phone: PHONE };
    prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
      prisma.otpChallenge.update.mockResolvedValue({});
      prisma.user.findUnique.mockResolvedValue(null); // unknown phone
      prisma.user.create.mockResolvedValue(newUser);
      prisma.refreshToken.create.mockResolvedValue({ id: 'rt-1' });
      await fn(prisma);
    });
    prisma.refreshToken.create.mockResolvedValue({ id: 'rt-1' });
    const { svc, audit } = makeService(prisma);

    const result = await svc.verifyOtp(PHONE, CODE);

    expect(result).toMatchObject({ access_token: 'mock-access-token', user_type: 'rider' });
    expect(result.refresh_token).toMatch(/^rt_/);
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ type: 'rider', phone: PHONE }),
      }),
    );
    expect(audit.logWith).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({
        type: 'auth.otp.verified',
        payload: expect.objectContaining({ phone_last4: '1234', is_new: true }),
      }),
    );
  });

  it('audit payload does not contain full phone, OTP code, or token', async () => {
    const { createHmac } = await import('crypto');
    const realHash = createHmac('sha256', process.env.OTP_SECRET!).update(CODE).digest('hex');

    const prisma = makePrisma();
    prisma.otpChallenge.findFirst.mockResolvedValue({
      id: 'otp-1',
      attempts: 0,
      code_hash: realHash,
    });
    prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', type: 'rider', status: 'active' });
      prisma.refreshToken.create.mockResolvedValue({ id: 'rt-1' });
      await fn(prisma);
    });
    prisma.refreshToken.create.mockResolvedValue({ id: 'rt-1' });
    const { svc, audit } = makeService(prisma);

    await svc.verifyOtp(PHONE, CODE);

    const auditCall = audit.logWith.mock.calls[0][1];
    const payloadStr = JSON.stringify(auditCall.payload ?? {});
    expect(payloadStr).not.toContain(PHONE);
    expect(payloadStr).not.toContain(CODE);
    // refresh_token not in audit
    expect(auditCall).not.toHaveProperty('refresh_token');
  });

  it('keeps refresh token creation and verified audit inside the same transaction', async () => {
    const { createHmac } = await import('crypto');
    const realHash = createHmac('sha256', process.env.OTP_SECRET!).update(CODE).digest('hex');

    const prisma = makePrisma();
    prisma.otpChallenge.findFirst.mockResolvedValue({
      id: 'otp-1',
      attempts: 0,
      code_hash: realHash,
    });
    const newUser = { id: 'user-1', type: 'rider', status: 'active', phone: PHONE };
    prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(newUser);
      prisma.refreshToken.create.mockResolvedValue({ id: '550e8400-e29b-41d4-a716-446655440000' });
      await fn(prisma);
    });
    const { svc, audit } = makeService(prisma);

    await svc.verifyOtp(PHONE, CODE);

    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(prisma.refreshToken.create).toHaveBeenCalledOnce();
    expect(audit.logWith).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ type: 'auth.otp.verified' }),
    );
  });

  it('propagates audit failure during verifyOtp transaction', async () => {
    const { createHmac } = await import('crypto');
    const realHash = createHmac('sha256', process.env.OTP_SECRET!).update(CODE).digest('hex');

    const prisma = makePrisma();
    prisma.otpChallenge.findFirst.mockResolvedValue({
      id: 'otp-1',
      attempts: 0,
      code_hash: realHash,
    });
    prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', type: 'rider', status: 'active' });
      prisma.refreshToken.create.mockResolvedValue({ id: '550e8400-e29b-41d4-a716-446655440000' });
      await fn(prisma);
    });
    const { svc, audit } = makeService(prisma);
    audit.logWith.mockRejectedValueOnce(new Error('audit down'));

    await expect(svc.verifyOtp(PHONE, CODE)).rejects.toThrow('audit down');
  });

  it('throws USER_SUSPENDED for a suspended user', async () => {
    const { createHmac } = await import('crypto');
    const realHash = createHmac('sha256', process.env.OTP_SECRET!).update(CODE).digest('hex');

    const prisma = makePrisma();
    prisma.otpChallenge.findFirst.mockResolvedValue({
      id: 'otp-1',
      attempts: 0,
      code_hash: realHash,
    });
    prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<void>) => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', status: 'suspended' });
      await fn(prisma);
    });
    const { svc } = makeService(prisma);

    await expect(svc.verifyOtp(PHONE, CODE)).rejects.toBeInstanceOf(ForbiddenException);
  });
});

// ---------------------------------------------------------------------------
// refresh
// ---------------------------------------------------------------------------

describe('refresh', () => {
  const TOKEN_ID = '550e8400-e29b-41d4-a716-446655440000';
  const SECRET = 'secret-random-256bits';
  const RAW_TOKEN = `rt_${TOKEN_ID}.${SECRET}`;

  it('throws TOKEN_INVALID for malformed token', async () => {
    const prisma = makePrisma();
    const { svc } = makeService(prisma);

    await expect(svc.refresh('invalid')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(svc.refresh('rt_noDot')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('throws TOKEN_INVALID for non-UUID refresh token id or empty secret', async () => {
    const prisma = makePrisma();
    const { svc } = makeService(prisma);

    await expect(svc.refresh('rt_not-a-uuid.secret')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(svc.refresh(`rt_${TOKEN_ID}.`)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.refreshToken.findUnique).not.toHaveBeenCalled();
  });

  it('throws TOKEN_INVALID for revoked token', async () => {
    const prisma = makePrisma();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: TOKEN_ID,
      user_id: 'user-1',
      secret_hash: '$argon2id$mock-hash',
      expires_at: new Date(Date.now() + 1000),
      revoked_at: new Date(), // already revoked
      device_hint: null,
    });
    const { svc } = makeService(prisma);

    await expect(svc.refresh(RAW_TOKEN)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('throws TOKEN_INVALID for expired token', async () => {
    const prisma = makePrisma();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: TOKEN_ID,
      user_id: 'user-1',
      secret_hash: '$argon2id$mock-hash',
      expires_at: new Date(Date.now() - 1000), // expired
      revoked_at: null,
      device_hint: null,
    });
    const { svc } = makeService(prisma);

    await expect(svc.refresh(RAW_TOKEN)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rotates tokens on valid refresh: old revoked, new pair issued', async () => {
    const prisma = makePrisma();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: TOKEN_ID,
      user_id: 'user-1',
      secret_hash: '$argon2id$mock-hash',
      expires_at: new Date(Date.now() + 86400000),
      revoked_at: null,
      device_hint: null,
    });
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', type: 'rider', status: 'active' });
    prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<unknown>) => {
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      prisma.refreshToken.create.mockResolvedValue({ id: 'rt-new' });
      return fn(prisma);
    });
    const { svc } = makeService(prisma);

    const result = await svc.refresh(RAW_TOKEN);

    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { id: TOKEN_ID, revoked_at: null, expires_at: { gt: expect.any(Date) } },
      data: { revoked_at: expect.any(Date) },
    });
    expect(result.access_token).toBe('mock-access-token');
    expect(result.refresh_token).toMatch(/^rt_/);
  });

  it('rejects old refresh token after rotation (revoked_at set)', async () => {
    const prisma = makePrisma();
    // Second use: token is now revoked
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: TOKEN_ID,
      user_id: 'user-1',
      secret_hash: '$argon2id$mock-hash',
      expires_at: new Date(Date.now() + 86400000),
      revoked_at: new Date(), // revoked by previous rotation
      device_hint: null,
    });
    const { svc } = makeService(prisma);

    await expect(svc.refresh(RAW_TOKEN)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects refresh when atomic revoke loses the race', async () => {
    const prisma = makePrisma();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: TOKEN_ID,
      user_id: 'user-1',
      secret_hash: '$argon2id$mock-hash',
      expires_at: new Date(Date.now() + 86400000),
      revoked_at: null,
      device_hint: null,
    });
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1', type: 'rider', status: 'active' });
    prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<unknown>) => {
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 0 });
      return fn(prisma);
    });
    const { svc } = makeService(prisma);

    await expect(svc.refresh(RAW_TOKEN)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// logout
// ---------------------------------------------------------------------------

describe('logout', () => {
  const USER_ID = 'user-1';
  const TOKEN_ID = '550e8400-e29b-41d4-a716-446655440000';
  const RAW_TOKEN = `rt_${TOKEN_ID}.someSecret`;

  it('revokes the provided refresh token', async () => {
    const prisma = makePrisma();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: TOKEN_ID,
      user_id: USER_ID,
      revoked_at: null,
      secret_hash: '$argon2id$mock-hash',
      expires_at: new Date(Date.now() + 86400000),
    });
    prisma.$transaction.mockImplementation(async (fn: (tx: typeof prisma) => Promise<unknown>) => {
      prisma.refreshToken.updateMany.mockResolvedValue({ count: 1 });
      return fn(prisma);
    });
    const { svc, audit } = makeService(prisma);

    await svc.logout(USER_ID, RAW_TOKEN);

    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        id: TOKEN_ID,
        user_id: USER_ID,
        revoked_at: null,
        expires_at: { gt: expect.any(Date) },
      },
      data: { revoked_at: expect.any(Date) },
    });
    expect(audit.logWith).toHaveBeenCalledWith(
      prisma,
      expect.objectContaining({ type: 'auth.logout', actor_user_id: USER_ID }),
    );
  });

  it('throws TOKEN_INVALID when refresh token belongs to another user', async () => {
    const prisma = makePrisma();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: TOKEN_ID,
      user_id: 'other-user',
      revoked_at: null,
    });
    const { svc } = makeService(prisma);

    await expect(svc.logout(USER_ID, RAW_TOKEN)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
  });

  it('throws TOKEN_INVALID when refresh token already revoked', async () => {
    const prisma = makePrisma();
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: TOKEN_ID,
      user_id: USER_ID,
      revoked_at: new Date(),
    });
    const { svc } = makeService(prisma);

    await expect(svc.logout(USER_ID, RAW_TOKEN)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('throws TOKEN_INVALID for malformed logout refresh token before DB lookup', async () => {
    const prisma = makePrisma();
    const { svc } = makeService(prisma);

    await expect(svc.logout(USER_ID, 'rt_not-a-uuid.secret')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.refreshToken.findUnique).not.toHaveBeenCalled();
  });
});
