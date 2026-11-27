import { AsyncLocalStorage } from 'node:async_hooks';
import type { Role } from '@matelio/database';

export interface TenantInfo {
  organizationId: string;
  role: Role;
  userId: string;
}

const storage = new AsyncLocalStorage<TenantInfo>();

export const TenantContext = {
  run<T>(tenant: TenantInfo, fn: () => T): T {
    return storage.run(tenant, fn);
  },
  get(): TenantInfo {
    const tenant = storage.getStore();
    if (!tenant) {
      throw new Error('TenantContext used outside of a tenant scope');
    }
    return tenant;
  },
};
