'use client';

import { useState, type FormEvent } from 'react';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    await apiFetch('/auth/magic-link', { method: 'POST', body: { email } });
    setSending(false);
    setSent(true);
  }

  if (sent) {
    return (
      <p className="text-sm text-neutral-600">
        Si cet email a accès à Matelio, un lien de connexion vient de partir. Vérifie ta boîte mail.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-sm flex-col gap-3">
      <Input
        type="email"
        required
        placeholder="email@entreprise.fr"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <Button type="submit" disabled={sending}>
        {sending ? 'Envoi…' : 'Recevoir mon lien de connexion'}
      </Button>
    </form>
  );
}
