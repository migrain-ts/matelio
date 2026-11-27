import { z } from 'zod';
import { parseEnv } from '@matelio/shared';

const envSchema = z.object({
  REDIS_URL: z.string().url(),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().min(1),
});

export type WorkerEnv = z.infer<typeof envSchema>;

export const env: WorkerEnv = parseEnv(envSchema, process.env);
