import { z } from 'zod';

export const logoutSchema = z.object({
  refresh_token: z.string().startsWith('rt_'),
});

export type LogoutDto = z.infer<typeof logoutSchema>;
