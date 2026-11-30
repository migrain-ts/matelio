# Base de données

PostgreSQL 16 via Prisma 6 (`packages/database`). Le schéma complet vit dans
`packages/database/prisma/schema.prisma` ; ce document enregistre les choix
de modélisation.

## Entités du référentiel (V0.2)

- **Organization** — le tenant. Toutes les tables métier portent
  `organizationId` indexé ; le scoping est systématique côté services (voir
  [MULTI-TENANCY.md](MULTI-TENANCY.md)).
- **Category** + **CategoryField** — les catégories d'actifs et leurs
  définitions de champs personnalisés (clé machine, libellé, type
  `TEXT|NUMBER|DATE|BOOLEAN|SELECT`, requis, options, `trackedForAlerts`
  réservé aux `DATE`). Archivage (soft) si aucun actif non archivé ne les
  utilise. Unicité du nom par org.
- **Establishment** / **Location** — emplacements hiérarchiques
  (`parentId` auto-référencé, cycles interdits côté service), rattachés
  optionnellement à un établissement.
- **Asset** — la fiche actif, générique (physique ou non). Unicité de
  `internalRef` par org ; `serialNumber` indexé (doublons détectés à
  l'import, pas d'unicité stricte en base). `status` suit l'enum
  `AssetStatus` (11 états), transitions validées côté service
  (`ASSET_TRANSITIONS`).
- **AssetStatusHistory** — append-only, une ligne par changement
  (`fromStatus` null = création), motif et auteur.
- **AuditLog** — append-only (V0.1), instrumenté dans chaque service.

## Champs personnalisés : JSONB validé Zod (choix tranché)

Le design doc (§8) laissait le choix entre JSONB validé et table EAV.

**Choix : JSONB (`Asset.customFields`), validé à chaque écriture par le
schéma Zod compilé des `CategoryField` de la catégorie
(`buildFieldsSchema`, `.strict()` — clés inconnues rejetées).**

- Pour : une seule ligne par actif, requêtes Prisma natives sur le JSONB,
  pas de jointures EAV, la validation reste la source de vérité (les
  définitions peuvent évoluer, les valeurs ne sont jamais lues sans le
  schéma du moment).
- Contre (accepté) : pas d'index fine-grained par champ (inutile avant le
  moteur d'alertes V0.4, qui scanne des volumes de TPE/PME) ; pas de
  contrainte FK sur les valeurs.
- Sortie de secours : la migration vers une table EAV reste possible — les
  définitions de champs sont déjà relationnelles (`CategoryField`), seules
  les valeurs sont JSON.

## Conventions

- Identifiants `cuid()` générés par Prisma.
- Soft-delete par `archivedAt` (catégories, établissements, emplacements,
  actifs archivés via statut `ARCHIVED`).
- Chaque table métier porte au moins un index `(organizationId, …)` adapté
  à ses requêtes (statut, serial, nom, createdAt).
