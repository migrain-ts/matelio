import { Injectable } from '@nestjs/common';
import { prisma, type AssetStatus } from '@matelio/database';
import { TenantContext } from '../tenancy/tenant.context';
import { AuditService } from '../audit/audit.service';
import { buildAssetWhere, type AssetListQuery } from './assets.service';

const STATUS_LABELS: Record<AssetStatus, string> = {
  PENDING_RECEPTION: 'En attente de réception',
  AVAILABLE: 'Disponible',
  ASSIGNED: 'Attribué',
  ON_LOAN: 'En prêt',
  IN_MAINTENANCE: 'En maintenance',
  IN_REPAIR: 'En réparation',
  OUT_OF_SERVICE: 'Hors service',
  LOST: 'Perdu',
  STOLEN: 'Volé',
  DECOMMISSIONED: 'Réformé',
  ARCHIVED: 'Archivé',
};

const HEADERS = [
  'Nom',
  'Référence interne',
  'Numéro de série',
  'Statut',
  'Catégorie',
  'Établissement',
  'Emplacement',
  'Marque',
  'Modèle',
  'Date d’achat',
  'Prix d’achat',
  'Devise',
  'Fournisseur',
  'Fin de garantie',
];

export function toCsv(rows: Record<string, string>[], headers: string[]): string {
  const escape = (value: string): string =>
    /[";\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  const lines = [
    headers.map(escape).join(';'),
    ...rows.map((row) => headers.map((header) => escape(row[header] ?? '')).join(';')),
  ];
  return `﻿${lines.join('\r\n')}`;
}

function formatCents(cents: number | null): string {
  if (cents === null) {
    return '';
  }
  return (cents / 100).toFixed(2).replace('.', ',');
}

function formatDate(date: Date | null): string {
  return date ? date.toISOString().slice(0, 10) : '';
}

@Injectable()
export class ExportService {
  constructor(private readonly audit: AuditService) {}

  async exportAssetsCsv(query: AssetListQuery): Promise<string> {
    const { organizationId, userId } = TenantContext.get();
    const assets = await prisma.asset.findMany({
      where: buildAssetWhere(organizationId, query),
      include: {
        category: { select: { name: true } },
        establishment: { select: { name: true } },
        location: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
      take: 10000,
    });

    const rows = assets.map((asset) => ({
      Nom: asset.name,
      'Référence interne': asset.internalRef ?? '',
      'Numéro de série': asset.serialNumber ?? '',
      Statut: STATUS_LABELS[asset.status],
      Catégorie: asset.category?.name ?? '',
      Établissement: asset.establishment?.name ?? '',
      Emplacement: asset.location?.name ?? '',
      Marque: asset.brand ?? '',
      Modèle: asset.model ?? '',
      'Date d’achat': formatDate(asset.purchaseDate),
      'Prix d’achat': formatCents(asset.purchasePriceCents),
      Devise: asset.purchasePriceCents !== null ? asset.currency : '',
      Fournisseur: asset.supplierName ?? '',
      'Fin de garantie': formatDate(asset.warrantyEndDate),
    }));

    await this.audit.log({
      organizationId,
      actorUserId: userId,
      action: 'assets.exported',
      entityType: 'Asset',
      metadata: { count: assets.length },
    });

    return toCsv(rows, HEADERS);
  }
}
