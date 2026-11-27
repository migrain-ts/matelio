import { ConfirmForm } from '@/components/confirm-form';

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Matelio</h1>
        <p className="text-sm text-neutral-500">Une dernière étape pour te connecter.</p>
      </div>
      {token ? (
        <ConfirmForm token={token} />
      ) : (
        <p className="text-sm text-red-600">Lien invalide — demande un nouveau lien de connexion.</p>
      )}
    </main>
  );
}
