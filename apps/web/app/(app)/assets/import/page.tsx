import Link from 'next/link';
import { getMe } from '@/lib/auth';
import { ImportWizard } from '@/components/import-wizard';

export default async function ImportAssetsPage() {
  const me = await getMe();
  const organization = me?.memberships[0];
  if (!me || !organization) {
    return <p className="text-neutral-500">Aucune organisation associée à ce compte.</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/assets" className="text-sm text-neutral-500 hover:underline">
          ← Actifs
        </Link>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Importer un CSV</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Les colonnes sont reconnues automatiquement (modifiables). Les doublons (référence
          interne ou n° de série déjà présent) sont détectés et ignorés. Fichier attendu en
          UTF-8 (dans Excel : « CSV UTF-8 »), séparateur , ou ;.
        </p>
      </div>
      <ImportWizard orgId={organization.organizationId} />
    </div>
  );
}
