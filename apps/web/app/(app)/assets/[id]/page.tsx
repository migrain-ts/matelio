import { cookies } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getMe } from '@/lib/auth';
import {
  fetchWithSession,
  statusLabel,
  type AssetSheet,
  type CategoryOption,
  type LocationTreeGroup,
} from '@/lib/registry';
import { StatusBadge } from '@/components/status-badge';
import { StatusChangeForm } from '@/components/status-change-form';
import { AssetForm } from '@/components/asset-form';

function formatDate(value: string | null): string {
  if (!value) {
    return '—';
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fr-FR');
}

function formatPrice(cents: number | null, currency: string | null): string {
  if (cents === null) {
    return '—';
  }
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: currency ?? 'EUR',
  }).format(cents / 100);
}

function formatCustomValue(type: string, value: unknown): string {
  if (value === null || value === undefined) {
    return '—';
  }
  if (type === 'BOOLEAN') {
    return value === true ? 'Oui' : 'Non';
  }
  if (type === 'DATE' && typeof value === 'string') {
    return formatDate(value);
  }
  return String(value);
}

interface DetailRow {
  label: string;
  value: string;
}

function DetailList({ rows }: { rows: DetailRow[] }) {
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      {rows.map((row) => (
        <div key={row.label}>
          <dt className="text-xs font-medium uppercase tracking-wide text-neutral-500">
            {row.label}
          </dt>
          <dd className="text-sm">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const me = await getMe();
  const organization = me?.memberships[0];
  if (!me || !organization) {
    return <p className="text-neutral-500">Aucune organisation associée à ce compte.</p>;
  }

  const { id } = await params;
  const store = await cookies();
  const session = store.get('matelio_session');

  const asset = session
    ? await fetchWithSession<AssetSheet>(
        `/organizations/current/assets/${id}`,
        session.value,
        organization.organizationId,
      )
    : null;
  if (!asset) {
    notFound();
  }

  const [categories, tree] = session
    ? await Promise.all([
        fetchWithSession<CategoryOption[]>(
          '/organizations/current/categories',
          session.value,
          organization.organizationId,
        ),
        fetchWithSession<LocationTreeGroup[]>(
          '/organizations/current/locations/tree',
          session.value,
          organization.organizationId,
        ),
      ])
    : [null, null];
  const canWrite = ['OWNER', 'ADMINISTRATOR', 'ASSET_MANAGER'].includes(organization.role);

  const establishments = (tree ?? [])
    .filter((group) => group.establishment)
    .map((group) => ({ id: group.establishment!.id, name: group.establishment!.name }));
  const locations = (tree ?? []).flatMap((group) => {
    const establishmentName = group.establishment?.name ?? '';
    const flatten = (nodes: typeof group.roots): { id: string; name: string; establishmentName: string }[] =>
      nodes.flatMap((node) => [
        { id: node.id, name: node.name, establishmentName },
        ...flatten(node.children),
      ]);
    return flatten(group.roots);
  });

  const fieldDefs = asset.category?.fields ?? [];
  const customValues = (asset.customFields ?? {}) as Record<string, unknown>;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href="/assets" className="text-sm text-neutral-500 hover:underline">
          ← Actifs
        </Link>
        <div className="mt-1 flex items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{asset.name}</h1>
          <StatusBadge status={asset.status} />
        </div>
        {asset.category ? (
          <p className="mt-1 text-sm text-neutral-500">{asset.category.name}</p>
        ) : null}
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Identification</h2>
        <DetailList
          rows={[
            { label: 'Référence interne', value: asset.internalRef ?? '—' },
            { label: 'N° de série', value: asset.serialNumber ?? '—' },
            { label: 'Marque', value: asset.brand ?? '—' },
            { label: 'Modèle', value: asset.model ?? '—' },
            { label: 'Fabricant', value: asset.manufacturer ?? '—' },
            {
              label: 'Emplacement',
              value:
                asset.location?.name ?? asset.establishment?.name ?? '—',
            },
          ]}
        />
        {asset.description ? (
          <p className="text-sm text-neutral-600">{asset.description}</p>
        ) : null}
        {fieldDefs.length > 0 ? (
          <DetailList
            rows={fieldDefs.map((field) => ({
              label: field.label,
              value: formatCustomValue(field.type, customValues[field.key]),
            }))}
          />
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Acquisition</h2>
        <DetailList
          rows={[
            { label: "Date d'achat", value: formatDate(asset.purchaseDate) },
            {
              label: "Prix d'achat",
              value: formatPrice(asset.purchasePriceCents, asset.currency),
            },
            { label: 'Fournisseur', value: asset.supplierName ?? '—' },
            { label: 'Fin de garantie', value: formatDate(asset.warrantyEndDate) },
          ]}
        />
        {asset.notes ? <p className="text-sm text-neutral-600">{asset.notes}</p> : null}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Statut</h2>
        {canWrite ? (
          <StatusChangeForm
            assetId={asset.id}
            orgId={organization.organizationId}
            allowedTransitions={asset.allowedTransitions ?? []}
          />
        ) : (
          <p className="text-sm text-neutral-500">
            Seuls les gestionnaires peuvent changer le statut.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Historique des statuts</h2>
        {(asset.statusHistory ?? []).length === 0 ? (
          <p className="text-sm text-neutral-500">Aucun changement enregistré.</p>
        ) : (
          <ol className="flex flex-col gap-2 border-l border-neutral-200 pl-4">
            {(asset.statusHistory ?? []).map((entry) => (
              <li key={entry.id} className="text-sm">
                <span className="font-medium">
                  {entry.fromStatus
                    ? `${statusLabel(entry.fromStatus)} → ${statusLabel(entry.toStatus)}`
                    : `Création — ${statusLabel(entry.toStatus)}`}
                </span>
                <span className="ml-2 text-neutral-500">{formatDate(entry.createdAt)}</span>
                {entry.reason ? (
                  <span className="block text-neutral-500">Motif : {entry.reason}</span>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </section>

      {canWrite ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Modifier la fiche</h2>
          <AssetForm
            orgId={organization.organizationId}
            mode="edit"
            assetId={asset.id}
            categories={categories ?? []}
            establishments={establishments}
            locations={locations}
            initial={{
              name: asset.name,
              categoryId: asset.categoryId,
              establishmentId: asset.establishmentId,
              locationId: asset.locationId,
              internalRef: asset.internalRef,
              serialNumber: asset.serialNumber,
              description: asset.description,
              brand: asset.brand,
              model: asset.model,
              manufacturer: asset.manufacturer,
              purchaseDate: asset.purchaseDate,
              purchasePriceCents: asset.purchasePriceCents,
              currency: asset.currency,
              supplierName: asset.supplierName,
              warrantyEndDate: asset.warrantyEndDate,
              notes: asset.notes,
              customFields: customValues,
            }}
          />
        </section>
      ) : null}
    </div>
  );
}
