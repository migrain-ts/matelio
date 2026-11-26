import { afterEach, describe, expect, it, vi } from 'vitest';
import { getApiHealth } from './api';

describe('getApiHealth', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the parsed health when the api answers 200', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: 'ok', db: 'up' }), { status: 200 }),
      ),
    );
    expect(await getApiHealth()).toEqual({ status: 'ok', db: 'up' });
  });

  it('returns null when the api is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
    expect(await getApiHealth()).toBeNull();
  });

  it('returns null when the api answers 503', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}', { status: 503 })));
    expect(await getApiHealth()).toBeNull();
  });
});
