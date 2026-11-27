import { afterEach, describe, expect, it, vi } from 'vitest';

const cookiesGet = vi.fn();
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: cookiesGet }),
}));

import { getMe } from './auth';

describe('getMe', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('returns null without a session cookie and never calls the api', async () => {
    cookiesGet.mockReturnValue(undefined);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await getMe()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forwards the session cookie and returns the profile on 200', async () => {
    cookiesGet.mockReturnValue({ value: 'tok' });
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            id: 'u1',
            email: 'a@b.co',
            name: null,
            memberships: [{ organizationId: 'o1', organizationName: 'Acme', role: 'OWNER' }],
          }),
          { status: 200 },
        ),
      ),
    );
    const me = await getMe();
    expect(me?.memberships[0]?.organizationName).toBe('Acme');
    const [, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>).Cookie).toBe('matelio_session=tok');
  });

  it('returns null on 401', async () => {
    cookiesGet.mockReturnValue({ value: 'expired' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 401 })));
    expect(await getMe()).toBeNull();
  });
});
