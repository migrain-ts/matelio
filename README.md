# Matelio

Open-source asset management for small and mid-sized organizations — every asset (laptop, vehicle, camera, drill), its lifecycle, its QR code.

<!-- badges: CI / license — wired once the repository is public -->

## Features (V0.2)

- **Asset registry** — generic assets (IT, vehicles, equipment, non-physical
  licences), custom fields per category (text, number, date, checkbox,
  select), tracked dates for future alerts.
- **Locations** — establishments and hierarchical locations.
- **Lifecycle statuses** — 11 statuses with a validated transition table,
  full status history per asset.
- **Search & filters** — full-text-ish search (name, internal ref, serial
  number), status/category filters, pagination.
- **CSV import & export** — column mapping guessed from the headers
  (`,` or `;`), duplicate detection (internal ref / serial number), colored
  preview, then commit; filtered CSV export (Excel-friendly UTF-8 BOM).
  Import expects UTF-8 files ("CSV UTF-8" when saving from Excel).
- **Passwordless auth** — magic links, multi-tenant by design, append-only
  audit log.

## Prerequisites

- Node.js 22+
- pnpm 10+
- Docker (for PostgreSQL, Redis and Mailpit)

## Development

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:setup   # apply migrations + seed the first owner
pnpm dev
```

- Web: http://localhost:3000
- API: http://localhost:3001 (`/docs` for Swagger)
- Mailpit UI: http://localhost:8026

Other useful commands:

```bash
pnpm test        # unit and integration tests (e2e excluded)
pnpm build       # build every app and package
pnpm lint        # eslint across the workspace
pnpm typecheck   # strict TypeScript across the workspace
```

End-to-end tests (Playwright) need the compose stack running, built apps and
the browsers installed once:

```bash
pnpm build
pnpm --filter @matelio/e2e exec playwright install --with-deps chromium
pnpm test:e2e
```

## Authentication

Passwordless: sign in with a single-use magic link sent by email (15-minute
expiry, sha256-hashed tokens, opaque 30-day session cookie). There is **no
public signup** — seed the first owner, then invite everyone else:

```bash
pnpm --filter @matelio/database seed   # uses SEED_OWNER_EMAIL / SEED_ORG_NAME
```

Emails go through Mailpit in dev (UI on http://localhost:8026).

## Environment variables

| Variable       | Used by      | Description                                             |
| -------------- | ------------ | ------------------------------------------------------- |
| `DATABASE_URL` | api, database | PostgreSQL connection string (Prisma)                  |
| `REDIS_URL`    | api, worker  | Redis connection string (BullMQ)                        |
| `API_PORT`     | api          | HTTP port of the api (default 3001)                     |
| `WEB_ORIGIN`   | api          | Origin allowed by CORS (the web app)                    |
| `API_URL`      | web          | Base URL of the api, fetched server-side                |
| `NEXT_PUBLIC_API_URL` | web   | Base URL of the api for browser-side calls              |
| `SMTP_HOST`    | worker       | SMTP server — Mailpit on `localhost` in dev             |
| `SMTP_PORT`    | worker       | SMTP port — `1026` for the dev Mailpit                  |
| `SMTP_USER`    | worker       | SMTP user, empty in dev                                 |
| `SMTP_PASSWORD`| worker       | SMTP password, empty in dev                             |
| `MAIL_FROM`    | worker       | Sender address of transactional emails                  |
| `API_PUBLIC_URL`| api         | Public api URL used in magic-link emails                |
| `SEED_OWNER_EMAIL` | seed     | Email of the seeded owner                               |
| `SEED_ORG_NAME`| seed         | Name of the seeded organization                         |

Copy `.env.example` to `.env` — the defaults work out of the box with the dev
compose stack.

## Documentation

- Product requirements: [docs/product/PRD.md](docs/product/PRD.md)
- Architecture: [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md)
- Database: [docs/architecture/DATABASE.md](docs/architecture/DATABASE.md)
- Contributing: [docs/development/CONTRIBUTING.md](docs/development/CONTRIBUTING.md)
- Self-hosting: [docs/deployment/SELF-HOSTING.md](docs/deployment/SELF-HOSTING.md)

## License

[AGPL-3.0](LICENSE)
