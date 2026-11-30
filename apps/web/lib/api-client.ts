const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export interface ApiFetchOptions {
  orgId?: string;
  method?: string;
  body?: unknown;
}

export async function apiFetch(path: string, options: ApiFetchOptions = {}): Promise<Response> {
  const headers: Record<string, string> = {};
  if (options.orgId) {
    headers['X-Matelio-Organization'] = options.orgId;
  }
  if (options.body !== undefined && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  return fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers,
    ...(options.body !== undefined
      ? {
          body:
            options.body instanceof FormData ? options.body : JSON.stringify(options.body),
        }
      : {}),
  });
}
