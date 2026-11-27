import './bootstrap-env';
import { Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from './env';
import { processPing } from './ping.processor';
import { processEmail } from './email.processor';

const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });

const workers = [
  new Worker('ping', processPing, { connection }),
  new Worker('email', (job) => processEmail(job), { connection }),
];

for (const worker of workers) {
  worker.on('completed', (job) => {
    console.log(`${worker.name} job ${job.id} completed`);
  });
  worker.on('failed', (job, error) => {
    console.error(`${worker.name} job ${job?.id} failed: ${error.message}`);
  });
}

console.log('worker listening on queues "ping" and "email"');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void Promise.all(workers.map((worker) => worker.close())).then(() => process.exit(0));
  });
}
