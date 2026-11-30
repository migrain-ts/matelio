'use client';

import { type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { statusLabel } from '@/lib/registry';

const STATUS_OPTIONS = [
  'PENDING_RECEPTION',
  'AVAILABLE',
  'ASSIGNED',
  'ON_LOAN',
  'IN_MAINTENANCE',
  'IN_REPAIR',
  'OUT_OF_SERVICE',
  'LOST',
  'STOLEN',
  'DECOMMISSIONED',
  'ARCHIVED',
] as const;

export interface AssetFiltersProps {
  categories: { id: string; name: string }[];
  q?: string | undefined;
  status?: string | undefined;
  categoryId?: string | undefined;
}

export function AssetFilters({ categories, q, status, categoryId }: AssetFiltersProps) {
  const router = useRouter();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    const q = String(data.get('q') ?? '').trim();
    const status = String(data.get('status') ?? '');
    const categoryId = String(data.get('categoryId') ?? '');
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    if (categoryId) params.set('categoryId', categoryId);
    const query = params.toString();
    router.push(query ? `/assets?${query}` : '/assets');
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
      <Input
        type="search"
        name="q"
        placeholder="Rechercher (nom, réf., n° de série)…"
        defaultValue={q ?? ''}
        className="max-w-xs"
      />
      <Select name="status" defaultValue={status ?? ''}>
        <option value="">Tous les statuts</option>
        {STATUS_OPTIONS.map((value) => (
          <option key={value} value={value}>
            {statusLabel(value)}
          </option>
        ))}
      </Select>
      <Select name="categoryId" defaultValue={categoryId ?? ''}>
        <option value="">Toutes les catégories</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </Select>
      <Button type="submit">Filtrer</Button>
    </form>
  );
}
