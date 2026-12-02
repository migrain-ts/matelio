'use client';

import { type FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { CategoryFieldDef } from '@/lib/registry';

export interface AssetFormValues {
  name: string;
  categoryId: string | null;
  establishmentId: string | null;
  locationId: string | null;
  internalRef: string | null;
  serialNumber: string | null;
  description: string | null;
  brand: string | null;
  model: string | null;
  manufacturer: string | null;
  purchaseDate: string | null;
  purchasePriceCents: number | null;
  currency: string | null;
  supplierName: string | null;
  warrantyEndDate: string | null;
  notes: string | null;
  customFields: Record<string, unknown>;
}

export interface AssetFormProps {
  orgId: string;
  mode: 'create' | 'edit';
  categories: { id: string; name: string; fields: CategoryFieldDef[] }[];
  establishments?: { id: string; name: string }[];
  locations?: { id: string; name: string; establishmentName: string }[];
  assetId?: string;
  initial?: Partial<AssetFormValues>;
}

function toDateInput(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : '';
}

function priceToInput(cents: number | null | undefined): string {
  return cents === null || cents === undefined ? '' : String(cents / 100);
}

export function AssetForm({
  orgId,
  mode,
  categories,
  establishments,
  locations,
  assetId,
  initial,
}: AssetFormProps) {
  const router = useRouter();
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? '');
  const [establishmentId, setEstablishmentId] = useState(initial?.establishmentId ?? '');
  const [locationId, setLocationId] = useState(initial?.locationId ?? '');
  const [status, setStatus] = useState<'idle' | 'saving' | 'error' | 'forbidden'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const fields = categories.find((category) => category.id === categoryId)?.fields ?? [];
  const isCreate = mode === 'create';
  const establishmentName = (establishments ?? []).find(
    (establishment) => establishment.id === establishmentId,
  )?.name;
  const visibleLocations = (locations ?? []).filter(
    (location) => !establishmentId || location.establishmentName === establishmentName,
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const optionalText = (key: string) => {
      const value = String(data.get(key) ?? '').trim();
      return value || null;
    };
    const customFields: Record<string, unknown> = {};
    for (const field of fields) {
      if (field.type === 'BOOLEAN') {
        customFields[field.key] = data.get(`cf_${field.key}`) === 'on';
      } else {
        const value = String(data.get(`cf_${field.key}`) ?? '').trim();
        if (value === '') continue;
        customFields[field.key] = field.type === 'NUMBER' ? Number(value) : value;
      }
    }
    const price = String(data.get('purchasePrice') ?? '').trim();
    const body = isCreate
      ? {
          name: String(data.get('name') ?? '').trim(),
          ...(categoryId ? { categoryId } : {}),
          internalRef: optionalText('internalRef'),
          ...(fields.length > 0 ? { customFields } : {}),
        }
      : {
          name: String(data.get('name') ?? '').trim(),
          // En édition, les champs vidés partent explicitement à null pour
          // être effacés côté api (une clé absente = inchangée).
          categoryId: categoryId || null,
          establishmentId: establishmentId || null,
          locationId: locationId || null,
          internalRef: optionalText('internalRef'),
          serialNumber: optionalText('serialNumber'),
          description: optionalText('description'),
          brand: optionalText('brand'),
          model: optionalText('model'),
          manufacturer: optionalText('manufacturer'),
          purchaseDate: optionalText('purchaseDate'),
          purchasePriceCents: price ? Math.round(Number(price) * 100) : null,
          supplierName: optionalText('supplierName'),
          warrantyEndDate: optionalText('warrantyEndDate'),
          notes: optionalText('notes'),
          customFields,
        };

    if (
      !isCreate &&
      categoryId !== (initial?.categoryId ?? '') &&
      Object.keys(initial?.customFields ?? {}).length > 0
    ) {
      const confirmed = window.confirm(
        'Changer de catégorie perdra les valeurs des champs personnalisés existants sur cette fiche. Continuer ?',
      );
      if (!confirmed) {
        return;
      }
    }

    setStatus('saving');
    setErrorMessage('');
    const response = await apiFetch(
      isCreate
        ? '/organizations/current/assets'
        : `/organizations/current/assets/${assetId}`,
      { orgId, method: isCreate ? 'POST' : 'PATCH', body },
    );
    if (response.ok) {
      setStatus('idle');
      if (isCreate) {
        const created = (await response.json()) as { id: string };
        router.push(`/assets/${created.id}`);
      } else {
        router.refresh();
      }
      return;
    }
    if (response.status === 403) {
      setStatus('forbidden');
      return;
    }
    const problem = (await response.json().catch(() => null)) as { message?: string } | null;
    setErrorMessage(problem?.message ?? 'Une erreur est survenue.');
    setStatus('error');
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Nom *</span>
          <Input name="name" required maxLength={120} defaultValue={initial?.name ?? ''} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Catégorie</span>
          <Select
            name="categoryId"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
          >
            <option value="">Aucune</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Référence interne</span>
          <Input
            name="internalRef"
            maxLength={120}
            defaultValue={initial?.internalRef ?? ''}
          />
        </label>
        {isCreate ? null : (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">N° de série</span>
            <Input
              name="serialNumber"
              maxLength={120}
              defaultValue={initial?.serialNumber ?? ''}
            />
          </label>
        )}
      </div>

      {fields.length > 0 ? (
        <fieldset className="rounded-md border border-neutral-200 p-4">
          <legend className="px-1 text-sm font-medium">Champs personnalisés</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <CustomFieldInput
                key={field.key}
                field={field}
                value={initial?.customFields?.[field.key]}
              />
            ))}
          </div>
        </fieldset>
      ) : null}

      {isCreate ? null : (
        <>
          <fieldset className="rounded-md border border-neutral-200 p-4">
            <legend className="px-1 text-sm font-medium">Acquisition</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Date d&apos;achat</span>
                <Input
                  type="date"
                  name="purchaseDate"
                  defaultValue={toDateInput(initial?.purchaseDate)}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Prix d&apos;achat (€)</span>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  name="purchasePrice"
                  defaultValue={priceToInput(initial?.purchasePriceCents)}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Fournisseur</span>
                <Input
                  name="supplierName"
                  maxLength={120}
                  defaultValue={initial?.supplierName ?? ''}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Fin de garantie</span>
                <Input
                  type="date"
                  name="warrantyEndDate"
                  defaultValue={toDateInput(initial?.warrantyEndDate)}
                />
              </label>
            </div>
          </fieldset>

          <fieldset className="rounded-md border border-neutral-200 p-4">
            <legend className="px-1 text-sm font-medium">Détails</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Marque</span>
                <Input name="brand" maxLength={80} defaultValue={initial?.brand ?? ''} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Modèle</span>
                <Input name="model" maxLength={80} defaultValue={initial?.model ?? ''} />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Fabricant</span>
                <Input
                  name="manufacturer"
                  maxLength={80}
                  defaultValue={initial?.manufacturer ?? ''}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Établissement</span>
                <Select
                  name="establishmentId"
                  value={establishmentId}
                  onChange={(event) => {
                    const next = event.target.value;
                    const nextName = (establishments ?? []).find(
                      (establishment) => establishment.id === next,
                    )?.name;
                    if (
                      locationId &&
                      !(locations ?? []).some(
                        (location) =>
                          location.id === locationId && location.establishmentName === nextName,
                      )
                    ) {
                      setLocationId('');
                    }
                    setEstablishmentId(next);
                  }}
                >
                  <option value="">Aucun</option>
                  {(establishments ?? []).map((establishment) => (
                    <option key={establishment.id} value={establishment.id}>
                      {establishment.name}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Emplacement</span>
                <Select
                  name="locationId"
                  value={locationId}
                  onChange={(event) => setLocationId(event.target.value)}
                >
                  <option value="">Aucun</option>
                  {visibleLocations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.establishmentName} — {location.name}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
            <label className="mt-4 flex flex-col gap-1 text-sm">
              <span className="font-medium">Description</span>
              <textarea
                name="description"
                maxLength={2000}
                defaultValue={initial?.description ?? ''}
                className="flex min-h-16 rounded-md border border-neutral-200 bg-white px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-950"
              />
            </label>
            <label className="mt-4 flex flex-col gap-1 text-sm">
              <span className="font-medium">Notes</span>
              <textarea
                name="notes"
                maxLength={5000}
                defaultValue={initial?.notes ?? ''}
                className="flex min-h-16 rounded-md border border-neutral-200 bg-white px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-neutral-950"
              />
            </label>
          </fieldset>
        </>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={status === 'saving'}>
          {status === 'saving'
            ? 'Enregistrement…'
            : isCreate
              ? 'Créer l’actif'
              : 'Enregistrer'}
        </Button>
        {status === 'forbidden' ? (
          <p className="text-sm text-red-600">Vous n&apos;avez pas les droits pour cette action.</p>
        ) : null}
        {status === 'error' ? (
          <p className="text-sm text-red-600">{errorMessage}</p>
        ) : null}
      </div>
    </form>
  );
}

function CustomFieldInput({ field, value }: { field: CategoryFieldDef; value: unknown }) {
  const name = `cf_${field.key}`;
  const label = (
    <span className="font-medium">
      {field.label}
      {field.required ? ' *' : ''}
    </span>
  );
  if (field.type === 'BOOLEAN') {
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name={name}
          defaultChecked={value === true}
          className="h-4 w-4 rounded border-neutral-300"
        />
        {label}
      </label>
    );
  }
  if (field.type === 'SELECT') {
    return (
      <label className="flex flex-col gap-1 text-sm">
        {label}
        <Select name={name} defaultValue={typeof value === 'string' ? value : ''}>
          <option value="">—</option>
          {field.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </Select>
      </label>
    );
  }
  const type = field.type === 'NUMBER' ? 'number' : field.type === 'DATE' ? 'date' : 'text';
  const defaultValue =
    field.type === 'NUMBER'
      ? typeof value === 'number'
        ? String(value)
        : ''
      : typeof value === 'string'
        ? field.type === 'DATE'
          ? value.slice(0, 10)
          : value
        : '';
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <Input type={type} step={field.type === 'NUMBER' ? 'any' : undefined} name={name} defaultValue={defaultValue} />
    </label>
  );
}
