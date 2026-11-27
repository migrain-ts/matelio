import { LoginForm } from '@/components/login-form';

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-4">
      <div className="flex flex-col items-center gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Matelio</h1>
        <p className="text-sm text-neutral-500">Connexion par lien magique, sans mot de passe.</p>
      </div>
      <LoginForm />
    </main>
  );
}
