import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { getMe } from '@/lib/auth';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const me = await getMe();
  if (!me) {
    redirect('/login');
  }
  const organization = me.memberships[0];
  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-neutral-200 px-6 py-3">
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold">Matelio</span>
          {organization ? (
            <span className="text-sm text-neutral-500">{organization.organizationName}</span>
          ) : null}
        </div>
        <span className="text-sm text-neutral-500">{me.email}</span>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-8">{children}</main>
    </div>
  );
}
