import { describe, expect, it } from 'vitest';
import { buildFieldsSchema, type CategoryFieldDef } from './custom-fields.validator';

const field = (partial: Partial<CategoryFieldDef>): CategoryFieldDef => ({
  key: 'k',
  label: 'K',
  type: 'TEXT',
  required: false,
  options: [],
  trackedForAlerts: false,
  ...partial,
});

describe('buildFieldsSchema', () => {
  it('validates each field type', () => {
    const schema = buildFieldsSchema([
      field({ key: 'os', type: 'TEXT' }),
      field({ key: 'ram_gb', type: 'NUMBER' }),
      field({ key: 'fin_support', type: 'DATE' }),
      field({ key: 'garantie', type: 'BOOLEAN' }),
      field({ key: 'taille', type: 'SELECT', options: ['13', '14', '16'] }),
    ]);
    const ok = schema.safeParse({
      os: 'macOS',
      ram_gb: 16,
      fin_support: '2029-01-01',
      garantie: true,
      taille: '14',
    });
    expect(ok.success).toBe(true);
  });

  it('rejects a missing required field', () => {
    const schema = buildFieldsSchema([field({ key: 'os', required: true })]);
    expect(schema.safeParse({}).success).toBe(false);
  });

  it('accepts a missing optional field', () => {
    const schema = buildFieldsSchema([field({ key: 'os' })]);
    expect(schema.safeParse({}).success).toBe(true);
  });

  it('rejects an unknown key', () => {
    const schema = buildFieldsSchema([field({ key: 'os' })]);
    expect(schema.safeParse({ os: 'x', hacker: 'y' }).success).toBe(false);
  });

  it('rejects a SELECT value outside the options', () => {
    const schema = buildFieldsSchema([field({ key: 'taille', type: 'SELECT', options: ['13'] })]);
    expect(schema.safeParse({ taille: '17' }).success).toBe(false);
  });

  it('rejects an invalid DATE and a wrongly typed NUMBER', () => {
    const schema = buildFieldsSchema([
      field({ key: 'd', type: 'DATE' }),
      field({ key: 'n', type: 'NUMBER' }),
    ]);
    expect(schema.safeParse({ d: 'pas une date', n: 1 }).success).toBe(false);
    expect(schema.safeParse({ d: '2029-01-01', n: 'seize' }).success).toBe(false);
  });

  it('accepts an empty object when nothing is required', () => {
    const schema = buildFieldsSchema([field({ key: 'os' })]);
    expect(schema.safeParse({}).success).toBe(true);
  });
});
