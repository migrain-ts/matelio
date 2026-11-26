# Matelio V0.1a — Squelette du monorepo — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un monorepo pnpm + Turborepo qui build, teste et tourne : web Next.js, api NestJS, worker BullMQ, PostgreSQL + Prisma, Redis, Docker Compose de dev, CI GitHub Actions verte.

**Architecture:** Trois apps (`web`, `api`, `worker`) et deux packages (`database`, `shared`) dans un monorepo Turborepo. L'api expose `GET /health` qui vérifie PostgreSQL via le package `database`. Le worker consomme une queue BullMQ `ping`. La web affiche le statut de l'api. Aucun modèle métier dans ce plan (ça, c'est le plan B : auth/orgs).

**Tech Stack:** Node 22 LTS, pnpm 9, Turborepo 2, TypeScript strict, Next.js 15 + React 19 + Tailwind 4 + shadcn/ui, NestJS 11 + nestjs-pino + Zod, Prisma 6 + PostgreSQL 16, BullMQ 5 + Redis 7, Vitest 3, Playwright 1, Docker Compose, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-11-26-matelio-design.md` (décisions 8, 9, 12) et `PROJECT.txt` (PRD §5 stack, §6 architecture, §12 distribution, §16 règles absolues).

## Global Constraints

- TypeScript `strict: true` partout, `noUncheckedIndexedAccess: true` ; aucun `any` injustifié (PRD §16).
- Gestionnaire de paquets : **pnpm uniquement** (jamais npm/yarn). Scope des packages : `@matelio/*`.
- Node 22 LTS ; `"engines"` dans le `package.json` racine.
- Aucune donnée fictive, aucun modèle métier factice : le schéma Prisma reste vide de modèles dans ce plan.
- Aucune logique métier dans les contrôleurs (PRD §16) — ici : le contrôleur health délègue au service.
- Commits : Conventional Commits (`feat:`, `chore:`, `test:`…), messages en anglais, code et identifiants en anglais, commentaires rares.
- Secrets en variables d'environnement ; `.env` jamais commité ; `.env.example` documenté (PRD §12.1).
- Ports : web 3000, api 3001, PostgreSQL 5432, Redis 6379, Mailpit 1025 (SMTP) / 8025 (UI).
- Licence AGPL-3.0 à la racine (PRD §12.1).

## Review Focus

1. `.env` absent ou incomplet → l'api doit **refuser de démarrer** avec une erreur listant les variables manquantes (test Task 2, Step 1).
2. PostgreSQL arrêté → `GET /health` répond **503** `{status:'degraded', db:'down'}`, pas un crash ni un 200 (test Task 4, Step 1).
3. CI sans `prisma generate` avant typecheck → échec de build ; l'ordre des étapes CI doit le garantir (Task 8, Step 1).
4. `turbo.json` sans déclaration `env` → cache turbo empoisonné entre environnements ; les variables lues au build sont déclarées (Task 1, Step 3).
5. `DATABASE_URL` pointant vers une base inexistante → `prisma migrate dev` la crée ou échoue clairement, jamais de succès silencieux (vérification Task 3, Step 4).

---

### Task 1: Initialisation du repo et de l'outillage

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `.gitignore`, `.nvmrc`, `.env.example`, `LICENSE`, `README.md`, `eslint.config.mjs`, `.prettierrc.json`
- Move: `PROJECT.txt` → `docs/product/PRD.md`
- Modify: `docs/superpowers/specs/2026-11-26-matelio-design.md` (référence `PROJECT.txt` → `docs/product/PRD.md`, deux occurrences : en-tête et §9)

**Interfaces:**
- Produces: pipeline turbo `build`, `lint`, `typecheck`, `test` ; tsconfig de base étendu par toutes les apps ; commande racine `pnpm dev` (parallèle web+api+worker).

- [ ] **Step 1: Initialiser git et la structure workspace**

`git init -b main`. `pnpm-workspace.yaml` : packages `apps/*` et `packages/*`. `package.json` racine : `private`, `packageManager: pnpm@9.15.0`, `engines: {node: ">=22"}`, scripts `dev/build/lint/typecheck/test` délégués à `turbo`. `.nvmrc` : `22`. `.gitignore` : `node_modules`, `.next`, `dist`, `.env`, `coverage`, `.turbo`.

- [ ] **Step 2: tsconfig de base et formatage**

`tsconfig.base.json` : `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `moduleResolution: "Bundler"` pour web / surcharge `NodeNext` côté api, `target: ES2022`. `eslint.config.mjs` (flat config) : typescript-eslint recommended + règle `no-explicit-any: error`. `.prettierrc.json` minimal.

- [ ] **Step 3: `turbo.json`**

Tâches `build` (dependsOn `^build`, outputs `.next/**`, `dist/**`), `lint`, `typecheck`, `test`. Déclarer `env` sur `build`/`test` : `DATABASE_URL`, `REDIS_URL`, `API_URL` (cf. Review Focus 4).

- [ ] **Step 4: Licence, README, déplacement du PRD**

`LICENSE` = texte canonique AGPL-3.0. `README.md` : nom, pitch une ligne, badges CI/licence (placeholders), prérequis (Node 22, pnpm 9, Docker), commandes dev — squelette à enrichir en Task 9. `git mv PROJECT.txt docs/product/PRD.md` et mise à jour des deux références dans le design doc.

- [ ] **Step 5: Vérifier l'outillage à vide**

Run: `pnpm install && pnpm turbo run build --dry`
Expected: succès, pipeline résolu (aucune tâche, aucune erreur).

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: initialize pnpm/turborepo monorepo with tooling"
```

---

### Task 2: `packages/shared` — validation d'environnement

**Files:**
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`, `packages/shared/src/env.ts`, `packages/shared/src/env.test.ts`, `packages/shared/vitest.config.ts`

**Interfaces:**
- Produces: `parseEnv<T extends z.ZodTypeAny>(schema: T, source: Record<string, string | undefined>): z.infer<T>` — retourne l'env parsé, **throw** une `Error` dont le message liste chaque variable manquante/invalide, une par ligne, préfixée `Invalid environment:`. Consommé par Task 4 (api) et Task 5 (worker).

- [ ] **Step 1: Écrire le test qui échoue**

`env.test.ts` : (a) schéma `z.object({DATABASE_URL: z.string().url()})` + source valide → retourne `{DATABASE_URL}` typé ; (b) source `{}` → throw, message contient `Invalid environment:` et `DATABASE_URL` ; (c) deux variables invalides → les deux noms apparaissent dans le message.

- [ ] **Step 2: Vérifier l'échec**

Run: `pnpm --filter @matelio/shared test`
Expected: FAIL — `parseEnv is not defined` / module introuvable.

- [ ] **Step 3: Implémenter `parseEnv` dans `src/env.ts`**

`schema.safeParse(source)` ; sur échec, formater `error.issues` (un `path: message` par ligne) dans une `Error` ; sur succès, retourner `data`. Ré-exporter depuis `src/index.ts`. Dépendance : `zod@^3.25`.

- [ ] **Step 4: Vérifier le passage**

Run: `pnpm --filter @matelio/shared test`
Expected: 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/shared
git commit -m "feat(shared): add parseEnv environment validation helper"
```

---

### Task 3: `packages/database` — Prisma + PostgreSQL

**Files:**
- Create: `packages/database/package.json`, `packages/database/tsconfig.json`, `packages/database/prisma/schema.prisma`, `packages/database/src/index.ts`, `packages/database/src/client.ts`, `packages/database/src/health.ts`, `packages/database/src/health.integration.test.ts`, `packages/database/vitest.config.ts`

**Interfaces:**
- Consumes: `parseEnv` (Task 2), `DATABASE_URL` (Task 7 compose).
- Produces: `prisma: PrismaClient` (singleton, évite la multiplication de connexions en dev via `globalThis`) ; `checkDatabase(): Promise<boolean>` — `true` si `SELECT 1` répond, `false` sinon (jamais de throw). Consommé par Task 4.

- [ ] **Step 1: Schéma Prisma sans modèle**

`schema.prisma` : `generator client` (provider `prisma-client-js`), `datasource db` (postgresql, `env("DATABASE_URL")`). **Aucun modèle** — les modèles métier arrivent au plan B. `package.json` : scripts `generate: prisma generate`, `migrate: prisma migrate dev`, dépendance `prisma@^6` + `@prisma/client@^6`.

- [ ] **Step 2: Écrire le test d'intégration qui échoue**

`health.integration.test.ts` (vitest, `testTimeout: 15000`) : `checkDatabase()` retourne `true` quand PostgreSQL tourne ; après `await prisma.$disconnect()`, un second client pointant vers `postgresql://localhost:59999/nope` retourne `false` (pas de throw). Le premier cas exige le service Task 7 — le test est skippé si `DATABASE_URL` est absente (`test.skipIf`).

- [ ] **Step 3: Implémenter client + health**

`client.ts` : singleton `prisma`. `health.ts` : `checkDatabase` = `prisma.$queryRaw\`SELECT 1\`` dans un try/catch → booléen. `pnpm --filter @matelio/database generate`.

- [ ] **Step 4: Vérifier contre un vrai PostgreSQL**

Le compose n'existe pas encore (Task 7) : lancer un postgres jetable —
`docker run -d --name matelio-pg -p 5432:5432 -e POSTGRES_USER=matelio -e POSTGRES_PASSWORD=matelio -e POSTGRES_DB=matelio postgres:16-alpine`

Avec `DATABASE_URL=postgresql://matelio:matelio@localhost:5432/matelio` :
Run: `pnpm --filter @matelio/database test`
Expected: PASS (cas `true` ; cas `false` passe sans service sur le port 59999). Puis `pnpm --filter @matelio/database migrate` → « Already in sync » (schéma vide, aucune migration destructive). Garder ce conteneur pour Task 4 ; Task 7 le remplacera par le compose (`docker rm -f matelio-pg` à ce moment-là).

- [ ] **Step 5: Commit**

```bash
git add packages/database
git commit -m "feat(database): add prisma client singleton and checkDatabase health probe"
```

---

### Task 4: `apps/api` — NestJS + health endpoint

**Files:**
- Create: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/nest-cli.json`, `apps/api/vitest.config.ts`, `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/src/env.ts`, `apps/api/src/health/health.module.ts`, `apps/api/src/health/health.controller.ts`, `apps/api/src/health/health.service.ts`, `apps/api/src/health/health.controller.test.ts`, `apps/api/src/health/health.service.test.ts`

**Interfaces:**
- Consumes: `parseEnv` (Task 2), `prisma`, `checkDatabase` (Task 3).
- Produces: `GET /health` → 200 `{"status":"ok","db":"up"}` ou 503 `{"status":"degraded","db":"down"}` ; Swagger sur `/docs` ; logs Pino JSON. Env api : `DATABASE_URL` (url), `REDIS_URL` (url), `API_PORT` (number, défaut 3001), `WEB_ORIGIN` (url, pour CORS). Base pour tous les modules métier du plan B.

- [ ] **Step 1: Écrire les tests qui échouent**

`health.service.test.ts` : `HealthService.getStatus()` retourne `{status:'ok', db:'up'}` quand `checkDatabase` (mocké) résout `true` ; `{status:'degraded', db:'down'}` quand `false`. `health.controller.test.ts` (supertest sur module de test Nest) : 200 + corps `ok` ; 503 + corps `degraded` quand le service renvoie degraded (via `HttpException` 503 ou `@HttpCode` conditionnel — choix laissé, les deux statuts sont le contrat). `env.test` implicite : démarrage sans `DATABASE_URL` → erreur `Invalid environment:` (via Task 2, testée là-bas).

- [ ] **Step 2: Vérifier l'échec**

Run: `pnpm --filter @matelio/api test`
Expected: FAIL — modules introuvables.

- [ ] **Step 3: Implémenter**

`env.ts` : schéma Zod des 4 variables + `parseEnv`. `main.ts` : `NestFactory.create`, `nestjs-pino` (logger JSON, `pino-pretty` en dev seulement), `app.enableCors({origin: env.WEB_ORIGIN, credentials: true})`, Swagger `SwaggerModule` sur `/docs`, écoute `env.API_PORT`. `health.service.ts` : injecte rien de plus que `checkDatabase()` ; aucune logique dans le contrôleur (PRD §16). `AppModule` importe `HealthModule` + `LoggerModule.forRoot()`. Adaptateur HTTP : défaut Express de Nest 11 ; si un `NodeAdapter` stable est disponible dans la version installée, le retenir (PRD §5) et le noter dans le README.

- [ ] **Step 4: Vérifier tests puis démarrage réel**

Run: `pnpm --filter @matelio/api test` → PASS.
Run: `DATABASE_URL=postgresql://matelio:matelio@localhost:5432/matelio REDIS_URL=redis://localhost:6379 WEB_ORIGIN=http://localhost:3000 pnpm --filter @matelio/api dev` (postgres de Task 3 toujours démarré ; redis pas encore requis, l'api ne s'y connecte pas en V0.1a), puis `curl -i localhost:3001/health`
Expected: 200 `{"status":"ok","db":"up"}` ; `docker stop matelio-pg` → 503 (puis `docker start matelio-pg`) ; `/docs` sert Swagger.

- [ ] **Step 5: Commit**

```bash
git add apps/api
git commit -m "feat(api): add NestJS app with pino logging, swagger and /health endpoint"
```

---

### Task 5: `apps/worker` — BullMQ minimal

**Files:**
- Create: `apps/worker/package.json`, `apps/worker/tsconfig.json`, `apps/worker/vitest.config.ts`, `apps/worker/src/main.ts`, `apps/worker/src/env.ts`, `apps/worker/src/ping.processor.ts`, `apps/worker/src/ping.processor.test.ts`

**Interfaces:**
- Consumes: `parseEnv` (Task 2).
- Produces: worker BullMQ écoutant la queue `ping` ; `processPing(job: Job): Promise<{pong: true, at: string}>` (ISO 8601). Pattern d'enregistrement de processors réutilisé par les jobs email du plan B.

- [ ] **Step 1: Écrire le test qui échoue**

`ping.processor.test.ts` : `processPing({} as Job)` résout `{pong: true, at: <string parseable par Date>}`.

- [ ] **Step 2: Vérifier l'échec**

Run: `pnpm --filter @matelio/worker test` → FAIL (module introuvable).

- [ ] **Step 3: Implémenter**

`env.ts` : `REDIS_URL` via `parseEnv`. `main.ts` : `new Worker('ping', processPing, {connection})` (connexion `ioredis` parsée depuis `REDIS_URL`), log de démarrage, arrêt propre sur `SIGTERM` (`worker.close()`). Pas de Nest ici : process Node simple, la logique métier vivra dans les packages.

- [ ] **Step 4: Vérifier test + boucle réelle**

Run: `pnpm --filter @matelio/worker test` → PASS.
Redis jetable (le compose arrive en Task 7) : `docker run -d --name matelio-redis -p 6379:6379 redis:7-alpine`
Run: `REDIS_URL=redis://localhost:6379 pnpm --filter @matelio/worker dev`, puis depuis un REPL/script `new Queue('ping', {connection}).add('ping', {})`
Expected: log `pong` côté worker. Garder le conteneur pour la suite ; Task 7 le remplacera par le compose (`docker rm -f matelio-redis` à ce moment-là).

- [ ] **Step 5: Commit**

```bash
git add apps/worker
git commit -m "feat(worker): add bullmq worker with ping processor and graceful shutdown"
```

---

### Task 6: `apps/web` — Next.js + statut API

**Files:**
- Create: `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/next.config.ts`, `apps/web/app/layout.tsx`, `apps/web/app/page.tsx`, `apps/web/app/globals.css`, `apps/web/components/api-status.tsx`, `apps/web/lib/api.ts`, `apps/web/vitest.config.ts`, `apps/web/lib/api.test.ts`, `apps/web/components.json` (shadcn), `apps/web/postcss.config.mjs`

**Interfaces:**
- Consumes: `GET /health` (Task 4) via `API_URL` (env serveur, défaut `http://localhost:3001`).
- Produces: page `/` affichant « Matelio » et le statut de l'api (« API : opérationnelle » / « API : indisponible ») ; `getApiHealth(): Promise<{status: string, db: string} | null>` (`null` si injoignable, jamais de throw) — réutilisé par les futurs écrans de statut.

- [ ] **Step 1: Écrire le test qui échoue**

`lib/api.test.ts` (vitest, `fetch` mocké) : réponse 200 JSON → objet parsé ; `fetch` reject (réseau) → `null` ; réponse 503 → `null` (l'UI distingue seulement joignable/injoignable ici).

- [ ] **Step 2: Vérifier l'échec**

Run: `pnpm --filter @matelio/web test` → FAIL (module introuvable).

- [ ] **Step 3: Implémenter**

`create-next-app` manuel (pas de CLI interactive) : Next 15 App Router, React 19, Tailwind 4 (`@tailwindcss/postcss`), shadcn/ui initialisé (`components.json`, un composant `button` pour valider l'install). `lib/api.ts` : `getApiHealth` avec `fetch(..., {cache: 'no-store'})` + try/catch. `page.tsx` : server component, titre « Matelio », `<ApiStatus />` affichant le résultat. Aucune logique métier dans les composants (PRD §16) — il n'y en a pas encore, le fetch vit dans `lib/`.

- [ ] **Step 4: Vérifier test + rendu réel**

Run: `pnpm --filter @matelio/web test` → PASS.
Run: api démarrée (Task 4), `pnpm --filter @matelio/web dev`, ouvrir `localhost:3000`
Expected: « Matelio » + « API : opérationnelle » ; api arrêtée → « API : indisponible ».

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(web): add Next.js app with tailwind, shadcn/ui and api status page"
```

---

### Task 7: Docker Compose de développement

**Files:**
- Create: `docker-compose.yml`, `infrastructure/docker/README.md`
- Modify: `.env.example` (valeurs complètes)

**Interfaces:**
- Produces: services `postgres` (16, user/pass/db `matelio`, volume nommé, healthcheck `pg_isready`), `redis` (7, healthcheck `redis-cli ping`), `mailpit` (SMTP 1025, UI 8025) — Mailpit capte les mails de dev, indispensable dès le plan B (magic links, décision 8 du design doc). Consommé par Tasks 3–6 et la CI (Task 8).

- [ ] **Step 1: Écrire le compose**

Images épinglées en majeure (`postgres:16-alpine`, `redis:7-alpine`, `axllent/mailpit:v1`). Healthchecks sur les trois. Aucun service applicatif ici (web/api/worker tournent en local en dev ; le compose complet de production est un livrable du STOP dogfood, décision 12).

- [ ] **Step 2: Compléter `.env.example`**

Toutes les variables des Tasks 3–6 avec valeurs de dev fonctionnelles (`DATABASE_URL=postgresql://matelio:matelio@localhost:5432/matelio`, `REDIS_URL`, `SMTP_HOST=localhost`, `SMTP_PORT=1025`, `API_PORT`, `WEB_ORIGIN`, `API_URL`) — chaque variable commentée en une ligne.

- [ ] **Step 3: Vérifier**

D'abord libérer les ports des conteneurs jetables des Tasks 3 et 5 : `docker rm -f matelio-pg matelio-redis`
Run: `docker compose up -d && docker compose ps`
Expected: 3 services `healthy`. `pg_isready -h localhost` → accepting ; `redis-cli ping` → PONG ; `curl -s localhost:8025` → HTML Mailpit.

- [ ] **Step 4: Commit**

```bash
git add docker-compose.yml .env.example infrastructure/docker
git commit -m "chore: add dev docker compose with postgres, redis and mailpit"
```

---

### Task 8: CI GitHub Actions

**Files:**
- Create: `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: tous les scripts racine (Task 1), services de Task 7 (répliqués en `services:` GitHub).
- Produces: workflow `ci` sur push `main` + PR : job `build-test` (lint, typecheck, `prisma generate`, tests unitaires + intégration avec postgres/redis en services) ; job `e2e` (Playwright, Task 10). Badge dans le README.

- [ ] **Step 1: Écrire le workflow**

`pnpm/action-setup` + `actions/setup-node@v4` (node 22, cache pnpm). Job `build-test` : services `postgres:16` (env matelio/matelio, port 5432, health-check) et `redis:7` ; étapes dans l'ordre : install `--frozen-lockfile` → lint → **`prisma generate` avant typecheck** (Review Focus 3) → typecheck → `DATABASE_URL`/`REDIS_URL` pointant les services → `turbo run test` → `turbo run build`.

- [ ] **Step 2: Vérifier le workflow localement puis en vrai**

Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build` en local → tout vert (prérequis du push). Puis push et `gh run watch`
Expected: job `build-test` vert sur GitHub.

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: add build-test workflow with postgres and redis services"
```

---

### Task 9: Documentation de base

**Files:**
- Create: `docs/development/CONTRIBUTING.md`, `docs/deployment/SELF-HOSTING.md` (squelette), `docs/architecture/ARCHITECTURE.md` (squelette)
- Modify: `README.md`

**Interfaces:**
- Produces: README complet (pitch, badges réels, démarrage en 5 commandes, tableau des variables d'env) ; CONTRIBUTING (setup, conventional commits, `pnpm test` avant PR) ; ARCHITECTURE (schéma des 3 apps + 2 packages, renvoi au design doc et au PRD). SELF-HOSTING : squelette renvoyant à la décision 12 (sera rempli au STOP dogfood).

- [ ] **Step 1: Rédiger**

Contenu listé ci-dessus ; chaque commande du README est copiée-collée depuis les Tasks 1–7 (vérifiées, pas inventées). README en anglais (vitrine GitHub), docs internes en français.

- [ ] **Step 2: Vérifier**

Run: suivre le README depuis zéro dans un clone frais (`git clone` dans `/tmp`, `cp .env.example .env`, `docker compose up -d`, `pnpm install`, `pnpm dev`)
Expected: les 5 commandes suffisent, web sur 3000 affiche « API : opérationnelle ».

- [ ] **Step 3: Commit**

```bash
git add README.md docs
git commit -m "docs: add readme, contributing guide and architecture overview"
```

---

### Task 10: Playwright — smoke E2E

**Files:**
- Create: `e2e/package.json`, `e2e/playwright.config.ts`, `e2e/home.spec.ts`
- Modify: `.github/workflows/ci.yml` (job `e2e`), `pnpm-workspace.yaml` (ajouter `e2e`)

**Interfaces:**
- Consumes: web (Task 6) + api (Task 4) + services (Task 7).
- Produces: `pnpm --filter @matelio/e2e test` ; job CI `e2e` démarrant postgres/redis en services + api et web via `webServer` de Playwright.

- [ ] **Step 1: Écrire le test qui échoue**

`home.spec.ts` : `goto('/')` → heading « Matelio » visible **et** texte « API : opérationnelle » visible (prouve la chaîne web→api→postgres). `playwright.config.ts` : deux `webServer` (api avec env du compose, web), `baseURL: http://localhost:3000`, retries 1 en CI.

- [ ] **Step 2: Vérifier l'échec sans services**

Run: `pnpm --filter @matelio/e2e test` sans api démarrée
Expected: FAIL (timeout webServer ou assertion « opérationnelle »).

- [ ] **Step 3: Faire passer en local**

`docker compose up -d`, puis `pnpm --filter @matelio/e2e test`
Expected: 1 test PASS (chromium seul suffit pour ce smoke).

- [ ] **Step 4: Ajouter le job CI `e2e` et vérifier**

Mêmes services que `build-test` ; étapes : install → `prisma generate` → `playwright install --with-deps chromium` → `turbo run test --filter=@matelio/e2e`. Push, `gh run watch`.
Expected: jobs `build-test` et `e2e` verts.

- [ ] **Step 5: Commit**

```bash
git add e2e .github/workflows/ci.yml pnpm-workspace.yaml
git commit -m "test(e2e): add playwright smoke test covering web-api-db chain"
```
