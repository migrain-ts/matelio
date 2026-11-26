import { getApiHealth } from '@/lib/api';
import { ApiStatus } from '@/components/api-status';

export default async function Home() {
  const health = await getApiHealth();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4">
      <h1 className="text-4xl font-semibold tracking-tight">Matelio</h1>
      <ApiStatus health={health} />
    </main>
  );
}
