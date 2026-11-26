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

## Documentation

- Product requirements: [docs/product/PRD.md](docs/product/PRD.md)
- Architecture: [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md)
- Contributing: [docs/development/CONTRIBUTING.md](docs/development/CONTRIBUTING.md)
- Self-hosting: [docs/deployment/SELF-HOSTING.md](docs/deployment/SELF-HOSTING.md)

## License

[AGPL-3.0](LICENSE)
