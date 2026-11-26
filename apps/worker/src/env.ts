import { z } from 'zod';
import { parseEnv } from '@matelio/shared';

const envSchema = z.object({
  REDIS_URL: z.string().url(),
});

export type WorkerEnv = z.infer<typeof envSchema>;

export const env: WorkerEnv = parseEnv(envSchema, process.env);
