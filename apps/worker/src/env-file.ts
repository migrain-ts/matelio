import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

export function rootEnvPath(fromDir: string): string {
  return resolve(fromDir, '..', '..', '..', '.env');
}

export function loadEnvFile(path: string): boolean {
  if (!existsSync(path)) {
    return false;
  }
  process.loadEnvFile(path);
  return true;
}
