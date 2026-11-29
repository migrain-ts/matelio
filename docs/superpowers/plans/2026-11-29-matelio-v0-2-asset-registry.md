# Matelio V0.2 — Référentiel d'actifs — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un admin peut structurer son parc (catégories à champs personnalisés, établissements, emplacements hiérarchiques), créer des actifs physiques et non-physiques, changer leur statut de façon contrôlée et historisée, les retrouver (recherche/filtres), importer son parc depuis un CSV avec détection de doublons, et l'exporter.

**Architecture:** Tout vit côté api sous `/organizations/current/...` avec `@UseTenant()` (V0.1b). Champs personnalisés : définitions typées par catégorie (`CategoryField`) + valeurs en JSONB validées par un schéma Zod construit dynamiquement. Transitions de statut : fonction pure `canTransition(from, to)` dans un module domaine, appliquée par le service ; chaque changement écrit `AssetStatusHistory` + audit dans la même transaction. Import CSV en deux phases (preview → commit) avec détection de doublons par `internalRef`/`serialNumber`.

**Tech Stack:** existant V0.1b + `csv-parse` 5 (api, parsing), multer (inclus dans platform-express) pour l'upload, export CSV sérialisé à la main (pas de dep).

**Spec:** `docs/superpowers/specs/2026-11-26-matelio-design.md` (§6 V0.2, décisions 2, 3, 10) et `docs/product/PRD.md` (Module A établissements/emplacements, Module B actifs/catégories/statuts, Module J recherche/import/export, §7.2 identifiants, §7.3 historisation, §7.5 transactions).

## Global Constraints

