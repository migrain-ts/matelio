export interface ApiHealth {
  status: string;
  db: string;
}

const API_URL = process.env.API_URL ?? 'http://localhost:3001';

export async function getApiHealth(): Promise<ApiHealth | null> {
  try {
    const response = await fetch(`${API_URL}/health`, { cache: 'no-store' });
    if (!response.ok) {
      return null;
    }
    return (await response.json()) as ApiHealth;
  } catch {
    return null;
  }
}
