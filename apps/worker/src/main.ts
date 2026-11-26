import './bootstrap-env';
import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from './env';
import { processPing } from './ping.processor';

const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });

const worker = new Worker('ping', processPing, { connection });

worker.on('completed', (job) => {
  console.log(`ping job ${job.id} completed -> pong`);
});
worker.on('failed', (job, error) => {
  console.error(`ping job ${job?.id} failed: ${error.message}`);
});

console.log('worker listening on queue "ping"');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void worker.close().then(() => process.exit(0));
  });
}
