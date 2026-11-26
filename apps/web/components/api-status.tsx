import type { ApiHealth } from '@/lib/api';
import { cn } from '@/lib/utils';

export function ApiStatus({ health }: { health: ApiHealth | null }) {
  const up = health !== null;
  return (
    <p className={cn('text-sm font-medium', up ? 'text-green-600' : 'text-red-600')}>
      {up ? 'API : opérationnelle' : 'API : indisponible'}
    </p>
  );
}
