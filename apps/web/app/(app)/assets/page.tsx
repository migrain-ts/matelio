import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getMe } from '@/lib/auth';
import {
  buildQueryString,
  fetchWithSession,
  type AssetListResult,
  type CategoryOption,
} from '@/lib/registry';
import { AssetsTable } from '@/components/assets-table';
import { AssetFilters } from '@/components/asset-filters';
import { Button } from '@/components/ui/button';

function one(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const me = await getMe();
  const organization = me?.memberships[0];
  if (!me || !organization) {
    return <p className="text-neutral-500">Aucune organisation associée à ce compte.</p>;
  }

  const store = await cookies();
  const session = store.get('matelio_session');
  const params = await searchParams;
  const q = one(params.q);
  const status = one(params.status);
  const categoryId = one(params.categoryId);
  const page = Math.max(Number.parseInt(one(params.page) ?? '1', 10) || 1, 1);

  const [result, categories] = session
    ? await Promise.all([
        fetchWithSession<AssetListResult>(
          `/organizations/current/assets${buildQueryString({ q, status, categoryId, page })}`,
          session.value,
          organization.organizationId,
        ),
        fetchWithSession<CategoryOption[]>(
          '/organizations/current/categories',
          session.value,
          organization.organizationId,
        ),
      ])
    : [null, null];

  const total = result?.total ?? 0;
  const pageSize = result?.pageSize ?? 25;
  const maxPage = Math.max(Math.ceil(total / pageSize), 1);
  if (page > maxPage) {
    redirect(`/assets${buildQueryString({ q, status, categoryId, page: maxPage })}`);
  }
  const hasNext = page * pageSize < total;
  const hasPrev = page > 1;
  const canWrite = ['OWNER', 'ADMINISTRATOR', 'ASSET_MANAGER'].includes(organization.role);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Actifs</h1>
        {canWrite ? (
          <div className="flex items-center gap-2">
            <a
              href={`/assets/export.csv${buildQueryString({
                q,
                status,
                categoryId,
              })}`}
              className="inline-flex h-9 items-center rounded-md border border-neutral-200 bg-white px-4 text-sm font-medium shadow-sm hover:bg-neutral-100"
            >
              Exporter
            </a>
            <Button asChild variant="outline">
              <Link href="/assets/import">Importer</Link>
            </Button>
            <Button asChild>
              <Link href="/assets/new">Nouvel actif</Link>
            </Button>
          </div>
        ) : null}
      </div>
      <AssetFilters
        categories={(categories ?? []).map(({ id, name }) => ({ id, name }))}
        q={q}
        status={status}
        categoryId={categoryId}
      />
      <AssetsTable assets={result?.items ?? []} />
      {total > 0 ? (
        <p className="text-sm text-neutral-500">
          {total} actif{total > 1 ? 's' : ''}
          {hasNext || hasPrev ? (
            <span className="ml-4 inline-flex gap-3">
              {hasPrev ? (
                <Link
                  className="hover:underline"
                  href={`/assets${buildQueryString({ q, status, categoryId, page: page - 1 })}`}
                >
                  ← Précédent
                </Link>
              ) : null}
              {hasNext ? (
                <Link
                  className="hover:underline"
                  href={`/assets${buildQueryString({ q, status, categoryId, page: page + 1 })}`}
                >
                  Suivant →
                </Link>
              ) : null}
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
