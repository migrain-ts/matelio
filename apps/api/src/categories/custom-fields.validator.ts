import { z, type ZodTypeAny } from 'zod';
import type { FieldType } from '@matelio/database';

export interface CategoryFieldDef {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  options: string[];
  trackedForAlerts: boolean;
}

export function buildFieldsSchema(fields: CategoryFieldDef[]): ZodTypeAny {
  const shape: Record<string, ZodTypeAny> = {};
  for (const field of fields) {
    let schema: ZodTypeAny;
    switch (field.type) {
      case 'TEXT':
        schema = z.string();
        break;
      case 'NUMBER':
        schema = z.number();
        break;
      case 'DATE':
        schema = z
          .string()
          .refine((value) => !Number.isNaN(Date.parse(value)), 'invalid ISO date');
        break;
      case 'BOOLEAN':
        schema = z.boolean();
        break;
      case 'SELECT':
        schema = z.enum(field.options as [string, ...string[]]);
        break;
    }
    shape[field.key] = field.required ? schema : schema.optional();
  }
  return z.object(shape).strict();
}
