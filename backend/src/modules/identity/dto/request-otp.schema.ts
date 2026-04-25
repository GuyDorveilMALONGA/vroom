import { z } from 'zod';

export const requestOtpSchema = z.object({
  phone: z.string().regex(/^\+[1-9]\d{6,14}$/, 'Invalid phone format (E.164 required)'),
});

export type RequestOtpDto = z.infer<typeof requestOtpSchema>;
