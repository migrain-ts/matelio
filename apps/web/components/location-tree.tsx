'use client';

import { useState } from 'react';
import type { LocationTreeGroup } from '@/lib/registry';
import {
  ArchiveButton,
  EstablishmentForm,
  LocationForm,
  type LocationOption,
} from '@/components/establishment-form';

interface LocationTreeProps {
  groups: LocationTreeGroup[];
  orgId: string;
  canWrite: boolean;
  establishments: { id: string; name: string }[];
  locations: LocationOption[];
}

function LocationBranch({
  nodes,
  depth,
  orgId,
  canWrite,
  establishments,
  locations,
}: {
  nodes: LocationTreeGroup['roots'];
  depth: number;
  orgId: string;
  canWrite: boolean;
  establishments: { id: string; name: string }[];
  locations: LocationOption[];
}) {
  const [editing, setEditing] = useState(false);
  return (
    <ul className={depth > 0 ? 'ml-4 border-l border-neutral-200 pl-3' : ''}>
      {nodes.map((node) => (
        <li key={node.id} className="py-0.5">
          <span className="text-sm">
            {depth > 0 ? '↳ ' : ''}
            {node.name}
          </span>
          {canWrite ? (
            <button
              type="button"
              className="ml-2 text-xs text-neutral-500 hover:underline"
              onClick={() => setEditing((current) => !current)}
            >
              {editing ? 'fermer' : 'modifier'}
            </button>
          ) : null}
          {editing && canWrite ? (
            <div className="my-2">
              <LocationForm
                orgId={orgId}
                mode="edit"
                locationId={node.id}
                establishments={establishments}
                locations={locations}
                initial={{
                  name: node.name,
                  description: node.description ?? null,
                  establishmentId: node.establishmentId,
                  parentId: node.parentId,
                }}
              />
              <ArchiveButton
                orgId={orgId}
                endpoint={`/organizations/current/locations/${node.id}/archive`}
                label="Archiver l'emplacement"
              />
            </div>
          ) : null}
          {node.children.length > 0 ? (
            <LocationBranch
              nodes={node.children}
              depth={depth + 1}
              orgId={orgId}
              canWrite={canWrite}
              establishments={establishments}
              locations={locations}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function LocationTree({
  groups,
  orgId,
  canWrite,
  establishments,
  locations,
}: LocationTreeProps) {
  if (groups.length === 0) {
    return <p className="text-sm text-neutral-500">Aucun établissement ni emplacement.</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group, index) => (
        <div key={group.establishment?.id ?? `orphan-${index}`}>
          <div className="flex items-center gap-2">
            <h3 className="font-medium">
              {group.establishment?.name ?? 'Sans établissement'}
            </h3>
            {canWrite && group.establishment ? (
              <details>
                <summary className="cursor-pointer text-xs text-neutral-500 hover:underline">
                  modifier / archiver
                </summary>
                <div className="my-2">
                  <EstablishmentEditBox
                    orgId={orgId}
                    establishmentId={group.establishment.id}
                    name={group.establishment.name}
                    address={group.establishment.address ?? null}
                    description={group.establishment.description ?? null}
                  />
                </div>
              </details>
            ) : null}
          </div>
          {group.roots.length > 0 ? (
            <LocationBranch
              nodes={group.roots}
              depth={0}
              orgId={orgId}
              canWrite={canWrite}
              establishments={establishments}
              locations={locations}
            />
          ) : (
            <p className="text-sm text-neutral-500">Aucun emplacement.</p>
          )}
        </div>
      ))}
    </div>
  );
}

function EstablishmentEditBox({  orgId,
  establishmentId,
  name,
  address,
  description,
}: {
  orgId: string;
  establishmentId: string;
  name: string;
  address: string | null;
  description: string | null;
}) {
  return (
    <div className="flex flex-col gap-2">
      <EstablishmentForm
        orgId={orgId}
        mode="edit"
        establishmentId={establishmentId}
        initial={{ name, address, description }}
      />
      <ArchiveButton
        orgId={orgId}
        endpoint={`/organizations/current/establishments/${establishmentId}/archive`}
        label="Archiver l'établissement"
      />
    </div>
  );
}
