import { z } from 'zod';
import { parseEnv } from '@matelio/shared';

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  API_PORT: z.coerce.number().int().positive().default(3001),
  API_PUBLIC_URL: z.string().url().default('http://localhost:3001'),
  WEB_ORIGIN: z.string().url(),
});

export type ApiEnv = z.infer<typeof envSchema>;

export const env: ApiEnv = parseEnv(envSchema, process.env);