- Contraintes V0.1a/b inchangées (TS strict, pnpm, Conventional Commits, Zod sur les bodies, audit sans secrets, `.env.example` à jour si nouvelle variable).
- Écriture (création/modification/statut/import) réservée à `OWNER`, `ADMINISTRATOR`, `ASSET_MANAGER` ; lecture pour tous les rôles (PRD Module K).
- `internalRef` unique **par organisation** (`@@unique([organizationId, internalRef])`, nullable) ; `serialNumber` **jamais unique** (PRD §7.2), indexé pour la recherche.
- Tout changement de statut : autorisé par la table de transitions, historisé (`AssetStatusHistory`), audité — dans une seule transaction (PRD §7.5).
- Pas de suppression physique : `archivedAt` (PRD §7.4). Les listes excluent les archivés par défaut.
- Prix en **centimes** (`purchasePriceCents Int?`) + `currency String @default("EUR")` — jamais de float.
- Import : un doublon détecté (même `internalRef` ou même `serialNumber` non vide dans l'org) est **signalé et ignoré**, jamais créé silencieusement (PRD Module J).
- `customFields` validés contre les `CategoryField` de la catégorie de l'actif : clé inconnue, type invalide ou requis manquant → 400.

## Review Focus

1. Transition interdite (ex. `AVAILABLE → ASSIGNED` en V0.2, ou `ARCHIVED → AVAILABLE`) → 409 avec message listant les cibles autorisées (test Task 2/5).
2. `DECOMMISSIONED → AVAILABLE` (remise en service) : autorisée mais auditée `asset.status_changed` avec `metadata.recommissioned: true` (test Task 5).
3. Import CSV avec un `serialNumber` déjà présent dans l'org → ligne classée `duplicate`, non créée, présente dans le rapport (test Task 7).
4. `customFields` avec une clé absente des définitions de la catégorie → 400 (test Task 3).
5. Emplacement dont le `parentId` créerait un cycle (A parent de B, on tente B parent de A) → 409 (test Task 4).
6. CSV malformé (guillemets non fermés, colonnes manquantes) → preview 400 avec message lisible, jamais de 500 (test Task 7).
7. Actif d'une autre org via `GET /assets/:id` → 404 (extension Task 9).

---

### Task 1: Schéma Prisma — référentiel

**Files:**
- Modify: `packages/database/prisma/schema.prisma`
- Create: `packages/database/src/registry-models.integration.test.ts`

**Interfaces:**
- Produces (consommé par tout le plan) :
  - `enum AssetKind { PHYSICAL NON_PHYSICAL }`, `enum FieldType { TEXT NUMBER DATE BOOLEAN SELECT }`
  - `enum AssetStatus { PENDING_RECEPTION AVAILABLE ASSIGNED ON_LOAN IN_MAINTENANCE IN_REPAIR OUT_OF_SERVICE LOST STOLEN DECOMMISSIONED ARCHIVED }`
  - `Category { id, organizationId, name, kind AssetKind @default(PHYSICAL), createdAt, updatedAt, archivedAt? }` + `@@unique([organizationId, name])`
  - `CategoryField { id, categoryId, key, label, type FieldType, required Boolean @default(false), options String[] @default([]), trackedForAlerts Boolean @default(false), position Int @default(0) }` + `@@unique([categoryId, key])` — `trackedForAlerts` réservé aux DATE (décision 10), validé côté service.
  - `Establishment { id, organizationId, name, address?, description?, createdAt, updatedAt, archivedAt? }` + `@@unique([organizationId, name])`
  - `Location { id, organizationId, establishmentId?, parentId?, name, description?, createdAt, updatedAt, archivedAt? }` (self-relation `parent`/`children`)
  - `Asset { id, organizationId, categoryId?, establishmentId?, locationId?, name, internalRef?, serialNumber?, description?, brand?, model?, manufacturer?, status AssetStatus @default(PENDING_RECEPTION), purchaseDate?, purchasePriceCents Int?, currency String @default("EUR"), supplierName?, warrantyEndDate?, notes?, customFields Json @default("{}"), createdAt, updatedAt, archivedAt? }` + `@@unique([organizationId, internalRef])` + index `[organizationId, status]`, `[organizationId, serialNumber]`, `[organizationId, name]`
  - `AssetStatusHistory { id, assetId, organizationId, fromStatus AssetStatus?, toStatus AssetStatus, actorUserId?, reason?, createdAt }` + `@@index([assetId, createdAt])`

- [ ] **Step 1: Test d'intégration qui échoue** — création chaîne complète (catégorie+champ, établissement, location parent/enfant, actif avec customFields), unicité `[organizationId, internalRef]` (2e insert → erreur ; deux NULL internes OK), deux actifs même `serialNumber` OK.
- [ ] **Step 2: RED** — `DATABASE_URL=… pnpm --filter @matelio/database test` FAIL.
- [ ] **Step 3: Schéma + `prisma migrate dev --name asset-registry` + generate + build.**
- [ ] **Step 4: GREEN** — nouveaux tests + existants PASS.
- [ ] **Step 5: Commit** — `feat(database): add asset registry models`

---

### Task 2: Transitions de statut — domaine pur

**Files:**
- Create: `apps/api/src/assets/status-transitions.ts`, `apps/api/src/assets/status-transitions.test.ts`

**Interfaces:**
- Produces: `ASSET_TRANSITIONS: Record<AssetStatus, AssetStatus[]>` ; `canTransition(from: AssetStatus, to: AssetStatus): boolean` ; `allowedTargets(from: AssetStatus): AssetStatus[]`. Consommé par Task 5.
- Table (V0.2) : `PENDING_RECEPTION → [AVAILABLE, ARCHIVED]` ; `AVAILABLE → [IN_MAINTENANCE, IN_REPAIR, OUT_OF_SERVICE, LOST, STOLEN, DECOMMISSIONED, ARCHIVED]` ; `ASSIGNED → [AVAILABLE, IN_MAINTENANCE, OUT_OF_SERVICE]` (posée par V0.3, la transition existe déjà) ; `ON_LOAN → [AVAILABLE, LOST, STOLEN]` ; `IN_MAINTENANCE/IN_REPAIR → [AVAILABLE, OUT_OF_SERVICE, DECOMMISSIONED]` ; `OUT_OF_SERVICE → [AVAILABLE, DECOMMISSIONED]` ; `LOST/STOLEN → [AVAILABLE, DECOMMISSIONED]` ; `DECOMMISSIONED → [AVAILABLE]` (remise en service explicite, PRD Module B) ; `ARCHIVED → []` (terminal).

- [ ] **Step 1: Tests qui échouent** — chaque ligne de la table (un `it.each`), interdits notables (`AVAILABLE→ASSIGNED` false, `ARCHIVED→AVAILABLE` false, `DECOMMISSIONED→AVAILABLE` true), `allowedTargets` triée stable.
- [ ] **Step 2: RED.** **Step 3: Implémenter la table + 2 fonctions.** **Step 4: GREEN.**
- [ ] **Step 5: Commit** — `feat(api): add asset status transition table`

---

### Task 3: Catégories et champs personnalisés

**Files:**
- Create: `apps/api/src/categories/categories.service.ts`, `.controller.ts`, `.module.ts`, `categories.service.test.ts`, `custom-fields.validator.ts`, `custom-fields.validator.test.ts`
- Modify: `apps/api/src/app.module.ts`, `apps/api/src/audit/audit.service.ts` (actions)

**Interfaces:**
- Produces:
  - `buildFieldsSchema(fields: CategoryFieldDef[]): ZodTypeAny` — objet Zod : TEXT→string, NUMBER→number, DATE→string datetime ISO, BOOLEAN→boolean, SELECT→enum(options) ; `required` sinon optional ; clé inconnue → rejet (`strict()`).
  - `CategoriesService` : `list()` (avec fields, non archivées) ; `create({name, kind, fields[]})` ; `update(id, {name?, kind?, fields?})` — `fields` **remplacé en bloc** dans une transaction (deleteMany + createMany) ; `archive(id)` — 409 si des actifs non archivés l'utilisent ; `getFieldDefs(categoryId, tx?)` consommé par Task 5.
  - Audit : `'category.created' | 'category.updated' | 'category.archived'`.
  - Routes : `GET/POST /organizations/current/categories`, `PATCH /:id`, `POST /:id/archive` — écriture `OWNER, ADMINISTRATOR, ASSET_MANAGER`.
- Validation : `trackedForAlerts: true` sur un champ non-DATE → 400.

- [ ] **Step 1: Tests qui échouent** — validator (chaque type, requis manquant, clé inconnue, SELECT hors options) ; service DB (create+list, update remplace les fields, archive bloquée si actif lié — créer l'actif en SQL direct, le modèle existe depuis Task 1) ; 400 sur trackedForAlerts non-DATE.
- [ ] **Step 2: RED.** **Step 3: Implémenter.** **Step 4: GREEN.**
- [ ] **Step 5: Commit** — `feat(api): add categories with typed custom fields`

---

### Task 4: Établissements et emplacements

**Files:**
- Create: `apps/api/src/locations/establishments.service.ts`, `locations.service.ts`, `locations.controller.ts`, `locations.module.ts`, `locations.service.test.ts`
- Modify: `apps/api/src/app.module.ts`, audit actions

**Interfaces:**
- Produces:
  - `EstablishmentsService` : `list()`, `create({name, address?, description?})`, `update(id, …)`, `archive(id)` (409 si actifs liés).
  - `LocationsService` : `tree()` (arborescence par établissement, non archivés) ; `create({name, establishmentId?, parentId?, description?})` — parent doit appartenir à la même org (et même établissement si les deux sont posés) ; `update(id, {name?, parentId?, …})` — **détection de cycle** : remonter la chaîne des ancêtres, si `id` rencontré → 409 ; `archive(id)` (409 si enfants ou actifs).
  - Audit : `'establishment.created|updated|archived'`, `'location.created|updated|archived'`.
  - Routes sous `/organizations/current` : `GET/POST /establishments`, `PATCH /establishments/:id`, `POST /establishments/:id/archive`, idem `/locations` + `GET /locations/tree`.

- [ ] **Step 1: Tests qui échouent** — arbre à 3 niveaux ; cycle A→B→A → 409 ; parent d'une autre org → 404 ; archive avec enfant → 409 ; unicité nom établissement par org → 409 propre (catch P2002 → Conflict).
- [ ] **Step 2: RED.** **Step 3: Implémenter.** **Step 4: GREEN.**
- [ ] **Step 5: Commit** — `feat(api): add establishments and hierarchical locations`

---

### Task 5: Actifs — CRUD, fiche, statut, historique

**Files:**
- Create: `apps/api/src/assets/assets.service.ts`, `assets.controller.ts`, `assets.module.ts`, `assets.service.test.ts`
- Modify: `apps/api/src/app.module.ts`, audit actions

**Interfaces:**
- Produces:
  - `AssetsService.create(dto)` — valide `customFields` via Task 3 si `categoryId`, vérifie que category/establishment/location appartiennent à l'org (sinon 400), statut initial `PENDING_RECEPTION` (ou `AVAILABLE` si `dto.status` fourni et ∈ `{PENDING_RECEPTION, AVAILABLE}`), écrit la 1re ligne `AssetStatusHistory` (from null) + audit `'asset.created'` — transaction.
  - `update(id, dto)` — mêmes validations ; audit `'asset.updated'` avec `{changed: string[]}` (noms des champs, pas les valeurs).
  - `changeStatus(id, to, reason?)` — `canTransition` sinon 409 `{message, allowedTargets}` ; transaction : update + history + audit `'asset.status_changed'` (`metadata: {from, to, recommissioned?: true}` si DECOMMISSIONED→AVAILABLE).
  - `getById(id)` — fiche complète + category(fields) + history desc ; cross-org → 404 naturel (scoping orgId dans le where).
  - `list(query)` — Task 6.
  - Routes : `POST /organizations/current/assets`, `GET /assets/:id`, `PATCH /assets/:id`, `POST /assets/:id/status` `{toStatus, reason?}`, `GET /assets/:id/history`. Écriture : 3 rôles d'écriture.
  - `AssetDto` Zod : name 1–120 ; internalRef/serialNumber ≤ 120 ; purchasePriceCents int ≥ 0 ; purchaseDate/warrantyEndDate ISO date ; customFields record.

- [ ] **Step 1: Tests qui échouent** (DB) — create avec customFields valides / rejetés ; internalRef dupliqué → 409 (catch P2002) ; changeStatus OK → history 2 lignes + statut ; interdit → 409 avec allowedTargets ; DECOMMISSIONED→AVAILABLE → audit recommissioned ; categoryId d'une autre org → 400 ; getById cross-org → null/404.
- [ ] **Step 2: RED.** **Step 3: Implémenter.** **Step 4: GREEN.**
- [ ] **Step 5: Commit** — `feat(api): add assets with controlled status changes and history`

---

### Task 6: Recherche, filtres, pagination

**Files:**
- Modify: `apps/api/src/assets/assets.service.ts`, `assets.controller.ts`
- Create: `apps/api/src/assets/assets-search.test.ts`

**Interfaces:**
- Produces: `GET /organizations/current/assets?q=&status=&categoryId=&establishmentId=&locationId=&page=1&pageSize=25&sort=name|createdAt|status&dir=asc|desc` → `{ items: AssetSummary[], total, page, pageSize }`. `q` : insensible à la casse sur `name`, `internalRef`, `serialNumber` (`OR` contains). `pageSize` borné 1–100. Exclut les archivés sauf `status=ARCHIVED`. Summary : id, name, internalRef, serialNumber, status, category{name,kind}, establishment{name}, location{name}.

- [ ] **Step 1: Tests qui échouent** (DB, seed ~15 actifs variés) — q trouve par serial partiel casse mélangée ; filtre status+category combiné ; pagination page 2 ; tri name desc ; archivés exclus ; total exact.
- [ ] **Step 2: RED.** **Step 3: Implémenter (Prisma where dynamique + count).** **Step 4: GREEN.**
- [ ] **Step 5: Commit** — `feat(api): add asset search, filters and pagination`

---

### Task 7: Import CSV — preview avec détection de doublons

**Files:**
- Create: `apps/api/src/assets/import.service.ts`, `import.service.test.ts`, `apps/api/test-fixtures/assets-valid.csv`, `assets-duplicates.csv`, `assets-malformed.csv`
- Modify: `apps/api/src/assets/assets.controller.ts` (route preview), `assets.module.ts`

**Interfaces:**
- Produces:
  - `POST /organizations/current/assets/import/preview` — multipart `file` (CSV, ≤ 2 Mo) + champ `mapping` (JSON : `{ csvColumn: assetField }`, champs cibles : name, internalRef, serialNumber, description, brand, model, manufacturer, category (par nom), establishment (par nom), location (par nom), purchaseDate, purchasePrice (euros → centimes), supplierName, warrantyEndDate).
  - `ImportPreviewRow = { line: number; status: 'new' | 'duplicate' | 'invalid'; reason?: string; data: Record<string, unknown> }` ; réponse `{ rows, summary: { total, new, duplicates, invalid } }`.
  - Parsing `csv-parse` (colonnes, trim, relax_quotes:false) ; CSV malformé → 400 lisible ; colonne mappée absente → 400 ; ligne : name manquant → invalid ; catégorie inconnue → invalid (pas de création implicite en V0.2) ; doublon = internalRef ou serialNumber déjà en base **ou déjà vu plus tôt dans le fichier**.
  - `parseAndClassify(buffer, mapping, organizationId): Promise<ImportPreview>` — consommé par Task 8.

- [ ] **Step 1: Tests qui échouent** — fixtures : valide (5 lignes → new), doublons (interne + serial + intra-fichier), malformé (400), mapping colonne absente (400), prix « 1 234,56 » → 123456 centimes, date FR `31/12/2024` → ISO.
- [ ] **Step 2: RED.** **Step 3: Implémenter.** **Step 4: GREEN.**
- [ ] **Step 5: Commit** — `feat(api): add csv import preview with duplicate detection`

---

### Task 8: Import commit + export CSV

**Files:**
- Modify: `apps/api/src/assets/import.service.ts`, `assets.controller.ts`, `import.service.test.ts`
- Create: `apps/api/src/assets/export.service.ts`, `export.service.test.ts`

**Interfaces:**
- Produces:
  - `POST …/assets/import/commit` (même multipart) → re-classifie puis crée les `new` en **une transaction par lot** (chunk de 200) : statut initial `AVAILABLE`, history initiale, audit unique `'asset.imported'` `{count}` ; réponse `{ created, skippedDuplicates, invalid, errors: [] }`.
  - `GET …/assets/export.csv?` + mêmes filtres que Task 6 → `text/csv; charset=utf-8`, BOM UTF-8 (Excel FR), en-têtes FR stables, échappement guillemets ; audit `'assets.exported'` `{count}`.
  - `toCsv(rows: Record<string, string>[], headers: string[]): string` — fonction pure testée (virgules, guillemets, sauts de ligne, accents).

- [ ] **Step 1: Tests qui échouent** — commit crée exactement les `new` du preview (re-import du même fichier → 0 créé, tout duplicate) ; toCsv (échappement) ; export filtré contient les bonnes lignes + BOM.
- [ ] **Step 2: RED.** **Step 3: Implémenter.** **Step 4: GREEN.**
- [ ] **Step 5: Commit** — `feat(api): add csv import commit and filtered csv export`

---

### Task 9: Extension isolation multi-tenant

**Files:**
- Modify: `apps/api/src/tenancy/isolation.integration.test.ts`

**Interfaces:** consomme tout le plan. Scénario ajouté : A crée catégorie + actif ; B `GET /assets/:idA` → 404 ; B `GET /assets` ne liste rien de A ; B `PATCH /assets/:idA` → 404 ; B `GET /categories` vide.

- [ ] **Step 1: Écrire les cas.** **Step 2: PASS** (le scoping existe ; si un cas échoue → bug réel, systematic-debugging). **Step 3: Vérifier la morsure** : retirer `organizationId` du where de `getById` → le test cross-org échoue → rétablir. Les deux observations au ledger.
- [ ] **Step 4: Commit** — `test(api): extend tenant isolation proof to assets and categories`

---

### Task 10: Web — liste, création, fiche, statut

**Files:**
- Create: `apps/web/app/(app)/assets/page.tsx`, `apps/web/app/(app)/assets/new/page.tsx`, `apps/web/app/(app)/assets/[id]/page.tsx`, `apps/web/components/assets-table.tsx`, `asset-filters.tsx`, `asset-form.tsx`, `status-badge.tsx`, `status-change-form.tsx`, `apps/web/lib/registry.ts` (+test)
- Modify: `apps/web/app/(app)/layout.tsx` (nav : Actifs, Membres, Paramètres)

**Interfaces:**
- Consumes: routes Tasks 3–6. Server components fetch avec cookie (pattern `members/page.tsx`) ; `lib/registry.ts` : `fetchWithSession(path, session, orgId)` factorisé (déduplique le pattern de members/page).
- Liste : recherche (input → `?q=`), filtres statut/catégorie (select), pagination ; badge statut coloré (map statut→label FR + couleur). Fiche : sections identification/acquisition/statut + customFields affichés via les définitions de la catégorie + historique (timeline simple). Formulaire : création rapide (name + catégorie + internalRef) puis édition complète sur la fiche ; champs custom rendus selon `FieldType` (input/number/date/checkbox/select). Changement de statut : select limité aux `allowedTargets` (fournies par `GET /assets/:id` — ajouter `allowedTransitions` à la réponse fiche côté api, une ligne).

- [ ] **Step 1: Tests qui échouent** — `lib/registry.ts` (headers, query string) + `statusLabel()` map.
- [ ] **Step 2: RED.** **Step 3: Implémenter.** **Step 4: GREEN + `next build` + vérif réelle** : api+web up, seed, création d'un actif via curl, page liste/fiche rendues (curl HTML).
- [ ] **Step 5: Commit** — `feat(web): add asset list, detail, creation and status change`

---

### Task 11: Web — paramètres + assistant d'import + export

**Files:**
- Create: `apps/web/app/(app)/settings/categories/page.tsx`, `settings/locations/page.tsx`, `apps/web/components/category-form.tsx` (éditeur de champs dynamique), `location-tree.tsx`, `establishment-form.tsx`, `apps/web/app/(app)/assets/import/page.tsx`, `components/import-wizard.tsx`
- Modify: `apps/web/app/(app)/assets/page.tsx` (boutons Import/Export), layout nav

**Interfaces:**
- Paramètres : CRUD catégories (éditeur de fields : ajout/suppression de lignes key/label/type/required/options/trackedForAlerts), établissements (form simple), emplacements (arbre indenté + création avec parent).
- Import wizard (client) : 1) fichier + mapping auto-deviné (en-têtes CSV lus côté client via la première ligne, correspondance par nom normalisé, selects modifiables) ; 2) POST preview → table colorée new/duplicate/invalid avec raisons ; 3) bouton « Importer N actifs » → commit → écran rapport. Export : lien direct `GET …/export.csv?filtres courants` (anchor avec cookie — même origine, `credentials` implicite en navigation).

