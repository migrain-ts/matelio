import { cookies } from 'next/headers';
import { getMe } from '@/lib/auth';
import { fetchWithSession, type LocationTreeGroup } from '@/lib/registry';
import { LocationTree } from '@/components/location-tree';
import { EstablishmentForm, LocationCreateForm } from '@/components/establishment-form';

export default async function LocationsSettingsPage() {
  const me = await getMe();
  const organization = me?.memberships[0];
  if (!me || !organization) {
    return <p className="text-neutral-500">Aucune organisation associée à ce compte.</p>;
  }

  const store = await cookies();
  const session = store.get('matelio_session');
  const orgId = organization.organizationId;
  const tree = session
    ? ((await fetchWithSession<LocationTreeGroup[]>(
        '/organizations/current/locations/tree',
        session.value,
        orgId,
      )) ?? [])
    : [];
  const establishments = tree
    .filter((group) => group.establishment)
    .map((group) => ({ id: group.establishment!.id, name: group.establishment!.name }));
  const locations = tree.flatMap((group) => {
    const establishmentName = group.establishment?.name ?? '';
    const flatten = (nodes: LocationTreeGroup['roots']): { id: string; name: string; establishmentName: string }[] =>
      nodes.flatMap((node) => [
        { id: node.id, name: node.name, establishmentName },
        ...flatten(node.children),
      ]);
    return flatten(group.roots);
  });
  const canWrite = ['OWNER', 'ADMINISTRATOR', 'ASSET_MANAGER'].includes(organization.role);

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold tracking-tight">Paramètres — Emplacements</h1>

      {canWrite ? (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Nouvel établissement</h2>
            <EstablishmentForm orgId={orgId} />
          </section>
          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Nouvel emplacement</h2>
            <LocationCreateForm orgId={orgId} establishments={establishments} locations={locations} />
          </section>
        </>
      ) : null}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Arbre des emplacements</h2>
        <LocationTree groups={tree} />
      </section>
    </div>
  );
}
