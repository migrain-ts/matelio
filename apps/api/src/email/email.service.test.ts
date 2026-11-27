import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmailService } from './email.service';

describe('EmailService', () => {
  const add = vi.fn();
  let service: EmailService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new EmailService({ add } as never);
  });

  it('enqueues a magic-link email containing the url', async () => {
    await service.enqueueMagicLink('a@b.c', 'http://x/verify?t=1');
    expect(add).toHaveBeenCalledTimes(1);
    const [name, job] = add.mock.calls[0] as [string, { to: string; subject: string; text: string }];
    expect(name).toBe('send');
    expect(job.to).toBe('a@b.c');
    expect(job.subject).toContain('Matelio');
    expect(job.text).toContain('http://x/verify?t=1');
  });

  it('enqueues an invitation email containing the url and the organization name', async () => {
    await service.enqueueInvitation('a@b.c', 'http://x/verify?t=2', 'Acme');
    const [, job] = add.mock.calls[0] as [string, { text: string }];
    expect(job.text).toContain('http://x/verify?t=2');
    expect(job.text).toContain('Acme');
  });
});
