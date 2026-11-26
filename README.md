# Matelio

Open-source asset management for small and mid-sized organizations — every asset (laptop, vehicle, camera, drill), its lifecycle, its QR code.

<!-- badges: CI / license — wired once the repository is public -->

## Prerequisites

- Node.js 22+
- pnpm 10+
- Docker (for PostgreSQL, Redis and Mailpit)

## Development

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm dev
```

- Web: http://localhost:3000
- API: http://localhost:3001 (`/docs` for Swagger)
- Mailpit UI: http://localhost:8026

Other useful commands:

```bash
pnpm test        # all unit and integration tests
pnpm build       # build every app and package
pnpm lint        # eslint across the workspace
pnpm typecheck   # strict TypeScript across the workspace
```

## Environment variables

| Variable       | Used by      | Description                                             |
| -------------- | ------------ | ------------------------------------------------------- |
| `DATABASE_URL` | api, database | PostgreSQL connection string (Prisma)                  |
| `REDIS_URL`    | api, worker  | Redis connection string (BullMQ)                        |
| `API_PORT`     | api          | HTTP port of the api (default 3001)                     |
| `WEB_ORIGIN`   | api          | Origin allowed by CORS (the web app)                    |
| `API_URL`      | web          | Base URL of the api, fetched server-side                |
| `SMTP_HOST`    | api (V0.1b)  | SMTP server — Mailpit on `localhost` in dev             |
| `SMTP_PORT`    | api (V0.1b)  | SMTP port — `1026` for the dev Mailpit                  |
| `SMTP_USER`    | api (V0.1b)  | SMTP user, empty in dev                                 |
| `SMTP_PASSWORD`| api (V0.1b)  | SMTP password, empty in dev                             |
| `MAIL_FROM`    | api (V0.1b)  | Sender address of transactional emails                  |

Copy `.env.example` to `.env` — the defaults work out of the box with the dev
compose stack.

## Documentation

- Product requirements: [docs/product/PRD.md](docs/product/PRD.md)
- Architecture: [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md)
- Contributing: [docs/development/CONTRIBUTING.md](docs/development/CONTRIBUTING.md)
- Self-hosting: [docs/deployment/SELF-HOSTING.md](docs/deployment/SELF-HOSTING.md)

## License

[AGPL-3.0](LICENSE)
