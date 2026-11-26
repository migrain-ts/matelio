# Self-hosting

> Squelette — sera complété au jalon « STOP — Déploiement client zéro »
> (design doc, décision 12) avec le Docker Compose de production, les
> procédures de sauvegarde/restauration testées et la montée de version.

Matelio est conçu pour fonctionner sans dépendance à un service propriétaire
(PRD §12.1) : PostgreSQL, Redis et un SMTP suffisent.

## Ce qui existe déjà

- `docker-compose.yml` : stack d'infrastructure de **développement**
  (PostgreSQL, Redis, Mailpit).
- Variables d'environnement documentées dans le [README](../../README.md) et
  `.env.example`.

## Ce qui arrive au jalon de déploiement

- Docker Compose de production (web, api, worker, postgres, redis).
- Procédure d'installation et de mise à jour.
- Sauvegarde PostgreSQL + fichiers, restauration **testée** (PRD §12.3).
- Configuration SMTP réelle (les magic links en dépendent, design doc
  décision 8).
