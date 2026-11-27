# Multi-tenancy

Matelio est multi-tenant : chaque organisation ne voit jamais les données
d'une autre (PRD §2.5, §7.1). Ce document décrit le mécanisme, implémenté en
V0.1b.

## Modèle

- Toute entité métier porte un `organizationId` (les événements d'audit
  `auth.*` font exception : ils précèdent le contexte d'org, leur
  `organizationId` est nullable).
- `OrganizationMember` relie un `User` à une `Organization` avec un `Role`
  (OWNER, ADMINISTRATOR, ASSET_MANAGER, MANAGER, EMPLOYEE, VIEWER) —
  contrainte unique sur le couple.

## Chaîne de résolution (api)

1. `SessionGuard` authentifie : cookie `matelio_session` → `request.user`.
2. `TenantGuard` autorise : header `X-Matelio-Organization` + membership en
   base → `request.tenant = { organizationId, role, userId }`. Sans header :
   **400**. Sans membership : **404** (on ne révèle pas l'existence d'une
   org). L'org n'est **jamais** acceptée sans vérification du membership.
3. `RoleGuard` (via `@RequiresRole(...)`) : lit `request.tenant.role` —
   exécuté au stade des guards, avant l'intercepteur.
4. `TenantInterceptor` établit l'`AsyncLocalStorage` : les services lisent
   `TenantContext.get()` et scopent **toutes** leurs requêtes Prisma sur
   `organizationId`.

Le décorateur `@UseTenant()` compose 2–4. Les routes tenant vivent sous
`/organizations/current/...` : l'org vient du contexte vérifié, jamais du
path.

## Preuve automatisée

`apps/api/src/tenancy/isolation.integration.test.ts` — parcours 8 du PRD :
lecture croisée 404 dans les deux sens, listes scopées, 400 sans header,
401 sans session. Le test a été validé par mutation (guard cassé → échec).
Toute nouvelle route tenant doit passer par `@UseTenant()` ; ce fichier est
la garde de régression.
