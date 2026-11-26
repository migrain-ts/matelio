import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { loadEnvFile, rootEnvPath } from './env-file';

describe('env-file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'matelio-env-'));

  afterEach(() => {
    delete process.env.MATELIO_ENV_FILE_MARKER;
  });

  it('loads variables from an existing file into process.env', () => {
    const file = join(dir, '.env');
    writeFileSync(file, 'MATELIO_ENV_FILE_MARKER=loaded\n');
    expect(loadEnvFile(file)).toBe(true);
    expect(process.env.MATELIO_ENV_FILE_MARKER).toBe('loaded');
  });

  it('returns false when the file does not exist', () => {
    expect(loadEnvFile(join(dir, 'missing.env'))).toBe(false);
  });

  it('resolves the repo root .env three levels above the app directory', () => {
    expect(rootEnvPath('/repo/apps/worker/dist')).toBe('/repo/.env');
    expect(rootEnvPath('/repo/apps/worker/src')).toBe('/repo/.env');
  });
});
