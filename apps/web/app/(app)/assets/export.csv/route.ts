import { cookies } from 'next/headers';
import { getMe } from '@/lib/auth';

const API_URL = process.env.API_URL ?? 'http://localhost:3001';

export async function GET(request: Request): Promise<Response> {
  const me = await getMe();
  const organization = me?.memberships[0];
  const store = await cookies();
  const session = store.get('matelio_session');
  if (!me || !organization || !session) {
    return new Response('Unauthorized', { status: 401 });
  }
  const search = new URL(request.url).search;
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/organizations/current/assets/export.csv${search}`, {
      headers: {
        Cookie: `matelio_session=${session.value}`,
        'X-Matelio-Organization': organization.organizationId,
      },
      cache: 'no-store',
    });
  } catch {
    return new Response('Export impossible — api injoignable', { status: 502 });
  }
  if (!upstream.ok) {
    return new Response('Export impossible', { status: upstream.status });
  }
  return new Response(upstream.body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="matelio-actifs.csv"',
    },
  });
}
