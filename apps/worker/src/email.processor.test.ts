import { describe, expect, it, vi } from 'vitest';
import type { Job } from 'bullmq';
import { processEmail, type EmailJob } from './email.processor';

describe('processEmail', () => {
  it('sends the job payload through the mailer', async () => {
    const mailer = { send: vi.fn().mockResolvedValue(undefined) };
    const job = {
      data: { to: 'a@b.c', subject: 'S', text: 'T', html: '<p>T</p>' },
    } as Job<EmailJob>;

    const result = await processEmail(job, mailer);

    expect(mailer.send).toHaveBeenCalledWith({ to: 'a@b.c', subject: 'S', text: 'T', html: '<p>T</p>' });
    expect(result).toEqual({ delivered: true });
  });
});
