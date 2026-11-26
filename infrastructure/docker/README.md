# Docker — développement

`docker-compose.yml` (racine) fournit les services d'infrastructure de dev :

| Service  | Image                  | Ports          | Rôle                              |
| -------- | ---------------------- | -------------- | --------------------------------- |
| postgres | postgres:16-alpine     | 5432           | Base PostgreSQL (`matelio`)       |
| redis    | redis:7-alpine         | 6379           | Queues BullMQ                     |
| mailpit  | axllent/mailpit:v1     | 1026 (SMTP), 8026 (UI) | Capteur de mails transactionnels |

Ports hôte 1026/8026 (et non 1025/8025) pour cohabiter avec d'éventuels
autres capteurs de mails locaux.

```bash
docker compose up -d      # démarrer
docker compose ps         # état + healthchecks
docker compose down       # arrêter (les données postgres persistent)
docker compose down -v    # arrêter et purger les données
```

Les applications (web, api, worker) tournent en local via `pnpm dev`, pas dans
ce compose. Le compose de production self-hosted est un livrable du jalon
« STOP — Déploiement client zéro » (voir le design doc, décision 12).
