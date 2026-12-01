'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { lostKeys } from '@/lib/custom-fields';

export interface CategoryFieldRow {
  key: string;
  label: string;
  type: 'TEXT' | 'NUMBER' | 'DATE' | 'BOOLEAN' | 'SELECT';
  required: boolean;
  options: string[];
  trackedForAlerts: boolean;
  position: number;
}

export interface CategoryFormValues {
  name: string;
  kind: 'PHYSICAL' | 'NON_PHYSICAL';
  fields: CategoryFieldRow[];
}

const FIELD_TYPES: { value: CategoryFieldRow['type']; label: string }[] = [
  { value: 'TEXT', label: 'Texte' },
  { value: 'NUMBER', label: 'Nombre' },
  { value: 'DATE', label: 'Date' },
  { value: 'BOOLEAN', label: 'Case à cocher' },
  { value: 'SELECT', label: 'Liste' },
];

export function CategoryForm({
  orgId,
  mode,
  categoryId,
  initial,
}: {
  orgId: string;
  mode: 'create' | 'edit';
  categoryId?: string;
  initial?: Partial<CategoryFormValues>;
}) {
  const router = useRouter();
  const [fields, setFields] = useState<CategoryFieldRow[]>(initial?.fields ?? []);
  const [kind, setKind] = useState(initial?.kind ?? 'PHYSICAL');
  const [status, setStatus] = useState<'idle' | 'saving' | 'error' | 'forbidden'>('idle');
  const [error, setError] = useState('');

  function updateField(index: number, patch: Partial<CategoryFieldRow>) {
    setFields((current) =>
      current.map((field, i) => (i === index ? { ...field, ...patch } : field)),
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      name: String(data.get('name') ?? '').trim(),
      kind,
      fields: fields.map((field, position) => ({
        key: field.key.trim(),
        label: field.label.trim(),
        type: field.type,
        required: field.required,
        options: field.type === 'SELECT' ? field.options : [],
        trackedForAlerts: field.type === 'DATE' ? field.trackedForAlerts : false,
        position,
      })),
    };
    setStatus('saving');
    setError('');
    const keyPattern = /^[a-z][a-z0-9_]*$/;
    const invalidKey = body.fields.find((field) => !keyPattern.test(field.key));
    if (invalidKey) {
      setError(
        `Clé invalide : « ${invalidKey.key} » — minuscules, chiffres et underscore, en commençant par une lettre.`,
      );
      setStatus('error');
      return;
    }
    const keys = body.fields.map((field) => field.key);
    const duplicateKey = keys.find((key, index) => keys.indexOf(key) !== index);
    if (duplicateKey) {
      setError(`Clé en double : ${duplicateKey}`);
      setStatus('error');
      return;
    }
    if (mode === 'edit') {
      const lost = lostKeys(
        (initial?.fields ?? []).map((field) => field.key),
        body.fields.map((field) => field.key),
      );
      if (lost.length > 0) {
        const confirmed = window.confirm(
          `Les champs retirés ou renommés (${lost.join(', ')}) perdront les valeurs stockées sur les actifs à leur prochaine modification. Continuer ?`,
        );
        if (!confirmed) {
          setStatus('idle');
          return;
        }
      }
    }
    const response = await apiFetch(
      mode === 'create'
        ? '/organizations/current/categories'
        : `/organizations/current/categories/${categoryId}`,
      { orgId, method: mode === 'create' ? 'POST' : 'PATCH', body },
    );
    if (response.ok) {
      setStatus('idle');
      setFields([]);
      if (mode === 'create') {
        (event.target as HTMLFormElement).reset();
        setKind('PHYSICAL');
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
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Nom *</span>
          <Input name="name" required maxLength={80} defaultValue={initial?.name ?? ''} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Type d&apos;actifs</span>
          <Select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
            <option value="PHYSICAL">Physique</option>
            <option value="NON_PHYSICAL">Non physique</option>
          </Select>
        </label>
      </div>

      <fieldset className="rounded-md border border-neutral-200 p-4">
        <legend className="px-1 text-sm font-medium">Champs personnalisés</legend>
        {fields.length > 0 ? (
          <div className="flex flex-col gap-3">
            {fields.map((field, index) => (
              <div key={index} className="flex flex-wrap items-end gap-2">
                <label className="flex flex-col gap-1 text-xs">
                  <span>Clé (a-z, 0-9, _)</span>
                  <Input
                    value={field.key}
                    onChange={(event) => updateField(index, { key: event.target.value })}
                    className="w-40 font-mono"
                    maxLength={60}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span>Libellé</span>
                  <Input
                    value={field.label}
                    onChange={(event) => updateField(index, { label: event.target.value })}
                    className="w-44"
                    maxLength={80}
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span>Type</span>
                  <Select
                    value={field.type}
                    onChange={(event) =>
                      updateField(index, { type: event.target.value as CategoryFieldRow['type'] })
                    }
                  >
                    {FIELD_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </Select>
                </label>
                {field.type === 'SELECT' ? (
                  <label className="flex flex-col gap-1 text-xs">
                    <span>Options (séparées par des virgules)</span>
                    <Input
                      value={field.options.join(', ')}
                      onChange={(event) =>
                        updateField(index, {
                          options: event.target.value.split(',').map((o) => o.trim()),
                        })
                      }
                      className="w-56"
                    />
                  </label>
                ) : null}
                <label className="flex items-center gap-1 pb-2 text-xs">
                  <input
                    type="checkbox"
                    checked={field.required}
                    onChange={(event) => updateField(index, { required: event.target.checked })}
                    className="h-3.5 w-3.5"
                  />
                  Requis
                </label>
                <label
                  className="flex items-center gap-1 pb-2 text-xs"
                  title={field.type !== 'DATE' ? 'Réservé aux champs de type date' : undefined}
                >
                  <input
                    type="checkbox"
                    checked={field.type === 'DATE' && field.trackedForAlerts}
                    disabled={field.type !== 'DATE'}
                    onChange={(event) =>
                      updateField(index, { trackedForAlerts: event.target.checked })
                    }
                    className="h-3.5 w-3.5"
                  />
                  Suivi pour alertes
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setFields((current) => current.filter((_, i) => i !== index))}
                >
                  Retirer
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-neutral-500">Aucun champ personnalisé.</p>
        )}
        <div className="mt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              setFields((current) => [
                ...current,
                {
                  key: '',
                  label: '',
                  type: 'TEXT',
                  required: false,
                  options: [],
                  trackedForAlerts: false,
                  position: current.length,
                },
              ])
            }
          >
            Ajouter un champ
          </Button>
        </div>
      </fieldset>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving'
            ? 'Enregistrement…'
            : mode === 'create'
              ? 'Créer la catégorie'
              : 'Enregistrer'}
        </Button>
        {status === 'forbidden' ? (
          <p className="text-sm text-red-600">Droits insuffisants.</p>
        ) : null}
        {status === 'error' ? <p className="text-sm text-red-600">{error}</p> : null}
      </div>
    </form>
  );
}

export function CategoryArchiveButton({ orgId, categoryId }: { orgId: string; categoryId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function archive() {
    setBusy(true);
    setError('');
    const response = await apiFetch(`/organizations/current/categories/${categoryId}/archive`, {
      orgId,
      method: 'POST',
    });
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
        {busy ? 'Archivage…' : 'Archiver'}
      </Button>
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </span>
  );
}
