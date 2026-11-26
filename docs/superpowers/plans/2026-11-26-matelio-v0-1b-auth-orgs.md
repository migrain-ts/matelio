# Matelio V0.1b — Auth magic link, organisations, multi-tenancy, audit — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un utilisateur reçoit un magic link par email, se connecte, appartient à une organisation avec un rôle ; toute donnée est isolée par organisation et les actions sensibles sont auditées. Aucun signup public : l'org client zéro est seedée, les membres arrivent par invitation.

**Architecture:** Auth passwordless maison (token opaque hashé sha256, usage unique, 15 min ; session cookie httpOnly) — pas de lib d'auth : le besoin est étroit, le self-host l'exige, et c'est une vitrine. Emails transactionnels enfilés par l'api (BullMQ `email`) et envoyés par le worker via nodemailer/SMTP. Tenancy : `TenantGuard` résout l'org depuis un header + les memberships, contexte propagé par AsyncLocalStorage, scoping systématique dans les services. Audit : table append-only alimentée par un `AuditService` injecté dans les services métier.

**Tech Stack:** existant V0.1a + nodemailer 6, `@nestjs/jwt` NON utilisé (sessions opaques en base), Mailpit (dev/e2e).

**Spec:** `docs/superpowers/specs/2026-11-26-matelio-design.md` (décisions 8, 9, 12 ; §6 V0.1 amendé) et `docs/product/PRD.md` (§7 multi-tenancy, §8 sécurité, Module K rôles, Module M audit).

## Global Constraints

- Toutes les contraintes V0.1a (TS strict, pnpm, Conventional Commits, pas de `any`, `.env.example` à jour pour toute nouvelle variable).
- Aucun secret en base : tokens et sessions stockés **hashés (sha256)**, jamais en clair (PRD §8).
- Cookie de session : `httpOnly`, `sameSite: 'lax'`, `secure` en production, nom `matelio_session`.
- Le magic link expire en **15 minutes**, usage unique ; la session expire en **30 jours**.
- L'organisation courante n'est **jamais** acceptée sans vérification de membership côté backend (PRD §7.1).
- `POST /auth/magic-link` répond toujours **202** avec le même corps, que l'email existe ou non (pas d'énumération d'utilisateurs).
- Rôles (PRD Module K, enum Prisma `Role`) : `OWNER`, `ADMINISTRATOR`, `ASSET_MANAGER`, `MANAGER`, `EMPLOYEE`, `VIEWER`.
- Audit append-only : le `AuditService` n'expose **aucune** méthode update/delete ; jamais de secret ni de token dans `metadata` (PRD Module M).
- Rate limiting V0.1b : simple throttle en mémoire sur `POST /auth/magic-link` (5 requêtes/min/IP) — `@nestjs/throttler`.

## Review Focus

1. Token de magic link rejoué (déjà consommé) → **401**, pas de seconde session (test Task 3).
2. Token expiré (>15 min) → 401 avec message générique (test Task 3).
3. Utilisateur de l'org A appelle `GET /organizations/<orgB>/members` → **403/404**, jamais la liste (test Task 6 — parcours 8 du PRD).
4. Invitation pour un email déjà membre → pas de doublon de membership (contrainte unique + 409, test Task 7).
5. `metadata` d'audit contenant un token/secret → le service audit rejette les clés sensibles (`token`, `password`, `secret`) — test Task 8.
6. Header `X-Matelio-Organization` absent ou org inexistante → 400/404 propre, pas de crash (test Task 5).

---

### Task 1: Schéma Prisma — identité, tenancy, audit

**Files:**
- Modify: `packages/database/prisma/schema.prisma`
- Create: `packages/database/prisma/migrations/` (générée), `packages/database/src/tenant-models.integration.test.ts`

