import type { Job } from 'bullmq';
import type { Mailer, MailPayload } from './mailer';

export type EmailJob = MailPayload;

let defaultMailer: Mailer | undefined;

export async function processEmail(job: Job<EmailJob>, mailer?: Mailer): Promise<{ delivered: true }> {
  const resolved = mailer ?? (defaultMailer ??= (await import('./mailer')).createMailer());
  await resolved.send(job.data);
  return { delivered: true };
}
