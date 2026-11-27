import { cookies } from 'next/headers';

export interface Membership {
  organizationId: string;
  organizationName: string;
  role: string;
}

export interface Me {
  id: string;
  email: string;
  name: string | null;
  memberships: Membership[];
}

const API_URL = process.env.API_URL ?? 'http://localhost:3001';

export async function getMe(): Promise<Me | null> {
  const store = await cookies();
  const session = store.get('matelio_session');
  if (!session) {
    return null;
  }
  try {
    const response = await fetch(`${API_URL}/auth/me`, {
      headers: { Cookie: `matelio_session=${session.value}` },
      cache: 'no-store',
    });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as Me;
  } catch {
    return null;
  }
}