**Interfaces:**
- Produces (modèles Prisma, consommés par toutes les tâches suivantes) :
  - `User { id String @id @default(cuid()), email String @unique, name String?, createdAt, updatedAt }`
  - `Organization { id cuid, name String, slug String @unique, createdAt, updatedAt }`
  - `OrganizationMember { id cuid, userId, organizationId, role Role @default(VIEWER), createdAt, @@unique([userId, organizationId]) }`
  - `enum Role { OWNER ADMINISTRATOR ASSET_MANAGER MANAGER EMPLOYEE VIEWER }`
  - `AuthToken { id cuid, tokenHash String @unique, email String, purpose TokenPurpose, organizationId String?, role Role?, expiresAt DateTime, consumedAt DateTime?, createdAt }` — `enum TokenPurpose { MAGIC_LINK INVITATION }` ; `role`/`organizationId` portés par les invitations.
  - `Session { id cuid, tokenHash String @unique, userId, expiresAt DateTime, createdAt }`
  - `AuditLog { id cuid, organizationId, actorUserId String?, action String, entityType String, entityId String?, metadata Json?, createdAt }` + `@@index([organizationId, createdAt])`
- Relations : `OrganizationMember.user/organization`, `Session.user`, `AuthToken` sans relation (email-based), `AuditLog` sans FK contraignante sur actor (l'historique survit à la suppression d'un user — PRD §7.4).

- [ ] **Step 1: Écrire le test d'intégration qui échoue**

`tenant-models.integration.test.ts` (pattern `skipIf(!DATABASE_URL)` de V0.1a) : (a) créer user+org+membership puis relecture avec `include` ; (b) second membership même couple → erreur de contrainte unique ; (c) deux `AuthToken` avec même `tokenHash` → erreur unique.

- [ ] **Step 2: Vérifier l'échec**

Run: `DATABASE_URL=… pnpm --filter @matelio/database test`
Expected: FAIL — modèles inconnus du client généré.

- [ ] **Step 3: Écrire le schéma, migrer, régénérer**

Modèles ci-dessus ; `pnpm --filter @matelio/database exec prisma migrate dev --name identity-tenancy-audit`.

- [ ] **Step 4: Vérifier le passage**

Run: `DATABASE_URL=… pnpm --filter @matelio/database test`
Expected: 3 nouveaux tests PASS + les 2 existants.

- [ ] **Step 5: Commit**

```bash
git add packages/database
git commit -m "feat(database): add identity, tenancy and audit models"
```

---

### Task 2: Emails transactionnels — api enfile, worker envoie

**Files:**
- Create: `apps/worker/src/email.processor.ts`, `apps/worker/src/email.processor.test.ts`, `apps/worker/src/mailer.ts`, `apps/api/src/email/email.module.ts`, `apps/api/src/email/email.service.ts`, `apps/api/src/email/email.service.test.ts`
- Modify: `apps/worker/src/main.ts` (enregistrer le worker `email`), `apps/worker/src/env.ts` (+`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER?`, `SMTP_PASSWORD?`, `MAIL_FROM`), `apps/api/src/env.ts` (+`WEB_ORIGIN` déjà présent, rien à ajouter)

