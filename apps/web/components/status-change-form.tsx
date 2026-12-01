'use client';

import { type FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { statusLabel } from '@/lib/registry';

export interface StatusChangeFormProps {
  assetId: string;
  orgId: string;
  allowedTransitions: string[];
}

export function StatusChangeForm({ assetId, orgId, allowedTransitions }: StatusChangeFormProps) {
  const router = useRouter();
  const [status, setStatus] = useState<'idle' | 'saving' | 'error' | 'forbidden' | 'stale'>('idle');

  if (allowedTransitions.length === 0) {
    return <p className="text-sm text-neutral-500">Aucun changement de statut possible.</p>;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const toStatus = String(data.get('toStatus') ?? '');
    const reason = String(data.get('reason') ?? '').trim();
    if (!toStatus) {
      return;
    }
    setStatus('saving');
    const response = await apiFetch(`/organizations/current/assets/${assetId}/status`, {
      orgId,
      method: 'POST',
      body: { toStatus, ...(reason ? { reason } : {}) },
    });
    if (response.ok) {
      setStatus('idle');
      router.refresh();
    } else if (response.status === 403) {
      setStatus('forbidden');
    } else if (response.status === 409) {
      // La fiche a changé entre-temps : les cibles proposées sont périmées.
      setStatus('stale');
      router.refresh();
    } else {
      setStatus('error');
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select name="toStatus" required defaultValue="" className="max-w-48">
          <option value="" disabled>
            Nouveau statut…
          </option>
          {allowedTransitions.map((value) => (
            <option key={value} value={value}>
              {statusLabel(value)}
            </option>
          ))}
        </Select>
        <Input
          name="reason"
          placeholder="Motif (optionnel)"
          className="max-w-xs"
          maxLength={500}
        />
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? 'Enregistrement…' : 'Changer le statut'}
        </Button>
      </div>
      {status === 'stale' ? (
        <p className="text-sm text-amber-700">
          Le statut a changé entre-temps — les statuts proposés ont été mis à jour, réessayez.
        </p>
      ) : null}
      {status === 'error' ? (
        <p className="text-sm text-red-600">Changement refusé par le serveur.</p>
      ) : null}
      {status === 'forbidden' ? (
        <p className="text-sm text-red-600">Vous n'avez pas les droits pour cette action.</p>
      ) : null}
    </form>
  );
}
