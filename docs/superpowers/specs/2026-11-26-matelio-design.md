# Matelio — Design doc

**Date :** 2026-11-26
**Statut :** en attente d'approbation
**PRD de référence :** `docs/product/PRD.md` (spécification produit et technique complète — ce document ne la duplique pas, il enregistre les décisions prises en brainstorm et le découpage de construction)

---

## 1. Intention et pourquoi

Matelio est un SaaS B2B open source (AGPL-3.0) de gestion de parc d'actifs pour TPE/PME. Voir `PROJECT.txt` pour la spécification complète.

Le déclencheur est vécu : l'entreprise du fondateur achète des Macs, des écrans, des serveurs, des licences — et ne suit rien. Ni inventaire, ni affectations, ni garanties. Le premier utilisateur réel est le fondateur lui-même (client zéro, dogfooding). C'est ce qui distingue Matelio d'un exercice technique : chaque version doit être utilisable dans sa boîte.

**Objectif du projet : pas de revenu.** Matelio est un projet open source destiné à alimenter le GitHub du fondateur et à démontrer sa capacité à construire un vrai produit. Conséquences directes : le **repo est la vitrine** (README, docs, CI verte, tests, historique de commits propre comptent autant que les features) ; pas de facturation, pas d'instance SaaS opérée, pas de métrique business ; le succès se mesure à l'usage réel dans sa boîte et à la qualité visible du code.

Différenciation assumée face à l'existant open source (Snipe-IT) : **UX moderne, rapidité de prise en main, QR codes au centre du produit**. Matelio ne cherche pas la parité fonctionnelle avec Snipe-IT ; il cible l'utilisateur qui le trouve daté et lourd.

## 2. Goals / non-goals / anti-goals

**Goals (MVP dogfood) :**
- Référentiel d'actifs générique (pas seulement IT) : catégories + champs personnalisés.
- Cycle de vie : acquisition → affectation → restitution → transfert → réforme, tout historisé.
- QR codes : génération, impression en lot, scan mobile, page équipement adaptée au contexte.
- Import CSV du parc existant (premier parcours à réussir : import → QR → scan → fiche).
- Garanties + alertes avant expiration.
- Multi-tenant strict, permissions vérifiées côté backend (cf. PRD §7, §8).

**Non-goals (MVP) :** campagnes d'inventaire, module maintenance/incidents, fournisseurs, documents, reporting avancé, stocks de consommables. Reportés après dogfood, pas supprimés (cf. PRD modules E–J).

**Anti-goals :**
- Devenir une GMAO ou un ERP (PRD §4).
- Construire des modules entiers sans retour d'un utilisateur réel.
- Refaire Snipe-IT en Next.js.
- Optimiser pour la monétisation ou la croissance SaaS (hors objectif du projet).

## 3. Contraintes

Stack et architecture fixées par le PRD §5–6, non négociables ici : Next.js / React / TS strict, NestJS REST, PostgreSQL + Prisma, BullMQ + Redis (worker distinct), monorepo pnpm + Turborepo, Docker Compose, monolithe modulaire (pas de microservices). Distribution : SaaS officiel + self-hosted, même code, licence AGPL-3.0 (PRD §12). Règles absolues du PRD §16 applicables.

## 4. Approches considérées

**A — Roadmap du PRD telle quelle (QR remonté en V0.3).** V0.1 fondations → V0.2 référentiel → V0.3 cycle de vie + QR → V0.4 inventaires → V0.5 maintenance/documents → V0.6 reporting. Rejetée : construit inventaires, maintenance et fournisseurs avant tout utilisateur réel ; des mois de code sans retour terrain.

**B — Dogfood-first (choisie).** Mêmes fondations, séquence resserrée jusqu'à un produit déployé chez le client zéro, puis la suite est guidée par l'usage. C'est la seule approche cohérente avec le pourquoi du projet (le dogfooding est l'avantage compétitif ; chaque semaine sans retour terrain le gaspille).

## 5. Décisions prises (brainstorm 2026-11-26)

