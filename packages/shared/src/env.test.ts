import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { parseEnv } from './env';

describe('parseEnv', () => {
  const schema = z.object({ DATABASE_URL: z.string().url() });

  it('returns the parsed environment when valid', () => {
    const result = parseEnv(schema, { DATABASE_URL: 'postgresql://localhost:5432/db' });
    expect(result).toEqual({ DATABASE_URL: 'postgresql://localhost:5432/db' });
  });

  it('throws an error naming the missing variable', () => {
    expect(() => parseEnv(schema, {})).toThrowError(/Invalid environment:/);
    expect(() => parseEnv(schema, {})).toThrowError(/DATABASE_URL/);
  });

  it('lists every invalid variable in the message', () => {
    const twoVars = z.object({ DATABASE_URL: z.string().url(), API_PORT: z.string().regex(/^\d+$/) });
    try {
      parseEnv(twoVars, { DATABASE_URL: 'not-a-url', API_PORT: 'abc' });
      expect.unreachable('parseEnv should have thrown');
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain('DATABASE_URL');
      expect(message).toContain('API_PORT');
    }
  });
});
