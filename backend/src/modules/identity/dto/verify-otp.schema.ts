import { z } from 'zod';

export const verifyOtpSchema = z.object({
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/),
  code: z.string().regex(/^\d{6}$/, '6-digit code required'),
  device_hint: z.string().max(512).optional(),
});

export type VerifyOtpDto = z.infer<typeof verifyOtpSchema>;
