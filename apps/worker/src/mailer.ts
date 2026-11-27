import nodemailer from 'nodemailer';
import { env } from './env';

export interface MailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface Mailer {
  send(payload: MailPayload): Promise<void>;
}

export function createMailer(): Mailer {
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD ?? '' } } : {}),
  });
  return {
    async send(payload) {
      await transporter.sendMail({ from: env.MAIL_FROM, ...payload });
    },
  };
}
