// The data layer's public interface. Code outside src/server/data imports from here only.
// Tenant data is reached through functions that take a TenantContext and call withTenant;
// withTenant itself and transaction handles stay inside this folder.
export { configureDatabase, closeDatabase } from './db';
export type { TenantContext } from './tenant';
export { checkDatabase } from './health';