- [ ] **Step 1: Tests** — `guessMapping(headers: string[]): Record<string,string>` (pur, testé : « N° série »→serialNumber, « Prix »→purchasePrice…).
- [ ] **Step 2: RED.** **Step 3: Implémenter.** **Step 4: GREEN + build.**
- [ ] **Step 5: Commit** — `feat(web): add settings pages, import wizard and export`

---

### Task 12: E2E parcours 1 + docs

**Files:**
- Create: `e2e/assets.spec.ts`, `e2e/fixtures/import.csv`
- Modify: `docs/architecture/ARCHITECTURE.md` (module référentiel), `README.md` (features), `docs/architecture/SECURITY.md` si nouvelles routes sensibles (import)

**Interfaces:**
- E2E (owner seedé, login via helper existant — extraire le login magic-link de auth.spec en `e2e/helpers/login.ts` réutilisable) : créer une catégorie « Ordinateurs » avec un champ DATE suivi, un établissement + un emplacement via l'UI paramètres ; créer un actif via le formulaire ; le retrouver par recherche (serial partiel) ; changer son statut (AVAILABLE→IN_MAINTENANCE) ; vérifier l'historique sur la fiche ; importer `import.csv` (3 nouveaux + 1 doublon) via le wizard → rapport « 3 créés, 1 doublon » ; la liste montre 4 actifs.

- [ ] **Step 1: Extraire `loginAsOwner(page, email)` + écrire le spec.**
- [ ] **Step 2: RED** (pages inexistantes au premier run partiel — les steps passent au fil de l'implémentation Task 10/11 ; ici tout doit déjà exister → si RED injustifié, systematic-debugging).
- [ ] **Step 3: PASS avec stack complète.**
- [ ] **Step 4: Docs + vérification finale `--force`** : `turbo run lint typecheck test build --force --filter=!@matelio/e2e` puis `pnpm test:e2e` — tout vert, pas de cache.
- [ ] **Step 5: Commit** — `test(e2e): cover asset registry journey and document v0.2`
