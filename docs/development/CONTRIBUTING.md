# Contribuer à Matelio

## Mise en place

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm dev
```

Prérequis : Node.js 22+, pnpm 10+, Docker. Voir le [README](../../README.md).

## Règles du projet

Les règles absolues sont dans le [PRD](../product/PRD.md) §16. Les plus
visibles au quotidien :

- TypeScript strict, aucun `any` injustifié.
- Pas de logique métier dans les composants React ni dans les contrôleurs.
- Toute fonctionnalité arrive avec ses tests (Vitest ; Playwright pour les
  parcours E2E).
- Aucune dépendance ajoutée sans justification.

## Avant d'ouvrir une PR

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

La CI exécute exactement ces commandes — une PR rouge n'est pas relue.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/) en anglais :
`feat:`, `fix:`, `chore:`, `test:`, `docs:`, `refactor:`. Le scope est le
package concerné quand c'est utile (`feat(api): …`).

## Structure

Voir [ARCHITECTURE.md](../architecture/ARCHITECTURE.md) pour la carte du
monorepo et les frontières entre apps et packages.
