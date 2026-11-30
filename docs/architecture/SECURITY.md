# Sécurité

Posture de sécurité de Matelio, telle qu'implémentée en V0.1b. Les exigences
de référence sont au PRD §8.

## Authentification — magic links

- Pas de mots de passe. Connexion par lien à usage unique envoyé par email
  (comptes, invitations, et plus tard scans QR — design doc, décision 8).
- Token : 32 octets aléatoires (`crypto.randomBytes`, base64url). Seul le
  **hash sha256** est stocké (`AuthToken.tokenHash`). Durée : **15 minutes**.
- Consommation atomique : `updateMany(... consumedAt: null ...)` dans une
  transaction — un token rejoué ou expiré reçoit **401**, prouvé par tests
  unitaires et e2e.
- Le lien email mène à une **page de confirmation** (GET sans consommation) ;
  seul le clic sur « Se connecter » (POST) consomme le token. Les scanners
  d'emails d'entreprise qui pré-chargent les URL ne brûlent donc pas les
  liens.
- `POST /auth/magic-link` répond **202 avec un corps identique** que l'email
  existe ou non (pas d'énumération d'utilisateurs), et est limité à
  **5 requêtes/minute/IP** (`@nestjs/throttler`).
- Pas de signup public : le premier owner est créé par le seed
  (`pnpm --filter @matelio/database seed`), les suivants par invitation.

## Sessions

- Cookie `matelio_session` : **httpOnly**, `SameSite=Lax`, `Secure` en
  production, 30 jours. Token opaque, **hash sha256** en base (`Session`),
  révocable (`POST /auth/logout`).

## Multi-tenancy et permissions

Voir [MULTI-TENANCY.md](MULTI-TENANCY.md). Les permissions sont vérifiées
côté backend (guards) — jamais uniquement côté frontend (PRD §16).

## Import/export CSV (V0.2)

- **Import** (`POST /organizations/current/assets/import/preview` et
  `/commit`) : réservé à OWNER / ADMINISTRATOR / ASSET_MANAGER.
  Fichier limité à **2 Mo** (`FileInterceptor`), parsing via `csv-parse`
  (séparateur `,` ou `;` détecté), mapping validé contre la liste des champs
  importables (`Unknown target field` sinon). Aucune écriture au preview ;
  le commit n'insère que les lignes classées `new` — les doublons
  (`internalRef` ou `n° de série` déjà présents dans l'org) sont ignorés et
  rapportés. Audit `assets.imported {count}`.
- **Export** (`GET /organizations/current/assets/export.csv`) : accessible à
  tous les membres de l'org, filtres identiques à la liste, scoping org
  systématique. Audit `assets.exported {count}`. Côté web, l'export passe
  par un route handler même origine qui porte le cookie de session et le
  header d'organisation — jamais de lien direct non authentifié vers l'api.

## Journal d'audit

- Table **append-only** : le service n'expose ni update ni delete.
- Les clés de `metadata` matchant `token|password|secret` (insensible à la
  casse, récursif) sont **rejetées** avant insertion.
- Actions tracées : création d'org, invitations, changements de rôle,
  retraits, demandes de magic link, connexions, acceptations d'invitation,
  création/modification d'actifs, changements de statut (dont remise en
  service), imports et exports CSV, CRUD catégories/établissements/
  emplacements.

## Divers

- Validation d'entrées par Zod (`ZodPipe`) sur tous les bodies.
- Erreurs : jamais de stack trace ni de secret exposé au client.
- CORS restreint à `WEB_ORIGIN`, credentials activés.
- Secrets en variables d'environnement uniquement ; `.env` gitignoré.

## À faire (jalons suivants)

- Rate limiting distribué (Redis) quand plusieurs instances d'api tourneront.
- URLs de téléchargement signées et expirantes avec le module documents.
- Durcissement production (helmet, exposition de `/docs`) au jalon de
  déploiement self-hosted.
