import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { StatusBadge } from '@/components/status-badge';
import type { AssetRow } from '@/lib/registry';

export function AssetsTable({ assets }: { assets: AssetRow[] }) {
  if (assets.length === 0) {
    return <p className="text-sm text-neutral-500">Aucun actif ne correspond à ces critères.</p>;
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nom</TableHead>
          <TableHead>Catégorie</TableHead>
          <TableHead>N° interne</TableHead>
          <TableHead>N° de série</TableHead>
          <TableHead>Emplacement</TableHead>
          <TableHead>Statut</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {assets.map((asset) => (
          <TableRow key={asset.id}>
            <TableCell className="font-medium">
              <Link href={`/assets/${asset.id}`} className="hover:underline">
                {asset.name}
              </Link>
            </TableCell>
            <TableCell>{asset.category?.name ?? '—'}</TableCell>
            <TableCell>{asset.internalRef ?? '—'}</TableCell>
            <TableCell>{asset.serialNumber ?? '—'}</TableCell>
            <TableCell>
              {asset.location?.name ?? asset.establishment?.name ?? '—'}
            </TableCell>
            <TableCell>
              <StatusBadge status={asset.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
