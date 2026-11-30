import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildQueryString, fetchWithSession, statusLabel } from './registry';

const ALL_STATUSES = [
  'PENDING_RECEPTION',
  'AVAILABLE',
  'ASSIGNED',
  'ON_LOAN',
  'IN_MAINTENANCE',
  'IN_REPAIR',
  'OUT_OF_SERVICE',
  'LOST',
  'STOLEN',
  'DECOMMISSIONED',
  'ARCHIVED',
] as const;

describe('fetchWithSession', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the session cookie and the organization header', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 200 })));
    await fetchWithSession('/organizations/current/assets', 'sess-1', 'org-1');
    const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://localhost:3001/organizations/current/assets');
    expect((init.headers as Record<string, string>).Cookie).toBe('matelio_session=sess-1');
    expect((init.headers as Record<string, string>)['X-Matelio-Organization']).toBe('org-1');
    expect(init.cache).toBe('no-store');
  });

  it('returns the parsed json body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('{"total":3}', { status: 200 })),
    );
    expect(await fetchWithSession<{ total: number }>('/x', 's', 'o')).toEqual({ total: 3 });
  });

  it('returns null when the api responds with an error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('nope', { status: 404 })));
    expect(await fetchWithSession('/x', 's', 'o')).toBeNull();
  });
});

describe('buildQueryString', () => {
  it('keeps defined params, drops undefined and empty ones', () => {
    expect(buildQueryString({ q: 'mac', status: 'AVAILABLE', categoryId: undefined, page: '' })).toBe(
      '?q=mac&status=AVAILABLE',
    );
  });

  it('encodes special characters', () => {
    expect(buildQueryString({ q: 'a b&c' })).toBe('?q=a+b%26c');
  });

  it('returns an empty string when no param is set', () => {
    expect(buildQueryString({ q: undefined, page: '' })).toBe('');
  });
});

describe('statusLabel', () => {
  it('maps every asset status to a french label', () => {
    for (const status of ALL_STATUSES) {
      expect(statusLabel(status), `missing label for ${status}`).toBeTruthy();
    }
  });

  it('uses the expected wording for the main statuses', () => {
    expect(statusLabel('PENDING_RECEPTION')).toBe('En réception');
    expect(statusLabel('AVAILABLE')).toBe('Disponible');
    expect(statusLabel('ASSIGNED')).toBe('Affecté');
    expect(statusLabel('ON_LOAN')).toBe('En prêt');
    expect(statusLabel('IN_MAINTENANCE')).toBe('En maintenance');
    expect(statusLabel('DECOMMISSIONED')).toBe('Réformé');
    expect(statusLabel('ARCHIVED')).toBe('Archivé');
  });
});
