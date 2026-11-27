import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';

@Injectable()
export class EmailService {
  constructor(private readonly queue: Pick<Queue, 'add'>) {}

  async enqueueMagicLink(to: string, url: string): Promise<void> {
    await this.queue.add('send', {
      to,
      subject: 'Votre lien de connexion Matelio',
      text: `Bonjour,\n\nConnectez-vous à Matelio : ${url}\n\nCe lien expire dans 15 minutes et ne peut être utilisé qu'une seule fois.`,
    });
  }

  async enqueueInvitation(to: string, url: string, organizationName: string): Promise<void> {
    await this.queue.add('send', {
      to,
      subject: `Invitation à rejoindre ${organizationName} sur Matelio`,
      text: `Bonjour,\n\nVous êtes invité à rejoindre ${organizationName} sur Matelio : ${url}\n\nCe lien expire dans 15 minutes et ne peut être utilisé qu'une seule fois.`,
    });
  }
}
