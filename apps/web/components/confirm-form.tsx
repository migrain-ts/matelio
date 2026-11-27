'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';

export function ConfirmForm({ token }: { token: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<'idle' | 'sending' | 'error'>('idle');

  async function onConfirm() {
    setStatus('sending');
    try {
      const response = await apiFetch('/auth/verify', { method: 'POST', body: { token } });
      if (response.ok) {
        router.push('/');
        return;
      }
      setStatus('error');
    } catch {
      setStatus('error');
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <Button onClick={onConfirm} disabled={status === 'sending'}>
        {status === 'sending' ? 'Connexion…' : 'Se connecter'}
      </Button>
      {status === 'error' ? (
        <p className="text-sm text-red-600">
          Ce lien est invalide ou a expiré.{' '}
          <a href="/login" className="underline">
            Demander un nouveau lien
          </a>
        </p>
      ) : null}
    </div>
  );
}
