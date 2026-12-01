import { cookies } from 'next/headers';
import Link from 'next/link';
import { getMe } from '@/lib/auth';
import { fetchWithSession, type CategoryOption } from '@/lib/registry';
import { AssetForm } from '@/components/asset-form';

export default async function NewAssetPage() {
  const me = await getMe();
  const organization = me?.memberships[0];
  if (!me || !organization) {
    return <p className="text-neutral-500">Aucune organisation associée à ce compte.</p>;
  }

  const store = await cookies();
  const session = store.get('matelio_session');
  const canWrite = ['OWNER', 'ADMINISTRATOR', 'ASSET_MANAGER'].includes(organization.role);
  if (!canWrite) {
    return (
      <p className="text-sm text-neutral-500">
        Vous n'avez pas les droits pour créer un actif.
      </p>
    );
  }
  const categories = session
    ? ((await fetchWithSession<CategoryOption[]>(
        '/organizations/current/categories',
        session.value,
        organization.organizationId,
      )) ?? [])
    : [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/assets" className="text-sm text-neutral-500 hover:underline">
          ← Actifs
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Nouvel actif</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Création rapide : complétez la fiche ensuite avec les détails et les champs de la
          catégorie.
        </p>
      </div>
      <AssetForm
        orgId={organization.organizationId}
        mode="create"
        categories={categories}
      />
    </div>
  );
}
