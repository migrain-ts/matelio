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

- La **web** consomme l'api côté serveur (`API_URL`). Aucune logique métier
  dans les composants.
- L'**api** est la seule à parler à PostgreSQL. Les contrôleurs ne portent
  aucune logique métier : ils délèguent aux services.
- Le **worker** consomme les queues BullMQ (Redis). Les jobs lourds
  (emails, exports, rappels) vivent ici, jamais dans l'api.
- Chaque app valide son environnement au démarrage via `parseEnv`
  (`@matelio/shared`) et refuse de démarrer si une variable manque.

## Décisions structurantes déjà prises

- Multi-tenant strict : toute entité métier est rattachée à une organisation,
  vérifié côté backend (PRD §7.1) — implémenté en V0.1b.
- Journal d'audit append-only instrumenté dès les fondations (design doc,
  décision 9).
- Stockage de fichiers : abstraction local + S3, ajoutée avec le module
  documents (design doc, décision 11) — pas de binaires dans PostgreSQL.
