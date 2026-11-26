import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HealthService } from './health.service';

vi.mock('@matelio/database', () => ({
  checkDatabase: vi.fn(),
}));

import { checkDatabase } from '@matelio/database';

describe('HealthService', () => {
  let service: HealthService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new HealthService();
  });

  it('reports ok/up when the database answers', async () => {
    vi.mocked(checkDatabase).mockResolvedValue(true);
    expect(await service.getStatus()).toEqual({ status: 'ok', db: 'up' });
  });

  it('reports degraded/down when the database is unreachable', async () => {
    vi.mocked(checkDatabase).mockResolvedValue(false);
    expect(await service.getStatus()).toEqual({ status: 'degraded', db: 'down' });
  });
});
