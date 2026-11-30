# Architecture

> État V0.2 — fondations + référentiel d'actifs. Ce document grandit avec le
> produit ; la cible complète est décrite dans le [PRD](../product/PRD.md) §6
> et les décisions dans le [design doc](../superpowers/specs/2026-11-26-matelio-design.md).

## Vue d'ensemble

Monolithe modulaire dans un monorepo pnpm + Turborepo. Pas de microservices.

```
apps/
  web/       Next.js 15 (App Router, React 19, Tailwind 4, shadcn/ui)
  api/       NestJS 11 — REST, Swagger sur /docs, logs Pino
  worker/    Process Node — consommateur BullMQ (jobs asynchrones)
packages/
  database/  Prisma 6 + PostgreSQL — client singleton, sondes de santé
  shared/    Utilitaires partagés (validation d'environnement Zod)
```

## Flux

- La **web** consomme l'api côté serveur (`API_URL`) et côté client
  (`NEXT_PUBLIC_API_URL`, cookies `credentials: 'include'`). Aucune logique
  métier dans les composants.
- L'**api** est la seule à parler à PostgreSQL. Les contrôleurs ne portent
  aucune logique métier : ils délèguent aux services.
- Le **worker** consomme les queues BullMQ (Redis) : emails transactionnels
  (nodemailer/SMTP) et futurs jobs lourds (exports, rappels).
- L'**api** et le **worker** valident leur environnement au démarrage via
  `parseEnv` (`@matelio/shared`) et refusent de démarrer si une variable
  manque ; la **web** a un défaut documenté pour `API_URL`.

## Décisions structurantes déjà prises

- **Auth passwordless** (V0.1b) : magic links à usage unique, sessions
  opaques hashées, pas de signup public. Détails :
  [SECURITY.md](SECURITY.md).
- **Multi-tenant strict** (V0.1b) : org résolue par header + membership,
  contexte AsyncLocalStorage, scoping systématique, isolation prouvée par
  tests. Détails : [MULTI-TENANCY.md](MULTI-TENANCY.md).
- **Journal d'audit append-only** (V0.1b, design doc décision 9) :
  instrumenté dans chaque service métier, clés sensibles rejetées.
- Stockage de fichiers : abstraction local + S3, ajoutée avec le module
  documents (design doc, décision 11) — pas de binaires dans PostgreSQL.

## Module référentiel (V0.2)

Le référentiel décrit **ce que l'organisation possède** : catégories à champs
personnalisés, établissements, emplacements hiérarchiques, fiches actifs et
leurs statuts.

### Api (`apps/api/src`)

- `categories/` — CRUD catégories + `CategoryField` (définitions de champs).
  `buildFieldsSchema()` compile les définitions en un schéma Zod strict qui
  valide chaque `customFields` d'actif. Les `fields` d'une catégorie sont
  remplacés en bloc dans une transaction. `trackedForAlerts` n'est permis que
  sur un champ `DATE` (alertes V0.4).
- `locations/` — établissements et emplacements auto-référencés ;
  `GET locations/tree` renvoie l'arbre groupé par établissement ; cycles
  interdits (409).
- `assets/` — CRUD, recherche/filtres/pagination (`buildAssetWhere`),
  transitions de statut (`status-transitions.ts`, table pure `ASSET_TRANSITIONS`,
  409 avec cibles autorisées si interdite), historisation systématique
  (`AssetStatusHistory`, première ligne `from: null` à la création),
  `allowedTransitions` exposé sur la fiche, import CSV
  (`parseAndClassify` → preview new/duplicate/invalid, commit en chunks de 200,
  doublons détectés sur `internalRef`/`serialNumber`) et export CSV
  (BOM UTF-8, en-têtes FR stables). Écritures réservées à
  OWNER / ADMINISTRATOR / ASSET_MANAGER ; lecture pour tous les membres.
- `customFields` sont stockés en **JSONB** (`Asset.customFields`), validés
  par le schéma Zod de la catégorie à chaque écriture — choix documenté dans
  [DATABASE.md](DATABASE.md).

### Web (`apps/web`)

- `lib/registry.ts` — `fetchWithSession()` (cookie + header org côté serveur),
  `buildQueryString()`, `statusLabel()` (libellés FR des statuts) et les types
  des charges utiles api.
- `lib/import-mapping.ts` — `guessMapping()` : correspondance en-têtes CSV →
  champs importables par nom normalisé (accents/casse/ponctuation ignorés).
- Pages `/assets` (liste : recherche `?q=`, filtres statut/catégorie,
  pagination), `/assets/new` (création rapide : nom + catégorie + réf.),
  `/assets/[id]` (fiche : identification, acquisition, customFields selon les
  définitions, changement de statut limité aux cibles autorisées, historique),
  `/settings/categories` (éditeur de champs dynamique),
  `/settings/locations` (arbre + création avec parent), `/assets/import`
  (assistant : mapping deviné → preview colorée → commit → rapport).
- L'export CSV passe par un route handler même origine
  (`/assets/export.csv`) qui relaie les filtres courants vers l'api avec le
  cookie de session et le header d'organisation.
