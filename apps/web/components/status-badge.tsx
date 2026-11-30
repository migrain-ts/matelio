import { statusLabel } from '@/lib/registry';

const STATUS_COLORS: Record<string, string> = {
  PENDING_RECEPTION: 'bg-amber-50 text-amber-700 border border-amber-200',
  AVAILABLE: 'bg-green-50 text-green-700 border border-green-200',
  ASSIGNED: 'bg-blue-50 text-blue-700 border border-blue-200',
  ON_LOAN: 'bg-sky-50 text-sky-700 border border-sky-200',
  IN_MAINTENANCE: 'bg-orange-50 text-orange-700 border border-orange-200',
  IN_REPAIR: 'bg-orange-50 text-orange-700 border border-orange-200',
  OUT_OF_SERVICE: 'bg-red-50 text-red-700 border border-red-200',
  LOST: 'bg-red-50 text-red-700 border border-red-200',
  STOLEN: 'bg-red-50 text-red-700 border border-red-200',
  DECOMMISSIONED: 'bg-neutral-100 text-neutral-600 border border-neutral-200',
  ARCHIVED: 'bg-neutral-100 text-neutral-600 border border-neutral-200',
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
        STATUS_COLORS[status] ?? 'bg-neutral-100 text-neutral-600 border border-neutral-200'
      }`}
    >
      {statusLabel(status)}
    </span>
  );
}
