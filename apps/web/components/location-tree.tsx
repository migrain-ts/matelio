import type { LocationTreeGroup } from '@/lib/registry';

function LocationBranch({ nodes, depth }: { nodes: LocationTreeGroup['roots']; depth: number }) {
  return (
    <ul className={depth > 0 ? 'ml-4 border-l border-neutral-200 pl-3' : ''}>
      {nodes.map((node) => (
        <li key={node.id} className="py-0.5">
          <span className="text-sm">
            {depth > 0 ? '↳ ' : ''}
            {node.name}
          </span>
          {node.children.length > 0 ? (
            <LocationBranch nodes={node.children} depth={depth + 1} />
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function LocationTree({ groups }: { groups: LocationTreeGroup[] }) {
  if (groups.length === 0) {
    return <p className="text-sm text-neutral-500">Aucun établissement ni emplacement.</p>;
  }
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group, index) => (
        <div key={group.establishment?.id ?? `orphan-${index}`}>
          <h3 className="font-medium">
            {group.establishment?.name ?? 'Sans établissement'}
          </h3>
          {group.roots.length > 0 ? (
            <LocationBranch nodes={group.roots} depth={0} />
          ) : (
            <p className="text-sm text-neutral-500">Aucun emplacement.</p>
          )}
        </div>
      ))}
    </div>
  );
}
