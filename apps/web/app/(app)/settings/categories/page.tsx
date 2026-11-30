import { cookies } from 'next/headers';
import { getMe } from '@/lib/auth';
import { fetchWithSession, type CategoryOption } from '@/lib/registry';
import { CategoryForm, CategoryArchiveButton } from '@/components/category-form';

const KIND_LABELS: Record<string, string> = {
  PHYSICAL: 'Physique',
  NON_PHYSICAL: 'Non physique',
};

const TYPE_LABELS: Record<string, string> = {
  TEXT: 'Texte',
  NUMBER: 'Nombre',
  DATE: 'Date',
  BOOLEAN: 'Case à cocher',
  SELECT: 'Liste',
};

export default async function CategoriesSettingsPage() {
  const me = await getMe();
  const organization = me?.memberships[0];
  if (!me || !organization) {
    return <p className="text-neutral-500">Aucune organisation associée à ce compte.</p>;
  }

  const store = await cookies();
  const session = store.get('matelio_session');
  const orgId = organization.organizationId;
  const categories = session
    ? ((await fetchWithSession<CategoryOption[]>(
        '/organizations/current/categories',
        session.value,
        orgId,
      )) ?? [])
    : [];
  const canWrite = ['OWNER', 'ADMINISTRATOR', 'ASSET_MANAGER'].includes(organization.role);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold tracking-tight">Paramètres — Catégories</h1>

      {canWrite ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Nouvelle catégorie</h2>
          <CategoryForm orgId={orgId} mode="create" />
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">
          Catégories ({categories.length})
        </h2>
        {categories.length === 0 ? (
          <p className="text-sm text-neutral-500">Aucune catégorie pour le moment.</p>
        ) : (
          categories.map((category) => (
            <div key={category.id} className="rounded-md border border-neutral-200 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="font-medium">{category.name}</h3>
                  <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-xs text-neutral-600">
                    {KIND_LABELS[category.kind] ?? category.kind}
                  </span>
                </div>
                {canWrite ? <CategoryArchiveButton orgId={orgId} categoryId={category.id} /> : null}
              </div>
              {category.fields.length > 0 ? (
                <table className="mt-3 w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs text-neutral-500">
                      <th className="py-1 pr-3">Clé</th>
                      <th className="py-1 pr-3">Libellé</th>
                      <th className="py-1 pr-3">Type</th>
                      <th className="py-1 pr-3">Requis</th>
                      <th className="py-1 pr-3">Options</th>
                      <th className="py-1">Suivi alertes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {category.fields.map((field) => (
                      <tr key={field.key} className="border-b border-neutral-100">
                        <td className="py-1 pr-3 font-mono text-xs">{field.key}</td>
                        <td className="py-1 pr-3">{field.label}</td>
                        <td className="py-1 pr-3">{TYPE_LABELS[field.type] ?? field.type}</td>
                        <td className="py-1 pr-3">{field.required ? 'Oui' : 'Non'}</td>
                        <td className="py-1 pr-3">{field.options.join(', ') || '—'}</td>
                        <td className="py-1">{field.trackedForAlerts ? 'Oui' : 'Non'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="mt-2 text-sm text-neutral-500">Aucun champ personnalisé.</p>
              )}
              {canWrite ? (
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm text-neutral-500 hover:underline">
                    Modifier
                  </summary>
                  <div className="mt-3">
                    <CategoryForm
                      orgId={orgId}
                      mode="edit"
                      categoryId={category.id}
                      initial={{
                        name: category.name,
                        kind: category.kind === 'NON_PHYSICAL' ? 'NON_PHYSICAL' : 'PHYSICAL',
                        fields: category.fields.map((field) => ({
                          key: field.key,
                          label: field.label,
                          type: field.type,
                          required: field.required,
                          options: field.options,
                          trackedForAlerts: field.trackedForAlerts,
                          position: 0,
                        })),
                      }}
                    />
                  </div>
                </details>
              ) : null}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
