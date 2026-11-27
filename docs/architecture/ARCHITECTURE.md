# Architecture

> État V0.1a — fondations. Ce document grandit avec le produit ; la cible
> complète est décrite dans le [PRD](../product/PRD.md) §6 et les décisions
> dans le [design doc](../superpowers/specs/2026-11-26-matelio-design.md).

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
