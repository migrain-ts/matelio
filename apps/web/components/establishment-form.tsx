'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

function useSubmitStatus() {
  const router = useRouter();
  const [status, setStatus] = useState<'idle' | 'saving' | 'error' | 'forbidden'>('idle');
  const [error, setError] = useState('');
  return { router, status, setStatus, error, setError };
}

function StatusMessages({ status, error }: { status: string; error: string }) {
  return (
    <>
      {status === 'forbidden' ? (
        <p className="text-sm text-red-600">Droits insuffisants.</p>
      ) : null}
      {status === 'error' ? <p className="text-sm text-red-600">{error}</p> : null}
    </>
  );
}

export interface LocationOption {
  id: string;
  name: string;
  establishmentName: string;
}

export function EstablishmentForm({
  orgId,
  mode,
  establishmentId,
  initial,
}: {
  orgId: string;
  mode: 'create' | 'edit';
  establishmentId?: string;
  initial?: { name: string; address: string | null; description: string | null };
}) {
  const { router, status, setStatus, error, setError } = useSubmitStatus();
  const isCreate = mode === 'create';

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    const address = String(data.get('address') ?? '').trim();
    const description = String(data.get('description') ?? '').trim();
    setStatus('saving');
    setError('');
    const response = await apiFetch(
      isCreate
        ? '/organizations/current/establishments'
        : `/organizations/current/establishments/${establishmentId}`,
      {
        orgId,
        method: isCreate ? 'POST' : 'PATCH',
        body: { name, ...(address ? { address } : {}), ...(description ? { description } : {}) },
      },
    );
    if (response.ok) {
      setStatus('idle');
      if (isCreate) {
        form.reset();
      }
      router.refresh();
      return;
    }
    if (response.status === 403) {
      setStatus('forbidden');
      return;
    }
    const problem = (await response.json().catch(() => null)) as { message?: string } | null;
    setError(problem?.message ?? 'Une erreur est survenue.');
    setStatus('error');
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Nom *</span>
          <Input
            name="name"
            required
            maxLength={80}
            defaultValue={initial?.name ?? ''}
            placeholder={isCreate ? 'Siège, atelier Nord…' : undefined}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Adresse</span>
          <Input name="address" maxLength={200} defaultValue={initial?.address ?? ''} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Description</span>
          <Input name="description" maxLength={500} defaultValue={initial?.description ?? ''} />
        </label>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving'
            ? 'Enregistrement…'
            : isCreate
              ? 'Créer l’établissement'
              : 'Enregistrer'}
        </Button>
        <StatusMessages status={status} error={error} />
      </div>
    </form>
  );
}

export function LocationForm({
  orgId,
  mode,
  locationId,
  establishments,
  locations,
  initial,
}: {
  orgId: string;
  mode: 'create' | 'edit';
  locationId?: string;
  establishments: { id: string; name: string }[];
  locations: LocationOption[];
  initial?: {
    name: string;
    description: string | null;
    establishmentId: string | null;
    parentId: string | null;
  };
}) {
  const { router, status, setStatus, error, setError } = useSubmitStatus();
  const isCreate = mode === 'create';

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get('name') ?? '').trim();
    const description = String(data.get('description') ?? '').trim();
    const establishmentId = String(data.get('establishmentId') ?? '');
    const parentId = String(data.get('parentId') ?? '');
    setStatus('saving');
    setError('');
    const response = await apiFetch(
      isCreate
        ? '/organizations/current/locations'
        : `/organizations/current/locations/${locationId}`,
      {
        orgId,
        method: isCreate ? 'POST' : 'PATCH',
        body: {
          name,
          ...(description ? { description } : {}),
          ...(establishmentId ? { establishmentId } : {}),
          ...(parentId ? { parentId } : {}),
        },
      },
    );
    if (response.ok) {
      setStatus('idle');
      if (isCreate) {
        form.reset();
      }
      router.refresh();
      return;
    }
    if (response.status === 403) {
      setStatus('forbidden');
      return;
    }
    const problem = (await response.json().catch(() => null)) as { message?: string } | null;
    setError(problem?.message ?? 'Création impossible.');
    setStatus('error');
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Nom de l&apos;emplacement *</span>
          <Input
            name="name"
            required
            maxLength={80}
            defaultValue={initial?.name ?? ''}
            placeholder={isCreate ? 'Salle serveur…' : undefined}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Établissement</span>
          <Select name="establishmentId" defaultValue={initial?.establishmentId ?? ''}>
            <option value="">Aucun</option>
            {establishments.map((establishment) => (
              <option key={establishment.id} value={establishment.id}>
                {establishment.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Emplacement parent</span>
          <Select name="parentId" defaultValue={initial?.parentId ?? ''}>
            <option value="">Aucun (racine)</option>
            {locations
              .filter((location) => location.id !== locationId)
              .map((location) => (
                <option key={location.id} value={location.id}>
                  {location.establishmentName} — {location.name}
                </option>
              ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Description</span>
          <Input name="description" maxLength={500} defaultValue={initial?.description ?? ''} />
        </label>
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving' ? 'Enregistrement…' : isCreate ? 'Créer' : 'Enregistrer'}
        </Button>
      </div>
      <StatusMessages status={status} error={error} />
    </form>
  );
}

export function ArchiveButton({
  orgId,
  endpoint,
  label,
}: {
  orgId: string;
  endpoint: string;
  label: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function archive() {
    setBusy(true);
    setError('');
    const response = await apiFetch(endpoint, { orgId, method: 'POST' });
    setBusy(false);
    if (response.ok) {
      router.refresh();
    } else {
      const problem = (await response.json().catch(() => null)) as { message?: string } | null;
      setError(problem?.message ?? 'Archivage impossible.');
    }
  }

  return (
    <span className="flex items-center gap-2">
      <Button type="button" variant="ghost" size="sm" onClick={archive} disabled={busy}>
        {busy ? 'Archivage…' : label}
      </Button>
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </span>
  );
}
