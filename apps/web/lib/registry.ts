const API_URL = process.env.API_URL ?? 'http://localhost:3001';

export interface AssetRow {
  id: string;
  name: string;
  categoryId: string | null;
  establishmentId: string | null;
  locationId: string | null;
  internalRef: string | null;
  serialNumber: string | null;
  status: string;
  brand: string | null;
  model: string | null;
  category: { name: string; kind: string } | null;
  establishment: { name: string } | null;
  location: { name: string } | null;
}

export interface AssetListResult {
  items: AssetRow[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CategoryOption {
  id: string;
  name: string;
  kind: string;
  fields: CategoryFieldDef[];
}

export interface CategoryFieldDef {
  key: string;
  label: string;
  type: 'TEXT' | 'NUMBER' | 'DATE' | 'BOOLEAN' | 'SELECT';
  required: boolean;
  options: string[];
  trackedForAlerts: boolean;
}

export interface EstablishmentOption {
  id: string;
  name: string;
}

export interface LocationNode {
  id: string;
  name: string;
  description: string | null;
  establishmentId: string;
  parentId: string | null;
  children: LocationNode[];
}

export interface LocationTreeGroup {
  establishment: { id: string; name: string; address: string | null; description: string | null } | null;
  roots: LocationNode[];
}

export interface StatusHistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  createdAt: string;
  actorUserId: string | null;
}

export interface AssetSheet extends AssetRow {
  description: string | null;
  manufacturer: string | null;
  purchaseDate: string | null;
  purchasePriceCents: number | null;
  currency: string | null;
  supplierName: string | null;
  warrantyEndDate: string | null;
  notes: string | null;
  customFields: Record<string, unknown>;
  category: ({ name: string; kind: string } & { fields: CategoryFieldDef[] }) | null;
  establishment: { id: string; name: string } | null;
  location: { id: string; name: string } | null;
  statusHistory: StatusHistoryEntry[];
  allowedTransitions: string[];
}

const STATUS_LABELS: Record<string, string> = {  PENDING_RECEPTION: 'En réception',
  AVAILABLE: 'Disponible',
  ASSIGNED: 'Affecté',
  ON_LOAN: 'En prêt',
  IN_MAINTENANCE: 'En maintenance',
  IN_REPAIR: 'En réparation',
  OUT_OF_SERVICE: 'Hors service',
  LOST: 'Perdu',
  STOLEN: 'Volé',
  DECOMMISSIONED: 'Réformé',
  ARCHIVED: 'Archivé',
};

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export function buildQueryString(
  params: Record<string, string | number | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === '') {
      continue;
    }
    search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

/** Server-side fetch of an api route with the session cookie and org header. */
export async function fetchWithSession<T>(
  path: string,
  sessionValue: string,
  orgId: string,
): Promise<T | null> {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: {
        Cookie: `matelio_session=${sessionValue}`,
        'X-Matelio-Organization': orgId,
      },
      cache: 'no-store',
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as T;
  } catch {
    return null;
  }
}
