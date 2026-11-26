import { describe, expect, it } from 'vitest';
import type { Job } from 'bullmq';
import { processPing } from './ping.processor';

describe('processPing', () => {
  it('resolves pong with a parseable ISO timestamp', async () => {
    const result = await processPing({} as Job);
    expect(result.pong).toBe(true);
    expect(Number.isNaN(Date.parse(result.at))).toBe(false);
  });
});