**Interfaces:**
- Produces:
  - `EmailJob = { to: string; subject: string; text: string; html?: string }` (dans `apps/worker/src/email.processor.ts`, ré-exporté par l'api via duplication du type — les apps ne partagent pas de code, cf. ruling V0.1a).
  - `processEmail(job: Job<EmailJob>): Promise<{ delivered: true }>` — envoie via nodemailer.
  - `EmailService.enqueueMagicLink(to: string, url: string): Promise<void>` (api) — ajoute un job `send` à la queue `email` ; le corps du mail contient l'URL en texte et en lien.
- Consumes: queue BullMQ (V0.1a), Mailpit (Task 7 du plan A).

- [ ] **Step 1: Écrire les tests qui échouent**

`email.service.test.ts` (api) : `enqueueMagicLink('a@b.c', 'http://x/verify?t=1')` appelle `queue.add('send', { to:'a@b.c', subject: attendu, text: contient l'URL })` (queue mockée). `email.processor.test.ts` (worker) : `processEmail` appelle `transporter.sendMail` avec les champs du job (transporter injecté/mocké) et résout `{delivered:true}`.

- [ ] **Step 2: Vérifier l'échec** — Run: `pnpm --filter @matelio/api test && pnpm --filter @matelio/worker test` → FAIL modules introuvables.

- [ ] **Step 3: Implémenter**

`mailer.ts` (worker) : `createTransport({ host, port, auth si user/password })` depuis `env`. `main.ts` : second `new Worker('email', processEmail, { connection })`. Api `EmailModule` : `BullModule`-less — instancier `new Queue('email', { connection })` dans le service (pas de `@nestjs/bullmq`, une dep de moins), connexion ioredis depuis `env.REDIS_URL`.

- [ ] **Step 4: Vérifier** — tests PASS ; vérif réelle : api+worker lancés, `EmailService.enqueueMagicLink` appelé via un script → mail visible dans Mailpit (`curl -s localhost:8026/api/v1/messages | grep -o magic`).

- [ ] **Step 5: Commit** — `feat(email): enqueue transactional emails from api, deliver via worker`

---

### Task 3: Magic link — émission et vérification de tokens

**Files:**
- Create: `apps/api/src/auth/tokens.service.ts`, `apps/api/src/auth/tokens.service.test.ts`

**Interfaces:**
- Produces (`TokensService`, consommé par Tasks 4 et 7) :
  - `createMagicLink(email: string): Promise<{ token: string }>` — crée un `AuthToken` MAGIC_LINK (sha256 du token en base), expire 15 min ; retourne le token **clair** (pour l'URL).
  - `createInvitation(email: string, organizationId: string, role: Role): Promise<{ token: string }>` — idem purpose INVITATION + org/role.
  - `consume(token: string): Promise<{ email: string; purpose: TokenPurpose; organizationId: string | null; role: Role | null }>` — 401 `UnauthorizedException` si inconnu, expiré ou déjà consommé ; marque `consumedAt` **dans la même transaction** que la lecture (pas de double consommation concurrente).
  - `hashToken(token: string): string` — sha256 hex.
- Token clair : 32 octets `crypto.randomBytes(32).toString('base64url')`.

- [ ] **Step 1: Écrire les tests qui échouent**

Cas : création → consommation OK (email/purpose rendus) ; **rejeu** → 401 ; **expiré** (expiresAt passé en base) → 401 ; token inconnu → 401 ; `consume` d'une invitation rend `organizationId`/`role`. DB réelle (`skipIf`) — c'est la transaction qui est testée.

- [ ] **Step 2: Vérifier l'échec** — Run: `DATABASE_URL=… pnpm --filter @matelio/api test` → FAIL.

- [ ] **Step 3: Implémenter `TokensService`** — `prisma.$transaction` : `updateMany({ where: { tokenHash, consumedAt: null, expiresAt: { gt: now } }, data: { consumedAt: now } })` → `count === 0` ⇒ 401 ; puis lecture de la ligne. Jamais le token clair en base ni en log.

- [ ] **Step 4: Vérifier** — Run idem → PASS (5 cas).

- [ ] **Step 5: Commit** — `feat(api): add single-use magic-link and invitation tokens`

---

### Task 4: Sessions et endpoints d'auth

**Files:**
- Create: `apps/api/src/auth/session.service.ts`, `apps/api/src/auth/session.service.test.ts`, `apps/api/src/auth/auth.controller.ts`, `apps/api/src/auth/auth.controller.test.ts`, `apps/api/src/auth/auth.module.ts`, `apps/api/src/auth/session.guard.ts`, `apps/api/src/auth/current-user.decorator.ts`
- Modify: `apps/api/src/app.module.ts` (AuthModule), `apps/api/src/env.ts` (+rien : `WEB_ORIGIN` sert de base au lien ; ajouter `API_PUBLIC_URL` (url, défaut `http://localhost:3001`) pour construire le lien de vérification)

**Interfaces:**
- Produces:
  - `SessionService.create(userId): Promise<{ sessionToken: string }>` (30 jours, sha256 en base) ; `SessionService.resolve(sessionToken): Promise<User | null>` ; `SessionService.revoke(sessionToken): Promise<void>`.
  - `POST /auth/magic-link` body `{ email }` → **202** `{ message: 'If this email has access, a link is on its way.' }` ; crée token+email **seulement si** un `User` ou une invitation en attente existe pour cet email.
  - `GET /auth/verify?token=…` → consomme ; MAGIC_LINK : retrouve le user ; INVITATION : crée le `User` (si absent) + le `OrganizationMember` (idempotent) ; puis crée la session, pose le cookie `matelio_session`, **302 vers `WEB_ORIGIN`**.
  - `POST /auth/logout` (guardé) → révoque, efface le cookie, 204.
  - `GET /auth/me` (guardé) → `{ id, email, name, memberships: [{ organizationId, organizationName, role }] }`.
  - `SessionGuard` : lit le cookie, `resolve`, attache `request.user`, 401 sinon. `@CurrentUser()` param decorator.
- Consumes: `TokensService` (Task 3), `EmailService.enqueueMagicLink` (Task 2).

- [ ] **Step 1: Écrire les tests qui échouent**

Service session (DB réelle) : create→resolve rend le user ; revoke→resolve `null` ; expirée → `null`. Contrôleur (supertest, services mockés) : magic-link 202 **corps identique** pour email connu/inconnu ; verify valide → 302 + `Set-Cookie` httpOnly contenant `matelio_session` ; verify token bidon → 401 ; `/auth/me` sans cookie → 401, avec cookie → payload.

- [ ] **Step 2: Vérifier l'échec** — FAIL modules introuvables.

- [ ] **Step 3: Implémenter** — cookie via `@Res({ passthrough: true })` + `res.cookie` (ajouter `cookie-parser` à l'api) ; le lien est `${API_PUBLIC_URL}/auth/verify?token=${token}` ; throttle `@nestjs/throttler` 5/min sur magic-link.

- [ ] **Step 4: Vérifier** — tests PASS ; vérif réelle : `curl -X POST …/auth/magic-link` pour l'utilisateur seedé (Task 12) ou un user créé en SQL → mail dans Mailpit → `curl -i` le lien → 302 + cookie → `curl --cookie … /auth/me` → 200.

- [ ] **Step 5: Commit** — `feat(api): add magic-link auth endpoints with opaque session cookies`

---

### Task 5: TenantGuard et contexte d'organisation

**Files:**
- Create: `apps/api/src/tenancy/tenant.context.ts`, `apps/api/src/tenancy/tenant.guard.ts`, `apps/api/src/tenancy/tenant.guard.test.ts`, `apps/api/src/tenancy/tenancy.module.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Produces:
  - `TenantContext` (AsyncLocalStorage) : `run<T>(ctx: { organizationId: string; role: Role; userId: string }, fn: () => T): T` ; `get(): { organizationId; role; userId }` — throw si hors contexte.
  - `TenantGuard` (après `SessionGuard`) : lit `X-Matelio-Organization` (id d'org), charge le membership `(userId, organizationId)` → absent ⇒ **404** `Organization not found` (ne révèle pas l'existence) ; présent ⇒ `TenantContext.run`.
  - Décorateur `@UseTenant()` raccourci appliquant les deux guards.
- Consumes: `SessionGuard` (Task 4).

- [ ] **Step 1: Écrire les tests qui échouent**

Supertest sur un contrôleur témoin : sans header → 400 ; header org dont l'user n'est pas membre → 404 ; header org membre → 200 et le handler voit `TenantContext.get().organizationId` = l'org du header ; membre d'org A + header org B → 404 (**parcours 8**).

- [ ] **Step 2: Vérifier l'échec** — FAIL.

- [ ] **Step 3: Implémenter** — ALS via `node:async_hooks` ; guards dans l'ordre Session→Tenant.

- [ ] **Step 4: Vérifier** — PASS (4 cas).

- [ ] **Step 5: Commit** — `feat(api): add tenant guard with async-local organization context`

---

### Task 6: Organisations — création et liste

**Files:**
- Create: `apps/api/src/organizations/organizations.service.ts`, `apps/api/src/organizations/organizations.service.test.ts`, `apps/api/src/organizations/organizations.controller.ts`, `apps/api/src/organizations/organizations.controller.test.ts`, `apps/api/src/organizations/organizations.module.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Produces:
  - `GET /organizations` (SessionGuard seul) → les orgs du user courant avec son rôle.
  - `POST /organizations` body `{ name }` (SessionGuard) → crée l'org (slug dérivé du nom, unique — suffixe `-2`, `-3`… si conflit) + membership `OWNER` du créateur, en une transaction. Réponse `{ id, name, slug, role: 'OWNER' }`.
  - `OrganizationsService.createForUser(userId, name)` — création atomique org + membership OWNER (le seed de Task 12 refait ses propres upserts en Prisma direct : `packages/database` ne peut pas importer du code api).
  - Validation Zod du body via pipe (name : 1–80 caractères).

- [ ] **Step 1: Écrire les tests qui échouent**

Service (DB) : create → org + membership OWNER atomiques ; deux orgs « Acme » → slugs `acme`, `acme-2`. Contrôleur : 201 + payload ; body vide → 400 ; non authentifié → 401.

- [ ] **Step 2: Vérifier l'échec** — FAIL.

- [ ] **Step 3: Implémenter** — slug : `name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')` ; boucle de suffixe sur conflit unique.

- [ ] **Step 4: Vérifier** — PASS.

- [ ] **Step 5: Commit** — `feat(api): add organization creation and listing`

---

### Task 7: Membres — liste, invitation, rôle, retrait

**Files:**
- Create: `apps/api/src/members/members.service.ts`, `apps/api/src/members/members.service.test.ts`, `apps/api/src/members/members.controller.ts`, `apps/api/src/members/members.controller.test.ts`, `apps/api/src/members/members.module.ts`
- Modify: `apps/api/src/app.module.ts`

**Interfaces:**
- Produces (toutes routes sous `@UseTenant()`, préfixe `/organizations/current/members` — l'org vient du contexte, jamais du path) :
  - `GET …/members` → membres de l'org courante (user email/name + role). Rôles autorisés : tous.
  - `POST …/members/invitations` body `{ email, role }` → 409 si déjà membre ; sinon `createInvitation` + email contenant `${API_PUBLIC_URL}/auth/verify?token=…` ; réponse 201 `{ email, role, invited: true }`. Rôles autorisés : OWNER, ADMINISTRATOR.
  - `PATCH …/members/:memberId` body `{ role }` → change le rôle ; rétrogradation du dernier OWNER ⇒ 409. OWNER/ADMINISTRATOR.
  - `DELETE …/members/:memberId` → retire ; suppression du dernier OWNER ⇒ 409. OWNER/ADMINISTRATOR.
  - `MembersService.listCurrent()` consommé par la web (Task 10).
- Garde de rôle : décorateur `@RequiresRole(Role.OWNER, Role.ADMINISTRATOR)` + `RoleGuard` lisant `TenantContext.get().role` (hiérarchie plate : la liste est explicite, pas d'ordre implicite).

- [ ] **Step 1: Écrire les tests qui échouent**

Service (DB) : invite → AuthToken INVITATION + job email enfilé ; doublon membre → 409 ; invitation répétée pour un non-membre → nouveau token, pas de doublon membre (le membership naît au verify, Task 4) ; patch dernier OWNER → 409 ; delete dernier OWNER → 409 ; delete membre simple → OK. Contrôleur : EMPLOYEE qui invite → 403 ; OWNER → 201.

- [ ] **Step 2: Vérifier l'échec** — FAIL.

- [ ] **Step 3: Implémenter** — `RoleGuard` + décorateur ; comptage des OWNER dans la transaction de patch/delete.

- [ ] **Step 4: Vérifier** — PASS.

- [ ] **Step 5: Commit** — `feat(api): add member listing, invitations, role change and removal`

---

### Task 8: Audit — service append-only et instrumentation

**Files:**
- Create: `apps/api/src/audit/audit.service.ts`, `apps/api/src/audit/audit.service.test.ts`, `apps/api/src/audit/audit.controller.ts`, `apps/api/src/audit/audit.module.ts`
- Modify: `apps/api/src/app.module.ts`, `apps/api/src/organizations/organizations.service.ts`, `apps/api/src/members/members.service.ts`, `apps/api/src/auth/auth.controller.ts` (appels `audit.log`)

**Interfaces:**
- Produces:
  - `AuditService.log(entry: { organizationId: string; actorUserId?: string; action: AuditAction; entityType: string; entityId?: string; metadata?: Record<string, unknown> }): Promise<void>` — insert seul ; **rejette** (throw) si `metadata` contient une clé matchant `/token|password|secret/i` (Review Focus 5).
  - `AuditAction` (const union) : `'organization.created' | 'member.invited' | 'member.role_changed' | 'member.removed' | 'auth.magic_link_requested' | 'auth.logged_in' | 'auth.invitation_accepted'`.
  - `GET /organizations/current/audit-logs?limit=50` (`@RequiresRole(OWNER, ADMINISTRATOR)`) → les 50 derniers, tri `createdAt desc`.
- Instrumentation : chaque action listée appelle `audit.log` **dans la même transaction** que l'écriture métier quand il y en a une.

- [ ] **Step 1: Écrire les tests qui échouent**

Service (DB) : log → ligne relisible ; metadata `{ token: 'x' }` → throw, rien d'inséré. Intégration : créer une org → une ligne `organization.created` avec actor+org ; inviter → `member.invited`. Contrôleur : VIEWER → 403 ; ADMINISTRATOR → 200 liste.

- [ ] **Step 2: Vérifier l'échec** — FAIL.

- [ ] **Step 3: Implémenter** — filtre de clés sensibles récursif (1 niveau suffit, documenté) ; instrumentation des 3 services.

- [ ] **Step 4: Vérifier** — PASS.

- [ ] **Step 5: Commit** — `feat(api): add append-only audit log with sensitive-key guard`

---

### Task 9: Tests d'isolation multi-tenant dédiés

**Files:**
- Create: `apps/api/src/tenancy/isolation.integration.test.ts`

**Interfaces:**
- Consumes: tout ce qui précède (app Nest complète en mode test, DB réelle).
- Produces: la preuve automatisée du parcours 8 PRD — réutilisée comme garde de régression pour V0.2+.

- [ ] **Step 1: Écrire le test (il doit échouer si l'isolation casse — vérifier en cassant volontairement le guard une fois, puis rétablir)**

Scénario : org A (owner A, membre) et org B (owner B) seedées en base ; sessions créées via `SessionService`. Assertions : A liste les membres de A (200) ; A avec header org B → 404 ; A sans header → 400 ; B idem de son côté ; `GET /organizations` de A ne contient que A ; audit-logs de A inaccessibles à B.

- [ ] **Step 2: Vérifier le passage** — Run: `DATABASE_URL=… pnpm --filter @matelio/api test` → PASS ; casser `TenantGuard` (retirer le filtre membership) → le test échoue ; rétablir → PASS. Les deux observations vont au ledger.

- [ ] **Step 3: Commit** — `test(api): prove cross-tenant isolation on member and audit routes`

---

### Task 10: Web — login, callback, shell avec membres

**Files:**
- Create: `apps/web/app/login/page.tsx`, `apps/web/app/(app)/layout.tsx`, `apps/web/app/(app)/members/page.tsx`, `apps/web/components/login-form.tsx`, `apps/web/components/invite-member-form.tsx`, `apps/web/components/members-table.tsx`, `apps/web/lib/auth.ts`, `apps/web/lib/auth.test.ts`, `apps/web/lib/api-client.ts`
- Modify: `apps/web/app/page.tsx` (redirige vers `/login` ou `/members` selon session), `apps/web/lib/api.ts` (inchangé), `.env.example` (rien)

**Interfaces:**
- Consumes: `GET /auth/me`, `POST /auth/magic-link`, routes members (Tasks 4–7).
- Produces:
  - `apiClient(path: string, init?: RequestInit): Promise<Response>` (`lib/api-client.ts`) — ajoute `credentials: 'include'` et le header `X-Matelio-Organization` depuis le cookie lisible `matelio_org` (posé côté web au premier `/auth/me` : première membership). **Le cookie de session reste httpOnly**, seul l'id d'org (non sensible) est lisible.
  - `getMe(): Promise<Me | null>` (`lib/auth.ts`) — `null` si 401.
  - Pages : `/login` (formulaire email → message « vérifie ta boîte »), `/members` (table email/rôle + formulaire d'invitation si rôle OWNER/ADMINISTRATOR). Après verify, l'api redirige sur `WEB_ORIGIN` → `page.tsx` route vers `/members`.
- Le rendering reste server-side quand possible ; les formulaires sont des client components appelant l'api directement (CORS `credentials` déjà ouvert à `WEB_ORIGIN`).

- [ ] **Step 1: Écrire les tests qui échouent**

`lib/auth.test.ts` (fetch mocké) : `getMe` 200 → objet ; 401 → `null`. `apiClient` : propage `credentials:'include'` et le header org quand le cookie est présent.

- [ ] **Step 2: Vérifier l'échec** — FAIL.

- [ ] **Step 3: Implémenter** — composants sobres (button/input shadcn ; ajouter `input`, `table`, `select` via le même style manuel que V0.1a) ; aucun état global, pas de Zustand pour l'instant (YAGNI).

- [ ] **Step 4: Vérifier** — tests PASS ; vérif réelle manuelle scriptée : api+web+worker+compose lancés, seed Task 12 appliqué → parcours navigateur simulé par curl + Mailpit (login → mail → verify → cookie → `/members` affiche le owner).

- [ ] **Step 5: Commit** — `feat(web): add login, session shell and members page`

---

### Task 11: E2E — parcours magic link complet via Mailpit

**Files:**
- Create: `e2e/auth.spec.ts`, `e2e/helpers/mailpit.ts`, `e2e/helpers/seed.ts`
- Modify: `e2e/playwright.config.ts` (webServer api : ajouter `API_PUBLIC_URL`, `SMTP_*` si absents)

**Interfaces:**
- Produces: `waitForEmail(to: string): Promise<{ text: string }>` (poll `GET localhost:8026/api/v1/messages` puis `/messages/{ID}/latest` jusqu'à réception, timeout 10 s) ; `extractVerifyUrl(text: string): string` ; `seedOwner(email): Promise<void>` (insert user+org+membership via `DATABASE_URL`, réutilise le SQL du seed Task 12 ou l'appelle).

- [ ] **Step 1: Écrire le test**

Parcours : seed owner → `/login` → soumettre l'email → Mailpit reçoit → extraire le lien → `page.goto(lien)` → arrivée sur `/members` avec l'email du owner visible → inviter `collegue@test.local` (rôle EMPLOYEE) → second mail reçu → ouvrir le lien **dans un contexte navigateur neuf** → `/members` liste les deux membres. Assertions négatives : revisiter le premier lien → page d'erreur 401.

- [ ] **Step 2: Vérifier l'échec sans worker** (mails jamais délivrés) → timeout `waitForEmail`. **Step 3: PASS avec la stack complète** (compose + build). **Step 4: job CI e2e** : ajouter un service mailpit (`axllent/mailpit:v1`, ports 1025/8025 — pas de conflit sur un runner) et les env `SMTP_HOST=localhost SMTP_PORT=1025` au webServer api/worker du config Playwright ; le worker doit être démarré par Playwright (troisième `webServer`, url d'attente : none — utiliser `command` + `wait` via port libre ou démarrage dans le test globalSetup ; choix laissé à l'implémenteur, critère : le job CI passe).

- [ ] **Step 5: Commit** — `test(e2e): cover full magic-link and invitation journey via mailpit`

---

### Task 12: Seed client zéro + documentation

**Files:**
- Create: `packages/database/prisma/seed.ts`, `docs/architecture/MULTI-TENANCY.md`, `docs/architecture/SECURITY.md`
- Modify: `packages/database/package.json` (`"seed": "tsx prisma/seed.ts"` + config `prisma.seed`), `README.md` (section Auth), `docs/architecture/ARCHITECTURE.md` (sections Auth + Tenancy + Audit), `.env.example` (+`API_PUBLIC_URL`, +`SEED_OWNER_EMAIL`, +`SEED_ORG_NAME`)

**Interfaces:**
- Produces: `pnpm --filter @matelio/database seed` — crée (idempotent, upsert par email/slug) l'org `SEED_ORG_NAME` (défaut « Client Zero ») et le user `SEED_OWNER_EMAIL` (défaut `owner@matelio.local`) en OWNER. Documenté dans le README : « pas de signup public — le premier accès passe par le seed puis des invitations ».

- [ ] **Step 1: Écrire le seed** — upserts ; log des identifiants créés (jamais de secret).

- [ ] **Step 2: Vérifier l'idempotence** — Run deux fois → même état, une seule org, un seul user (compter en SQL).

- [ ] **Step 3: Rédiger les docs** — MULTI-TENANCY : modèle (org scoping, guard, ALS, règles PRD §7.1) ; SECURITY : magic link (hashage, expiration, usage unique, anti-énumération), sessions, cookies, throttle, audit sans secrets ; README : paragraphe auth + commandes seed ; ARCHITECTURE : trois paragraphes + mise à jour « chaque app valide son env » (M8 de la revue A : préciser que la web a un défaut `API_URL`).

- [ ] **Step 4: Vérifier la suite complète** — Run: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e`
Expected: tout vert.

- [ ] **Step 5: Commit** — `feat(database): add idempotent client-zero seed and security docs`
