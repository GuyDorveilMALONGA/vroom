import { z } from 'zod';

export const refreshSchema = z.object({
  refresh_token: z.string().startsWith('rt_'),
});

export type RefreshDto = z.infer<typeof refreshSchema>;