1. **Vocabulaire produit : "parc d'actifs", pas "gestion de stock".** Le mot "stock" est réservé aux consommables, hors MVP (PRD Module B).
2. **Actifs génériques, pas que de l'IT.** Ordinateur, véhicule, caméra, perceuse : même système. Couverture par catégories + champs personnalisés (PRD Module B).
3. **Licences logicielles = actifs non-physiques.** Une licence est une fiche actif avec sa catégorie dédiée (éditeur, clé, expiration en champs custom). Aucun module licences dédié. La gestion avancée des licences reste hors scope (PRD §4).
4. **QR codes = fonctionnalité centrale, construite tôt.** Le PRD les plaçait en V0.4 ; contradiction avec leur rôle de différenciateur. Ils arrivent avec le cycle de vie (V0.3 du découpage ci-dessous).
5. **Scan QR par un collaborateur sans compte : magic link par mail.** Le lien est à durée limitée et à usage unique (un mail transféré ne doit pas donner un accès permanent). Conséquence : le référentiel collaborateurs (PRD Module D) porte un email professionnel même sans compte utilisateur. La politique d'accès après scan (consultation, signalement, restitution) respecte les permissions (PRD Module H).
6. **Découpage dogfood-first (approche B).** La suite du PRD (inventaires, maintenance, fournisseurs, documents, reporting) est reportée après déploiement chez le client zéro et priorisée par l'usage.
7. **Signalement minimal après scan, dans le MVP.** Le brief initial cite "signaler une panne" comme usage central du QR : le formulaire de signalement (texte + photo non, juste texte) crée une notification email au gestionnaire et une entrée dans l'historique de l'actif. Aucune entité "incident" avec cycle de vie — ça, c'est le module maintenance post-dogfood. *(Appel du builder-check, tranché depuis le brief.)*
8. **Auth des comptes : magic link email, comme les scans.** Un seul mécanisme passwordless pour tout (comptes, invitations, scans) — pas de mots de passe à stocker, pas de dépendance OAuth, compatible self-host. Conséquence : l'infrastructure email transactionnel (SMTP par variables d'env) est requise dès V0.1, pas V0.3.
9. **Journal d'audit instrumenté dès V0.1.** Les événements d'audit ne sont pas rattrapables après coup (PRD §2.4 : traçabilité = principe fondamental). Table append-only + écriture d'événements dans chaque module dès le départ ; l'UI et les requêtes avancées du Module M restent post-dogfood.
10. **Alertes V0.4 : garanties ET dates custom marquées.** Le brief cite les licences non suivies comme douleur fondatrice. Une catégorie peut marquer un champ custom de type date comme "échéance suivie" (ex. expiration de licence) ; le moteur d'alerte couvre garanties + ces dates. Pas de moteur générique de scan de dates.
11. **Aucun upload de fichier dans le MVP.** Ni photos d'actifs, ni pièces jointes, ni photos de restitution. L'abstraction de stockage (local + S3, URLs signées, PRD Module G/§8) arrive d'un bloc avec le module documents post-dogfood — la construire pour seules les photos doublerait V0.2–V0.3 pour peu de valeur dogfood (QR + nom + n° de série suffisent à identifier). Veto possible : si les photos sont jugées indispensables au dogfood, remonter le stockage en V0.3 et accepter le décalage.
12. **Client zéro = self-hosted sur l'infra du fondateur.** Pas de revenu visé → pas d'instance SaaS opérée (coût et ops sans contrepartie). Le chemin critique inclut donc le Docker Compose abouti, les procédures d'installation/sauvegarde/restauration testées (PRD §12.1, §12.3) et un SMTP configuré par variables d'env. Une éventuelle démo publique reste une option post-MVP, non planifiée.

## 6. Découpage de construction (approche B)

Séquence remplaçant la roadmap PRD §13 pour la phase MVP :

- **V0.1 — Fondations** (PRD §13, amendé) : monorepo, CI, auth magic link (décision 8), organisations, multi-tenancy, utilisateurs, permissions, infrastructure email transactionnel, journal d'audit append-only (décision 9). Pas de signup public : l'org client zéro est seedée.
- **V0.2 — Référentiel** : catégories + champs personnalisés, établissements, emplacements, fiches actifs (physiques et non-physiques), statuts, recherche/filtres, **import CSV** (avec détection de doublons, PRD Module J), export CSV.
- **V0.3 — QR + cycle de vie** : QR codes (génération, impression en lot, page publique opaque), scan mobile, magic link collaborateur, **signalement minimal après scan** (décision 7), collaborateurs, affectations, restitutions, transferts, historique.
- **V0.4 — Garanties + alertes** : garanties, **alertes sur garanties + champs custom date marqués** (décision 10), notifications email, dashboard minimal (les indicateurs qui servent au dogfood).
- **STOP — Déploiement client zéro.** Self-hosted sur l'infra du fondateur (décision 12). Import du parc réel, impression/collage des QR, usage quotidien.
- **Après dogfood, priorisé par l'usage :** campagnes d'inventaire, maintenance/incidents, fournisseurs, documents, prêts, reporting avancé (PRD modules E–J).

Critères d'acceptation : PRD §14, parcours 1–4 et 7–10 applicables au MVP dogfood ; parcours 5 (inventaire) et 6 (incidents) reportés avec leurs modules.

## 7. Questions ouvertes

Aucune — la question de déploiement est tranchée par la décision 12.

## 8. Laissé au builder

- Implémentation des champs personnalisés par catégorie (JSONB validé Zod vs table EAV) — trancher au moment du schéma, documenter le choix dans `docs/architecture/DATABASE.md`.
- Modèle détaillé des transitions de statuts et de l'historisation (PRD §7.3, §7.5).
- Mécanique exacte du magic link (durée, usage unique, rate limiting) dans les limites de la décision 5.
- Choix des modèles d'étiquettes QR et de la lib d'impression.
- Découpage précis des packages du monorepo (PRD §6.2 est indicatif).
- Toute question non couverte par ce document et le PRD : proposer une décision, la marquer comme telle, ne pas bloquer.

## 9. Références

- `docs/product/PRD.md` — PRD et spécification technique (vision, modules, stack, sécurité, tests, règles absolues).
