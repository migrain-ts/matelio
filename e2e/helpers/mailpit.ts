const MAILPIT_URL = process.env.MAILPIT_URL ?? 'http://localhost:8026';

export async function waitForEmail(to: string, timeoutMs = 15000): Promise<{ text: string }> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const search = await fetch(
      `${MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`,
    );
    const data = (await search.json()) as { messages?: { ID: string }[] };
    const message = data.messages?.[0];
    if (message) {
      const full = await fetch(`${MAILPIT_URL}/api/v1/message/${message.ID}`);
      const body = (await full.json()) as { Text: string };
      return { text: body.Text };
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`No email received for ${to} within ${timeoutMs}ms`);
}

export function extractVerifyUrl(text: string): string {
  const match = text.match(/http:\/\/\S+\/auth\/verify\?token=\S+/);
  if (!match) {
    throw new Error('No verify url found in email body');
  }
  return match[0];
}
