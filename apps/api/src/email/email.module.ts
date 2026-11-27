import { Module } from '@nestjs/common';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../env';
import { EmailService } from './email.service';

export const EMAIL_QUEUE = Symbol('EMAIL_QUEUE');

@Module({
  providers: [
    {
      provide: EMAIL_QUEUE,
      useFactory: () =>
        new Queue('email', {
          connection: new Redis(env.REDIS_URL, { maxRetriesPerRequest: null }),
        }),
    },
    {
      provide: EmailService,
      useFactory: (queue: Queue) => new EmailService(queue),
      inject: [EMAIL_QUEUE],
    },
  ],
  exports: [EmailService],
})
export class EmailModule {}
