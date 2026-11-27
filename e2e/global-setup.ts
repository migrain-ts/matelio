import { spawn, type ChildProcess } from 'node:child_process';

const KEY = '__matelioE2eWorker';

export default function globalSetup() {
  const worker = spawn('pnpm', ['--filter', '@matelio/worker', 'exec', 'tsx', 'src/main.ts'], {
    env: {
      ...process.env,
      REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
      SMTP_HOST: process.env.SMTP_HOST ?? 'localhost',
      SMTP_PORT: process.env.SMTP_PORT ?? '1026',
      MAIL_FROM: process.env.MAIL_FROM ?? 'Matelio <no-reply@matelio.local>',
    },
    stdio: 'ignore',
  });
  (globalThis as Record<string, unknown>)[KEY] = worker;
}

export function getWorker(): ChildProcess | undefined {
  return (globalThis as Record<string, unknown>)[KEY] as ChildProcess | undefined;
}
