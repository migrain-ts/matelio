import type { Job } from 'bullmq';

export async function processPing(_job: Job): Promise<{ pong: true; at: string }> {
  return { pong: true, at: new Date().toISOString() };
}
