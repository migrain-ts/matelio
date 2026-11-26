import { Injectable } from '@nestjs/common';
import { checkDatabase } from '@matelio/database';

export type HealthStatus =
  | { status: 'ok'; db: 'up' }
  | { status: 'degraded'; db: 'down' };

@Injectable()
export class HealthService {
  async getStatus(): Promise<HealthStatus> {
    const up = await checkDatabase();
    return up ? { status: 'ok', db: 'up' } : { status: 'degraded', db: 'down' };
  }
}
