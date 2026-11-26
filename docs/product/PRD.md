# MATELIO
## Product Requirements Document & Technical Specification

**Nom de code :** Matelio  
**Type de produit :** SaaS B2B de gestion des équipements et actifs d'entreprise  
**Statut :** Projet en conception  
**Licence envisagée :** AGPL-3.0  
**Distribution :** SaaS officiel et self-hosted  
**Marché initial :** France, avec une architecture pensée pour l'international

---

# 1. VISION DU PRODUIT

## 1.1 Présentation

Matelio est une plateforme de gestion du matériel et des équipements professionnels.

Elle permet à une organisation de centraliser l'ensemble de ses actifs physiques dans une application unique.

L'objectif est de répondre à des questions simples :

- Quels équipements possède mon entreprise ?
- Où se trouvent-ils ?
- À qui sont-ils attribués ?
- Dans quel état sont-ils ?
- Depuis quand sont-ils utilisés ?
- Quand leur garantie expire-t-elle ?
- Quand doivent-ils être entretenus ?
- Combien coûtent-ils ?
- Quel est leur historique ?
- Que deviennent-ils lorsqu'ils sont remplacés ou réformés ?

Aujourd'hui, beaucoup de petites entreprises gèrent ces informations dans des fichiers Excel, des documents dispersés, des emails ou des outils inadaptés.

Matelio doit remplacer ces méthodes par un référentiel centralisé, fiable et simple à utiliser.

Ce produit ne doit pas être un simple tableau d'inventaire.

Il doit gérer le cycle de vie complet d'un équipement, depuis son acquisition jusqu'à sa sortie du parc.

## 1.2 Positionnement

Matelio doit être un outil accessible aux petites organisations, sans nécessiter un administrateur système ou un gestionnaire de parc informatique à temps plein.

Il doit également disposer d'une profondeur fonctionnelle suffisante pour être utilisé par des équipes IT plus importantes.

Le produit doit être :

- Simple à prendre en main.
- Rapide à configurer.
- Moderne.
- Fiable.
- Sécurisé.
- Extensible.
- Adapté aux organisations multi-sites.
- Utilisable sur ordinateur, tablette et mobile.

## 1.3 Public cible

Cibles principales :

- TPE et PME.
- Agences web et agences de communication.
- Entreprises de services.
- Associations.
- Établissements disposant de plusieurs sites.
- Équipes informatiques.
- Espaces de coworking.
- Organismes de formation.
- Petites collectivités et structures administratives.

## 1.4 Exemples d'utilisation

### Exemple 1 : Agence web

Une agence possède :

- 15 ordinateurs portables.
- 8 écrans.
- 5 téléphones.
- 2 serveurs.
- Plusieurs licences logicielles.
- Des périphériques et accessoires.

Chaque équipement est enregistré dans Matelio.

L'administrateur sait quel collaborateur possède chaque ordinateur, quand il a été acheté, quand sa garantie expire et quel est son état.

### Exemple 2 : PME multi-sites

Une entreprise dispose de trois établissements.

Elle possède du matériel informatique, du mobilier et des équipements professionnels répartis sur plusieurs sites.

Matelio permet de visualiser les équipements par établissement, de gérer les déplacements et de conserver leur historique.

### Exemple 3 : Association

Une association possède du matériel audiovisuel, des ordinateurs, des tablettes et des équipements partagés.

Elle utilise Matelio pour savoir qui emprunte le matériel, quand il doit être rendu et dans quel état il se trouve.

---

# 2. PRINCIPES FONDAMENTAUX

## 2.1 Un référentiel unique

Chaque équipement doit disposer d'une fiche unique.

Il ne doit pas être nécessaire de chercher dans plusieurs modules pour connaître son état ou son historique.

## 2.2 Historique complet

Les opérations importantes doivent être historisées :

- Acquisition.
- Affectation.
- Changement de propriétaire interne.
- Changement de localisation.
- Maintenance.
- Réparation.
- Incident.
- Modification d'état.
- Retour.
- Réforme.

L'historique ne doit pas être écrasé lors d'une modification.

## 2.3 Simplicité d'utilisation

L'application doit privilégier les parcours courts.

Un utilisateur doit pouvoir :

- Ajouter un équipement rapidement.
- L'attribuer à un collaborateur.
- Le déplacer.
- Signaler un problème.
- Consulter son historique.
- Le retrouver par QR code.

## 2.4 Traçabilité

Les actions importantes doivent être associées à :

- Un utilisateur.
- Une date.
- Une entité concernée.
- Une action.
- Une ancienne valeur et une nouvelle valeur lorsque pertinent.

## 2.5 Séparation des organisations

Une organisation ne doit jamais pouvoir consulter les données d'une autre organisation.

Cette séparation doit être garantie côté backend et base de données, jamais uniquement par l'interface.

---

# 3. PÉRIMÈTRE FONCTIONNEL

Le produit est divisé en plusieurs domaines.

## MODULE A : ORGANISATIONS ET ÉTABLISSEMENTS

### Gestion des organisations

Chaque organisation dispose de :

- Nom.
- Identifiant interne.
- Logo.
- Adresse.
- Coordonnées.
- Pays.
- Fuseau horaire.
- Devise.
- Date de création.
- Paramètres.
- Statut.

### Gestion des établissements

Une organisation peut avoir plusieurs établissements.

Un établissement dispose de :

- Nom.
- Adresse.
- Description.
- Responsable éventuel.
- Coordonnées.
- Statut.

Les équipements peuvent être rattachés à un établissement.

### Gestion des emplacements

Un établissement peut contenir plusieurs emplacements.

Exemples :

- Bâtiment A.
- Étage 2.
- Bureau 204.
- Salle de réunion.
- Local informatique.
- Entrepôt.

Prévoir une hiérarchie d'emplacements configurable.

Un emplacement peut contenir des équipements et éventuellement d'autres emplacements.

---

## MODULE B : GESTION DES ÉQUIPEMENTS

C'est le cœur du produit.

### Création d'un équipement

Chaque équipement doit disposer d'une fiche contenant :

**Identification**
- Nom.
- Référence interne.
- Numéro de série.
- Code-barres éventuel.
- QR code.
- Description.
- Catégorie.
- Marque.
- Modèle.
- Fabricant.

**Informations d'acquisition**
- Date d'achat.
- Date de réception.
- Fournisseur.
- Prix d'achat.
- Devise.
- Numéro de facture.
- Référence de commande.
- Date de mise en service.

**Informations techniques**
- Numéro de série.
- Adresse MAC éventuelle.
- Identifiant technique.
- Configuration.
- Caractéristiques personnalisées.
- Notes.

**Informations de suivi**
- État.
- Statut.
- Localisation.
- Utilisateur auquel il est attribué.
- Date d'affectation.
- Garantie.
- Date de fin de garantie.
- Date de réforme éventuelle.

**Documents**
- Facture.
- Bon de livraison.
- Garantie.
- Manuel.
- Photo.
- Document technique.
- Autres pièces jointes.

Tous les champs ne doivent pas être obligatoires.

L'interface doit permettre une création rapide avec les seules informations essentielles, puis un enrichissement ultérieur.

### Catégories

Les catégories sont configurables.

Prévoir des catégories par défaut :

- Ordinateurs.
- Écrans.
- Téléphones.
- Tablettes.
- Serveurs.
- Réseau.
- Périphériques.
- Mobilier.
- Véhicules.
- Outillage.
- Matériel audiovisuel.
- Équipements professionnels.
- Autres.

L'organisation doit pouvoir créer, modifier et organiser ses propres catégories.

Chaque catégorie peut proposer des champs personnalisés.

### Types d'actifs

Distinguer au minimum :

1. Actifs individualisés : chaque objet possède sa propre fiche et son propre historique.
2. Stocks de consommables : quantités disponibles, entrées et sorties.

Le stock de consommables ne doit pas être mélangé au cycle de vie des actifs individualisés.

La gestion complète des stocks et des approvisionnements pourra être ajoutée dans une version ultérieure.

### Statuts

Prévoir les statuts suivants :

- En attente de réception.
- Disponible.
- Attribué.
- En prêt.
- En maintenance.
- En réparation.
- Hors service.
- Perdu.
- Volé.
- Réformé.
- Archivé.

Les transitions entre statuts doivent être contrôlées par des règles métier.

Par exemple, un équipement réformé ne peut pas être attribué sans opération explicite de remise en service.

### Fiche détaillée d'un équipement

La fiche doit afficher :

- Informations principales.
- Photo.
- Catégorie.
- Statut.
- Localisation.
- Affectation actuelle.
- Informations d'achat.
- Garantie.
- Documents.
- Historique.
- Maintenances.
- Incidents.
- Coûts associés.
- QR code.

La page doit présenter clairement les informations les plus importantes sans surcharger l'interface.

---

## MODULE C : AFFECTATIONS ET MOUVEMENTS

Un équipement peut être :

- Disponible.
- Affecté à un collaborateur.
- Affecté à un service.
- Affecté à un établissement.
- Affecté à un emplacement.
- Prêté temporairement.

### Affectation à un collaborateur

Fonctionnalités :

- Sélection d'un collaborateur.
- Date de début.
- Date de fin éventuelle.
- Commentaire.
- État de l'équipement au moment de l'affectation.
- Document de remise éventuel.
- Confirmation de réception.

L'affectation doit être historisée.

Un équipement ne peut pas avoir plusieurs affectations incompatibles simultanément.

### Restitution

Lorsqu'un équipement est restitué :

- Enregistrer la date.
- Enregistrer son état.
- Ajouter des commentaires.
- Ajouter des photos si nécessaire.
- Terminer l'affectation.
- Rendre l'équipement disponible ou le placer dans un autre statut.

### Transfert

Permettre le déplacement d'un équipement entre :

- Deux collaborateurs.
- Deux établissements.
- Deux emplacements.
- Un collaborateur et un stock disponible.

Chaque transfert doit être historisé.

### Prêts temporaires

Prévoir la gestion des prêts avec :

- Date de début.
- Date de retour prévue.
- Date de retour réelle.
- Emprunteur.
- Responsable.
- État au départ.
- État au retour.

Prévoir des rappels en cas de retard.

---

## MODULE D : COLLABORATEURS

Matelio doit permettre de créer un référentiel de personnes auxquelles le matériel peut être attribué.

Une personne peut disposer de :

- Nom.
- Prénom.
- Email professionnel.
- Service.
- Poste.
- Établissement.
- Identifiant interne.
- Statut.
- Date d'arrivée.
- Date de départ.

Un collaborateur peut être un utilisateur de Matelio, mais ce n'est pas obligatoire.

Il doit être possible de gérer des collaborateurs sans leur créer un compte.

Prévoir une distinction claire entre :

- La personne référencée dans l'organisation.
- Le compte utilisateur autorisé à se connecter.

### Vue collaborateur

Afficher :

- Informations générales.
- Matériel actuellement attribué.
- Historique des affectations.
- Prêts en cours.
- Documents de remise.
- Date d'arrivée et de départ.

Lorsqu'un collaborateur quitte l'organisation, le matériel qui lui est attribué doit être identifié et pouvoir être restitué ou réaffecté.

Ne jamais supprimer automatiquement son historique.

---

## MODULE E : MAINTENANCE ET INCIDENTS

Matelio doit proposer un module de maintenance légère.

Il ne s'agit pas de construire un logiciel industriel de GMAO complet.

### Signalement d'un incident

Un utilisateur autorisé peut signaler :

- Une panne.
- Une détérioration.
- Un problème logiciel.
- Un problème matériel.
- Une perte.
- Un vol.
- Une anomalie.

Chaque incident comprend :

- Équipement concerné.
- Déclarant.
- Date.
- Description.
- Priorité.
- Photos.
- Pièces jointes.
- Statut.

### Suivi des interventions

Statuts possibles :

- Nouveau.
- À qualifier.
- En cours.
- En attente.
- Résolu.
- Fermé.
- Annulé.

Possibilité d'affecter l'intervention à un responsable.

Conserver :

- Date d'ouverture.
- Date de prise en charge.
- Date de résolution.
- Commentaires.
- Actions effectuées.
- Coût éventuel.
- Prestataire.
- Documents associés.

### Maintenance préventive

Prévoir des rappels simples :

- Maintenance périodique.
- Vérification annuelle.
- Contrôle technique.
- Nettoyage.
- Remplacement de consommables.
- Autres opérations récurrentes.

Les fréquences peuvent être configurées.

Les notifications doivent être générées automatiquement.

---

## MODULE F : GARANTIES ET FOURNISSEURS

### Garanties

Chaque équipement peut posséder :

- Une durée de garantie.
- Une date de début.
- Une date de fin.
- Un fournisseur.
- Une référence de garantie.
- Un document justificatif.

Prévoir des alertes configurables avant expiration.

Exemples :

- 90 jours.
- 30 jours.
- 7 jours.

Les délais doivent être configurables par organisation.

### Fournisseurs

Gestion d'un répertoire de fournisseurs :

- Nom.
- Contact.
- Email.
- Téléphone.
- Adresse.
- Site web.
- Notes.
- Documents.

Un fournisseur peut être associé à plusieurs équipements et interventions.

Prévoir une vue permettant de retrouver rapidement les équipements achetés auprès d'un fournisseur.

---

## MODULE G : DOCUMENTS

Un système documentaire centralisé.

Types de documents :

- Factures.
- Bons de livraison.
- Garanties.
- Manuels.
- Contrats.
- Bons de remise.
- Bons de restitution.
- Photos.
- Rapports d'intervention.
- Autres documents.

Fonctionnalités :

- Upload.
- Téléchargement.
- Prévisualisation lorsque possible.
- Classement.
- Association à un équipement.
- Association à un collaborateur.
- Association à un fournisseur.
- Historique.
- Permissions.

Les documents doivent être stockés dans un système de stockage configurable.

Ne pas stocker les fichiers binaires directement dans PostgreSQL.

Prévoir une interface de stockage compatible avec le stockage local et S3-compatible.

---

## MODULE H : QR CODES ET INVENTAIRES

### QR codes

Chaque équipement individualisé doit pouvoir disposer d'un QR code unique.

Le QR code doit permettre d'ouvrir sa fiche ou une page adaptée au contexte.

Fonctionnalités :

- Génération automatique.
- Téléchargement.
- Impression individuelle.
- Impression en lot.
- Modèles d'étiquettes.
- Réimpression.

Le QR code ne doit pas contenir directement des informations sensibles.

Il doit utiliser un identifiant opaque ou un identifiant public non prédictible.

L'accès aux informations doit rester soumis aux permissions.

Prévoir éventuellement une page de signalement simplifiée après scan, avec authentification ou accès temporaire selon la politique de l'organisation.

### Inventaires physiques

Permettre de lancer une campagne d'inventaire.

Une campagne contient :

- Nom.
- Description.
- Périmètre.
- Établissements concernés.
- Emplacements concernés.
- Responsable.
- Date de début.
- Date de fin.
- Statut.

L'utilisateur peut parcourir les équipements et scanner les QR codes.

Résultats possibles :

- Équipement retrouvé.
- Équipement absent.
- Mauvais emplacement.
- État différent.
- Équipement inconnu.
- Équipement à vérifier.

À la fin, produire un rapport de campagne.

Ne pas modifier automatiquement les données de référence à partir d'un inventaire sans validation.

Prévoir un mécanisme de rapprochement et de validation des écarts.

---

## MODULE I : TABLEAU DE BORD ET REPORTING

Le tableau de bord doit fournir une vision synthétique du parc.

Indicateurs :

- Nombre total d'équipements.
- Équipements disponibles.
- Équipements attribués.
- Équipements en maintenance.
- Équipements hors service.
- Équipements en attente de restitution.
- Garanties arrivant à expiration.
- Incidents ouverts.
- Maintenances à venir.
- Répartition par catégorie.
- Répartition par établissement.
- Valeur d'acquisition totale lorsque renseignée.

Prévoir une section d'alertes :

- Garanties bientôt expirées.
- Prêts en retard.
- Maintenances en retard.
- Équipements sans localisation.
- Équipements sans responsable.
- Incidents non traités.
- Équipements dont l'inventaire est ancien.

Les indicateurs doivent être calculés à partir de données réelles.

Ne jamais afficher de chiffres fictifs en production.

Prévoir des filtres par période, établissement, catégorie et statut lorsque cela a du sens.

---

## MODULE J : RECHERCHE, FILTRES ET IMPORTS

### Recherche globale

La recherche doit permettre de retrouver rapidement :

- Un équipement.
- Un numéro de série.
- Une référence interne.
- Un collaborateur.
- Un emplacement.
- Un fournisseur.
- Un incident.

### Filtres

Prévoir les filtres :

- Catégorie.
- Statut.
- Établissement.
- Emplacement.
- Collaborateur.
- Fournisseur.
- Date d'achat.
- Garantie.
- État.

### Import CSV

Permettre l'import d'un parc existant depuis un fichier CSV.

Étapes :

1. Import du fichier.
2. Détection des colonnes.
3. Association aux champs Matelio.
4. Prévisualisation.
5. Validation.
6. Import.
7. Rapport d'erreurs.

L'import doit détecter les doublons potentiels, notamment à partir des numéros de série et références internes.

Ne jamais créer silencieusement des doublons.

### Export

Prévoir :

- Export CSV.
- Export XLSX.
- Export PDF des rapports.
- Export des équipements filtrés.
- Export des affectations.
- Export des inventaires.
- Export des données d'une organisation.

---

## MODULE K : UTILISATEURS ET PERMISSIONS

Prévoir plusieurs rôles :

### Owner

- Contrôle complet de l'organisation.
- Gestion de la facturation SaaS.
- Gestion des administrateurs.
- Configuration générale.
- Accès à toutes les données.

### Administrator

- Gestion des utilisateurs.
- Gestion des équipements.
- Gestion des établissements.
- Gestion des paramètres.
- Accès aux rapports.

### Asset Manager

- Gestion des équipements.
- Affectations.
- Mouvements.
- Maintenance.
- Inventaires.
- Documents.

### Manager

- Consultation du matériel de son périmètre.
- Gestion des affectations selon ses permissions.
- Validation de certaines opérations.

### Employee

- Consultation de son propre matériel.
- Signalement d'incidents.
- Consultation de ses prêts.
- Demande de restitution ou de remplacement selon les règles.

### Viewer

- Consultation uniquement.

Les rôles doivent pouvoir être complétés par des permissions granulaires.

Les permissions doivent être vérifiées dans le backend.

Ne pas considérer la dissimulation d'un bouton dans le frontend comme une mesure de sécurité.

---

## MODULE L : NOTIFICATIONS

Prévoir un système de notifications interne et email.

Événements :

- Nouvelle affectation.
- Restitution attendue.
- Prêt en retard.
- Garantie bientôt expirée.
- Maintenance à venir.
- Incident créé.
- Incident assigné.
- Incident résolu.
- Inventaire à effectuer.
- Import terminé.
- Export terminé.

Les utilisateurs doivent pouvoir configurer certaines préférences de notification.

Prévoir des notifications programmées et des traitements asynchrones.

Éviter les notifications en double lors des retries.

---

## MODULE M : AUDIT ET HISTORIQUE

Créer un journal d'audit centralisé.

Enregistrer les actions importantes :

- Création.
- Modification.
- Suppression logique.
- Affectation.
- Restitution.
- Transfert.
- Changement de statut.
- Ajout ou suppression de documents.
- Modification des permissions.
- Import.
- Export.
- Validation d'inventaire.

Chaque événement doit contenir :

- Organisation.
- Utilisateur.
- Type d'action.
- Type d'entité.
- Identifiant de l'entité.
- Date.
- Métadonnées pertinentes.
- Anciennes et nouvelles valeurs lorsque nécessaire.

Les journaux d'audit ne doivent pas être modifiables par les utilisateurs ordinaires.

Ne jamais stocker de secrets, tokens ou contenus de fichiers sensibles dans les métadonnées d'audit.

---

# 4. FONCTIONNALITÉS HORS PÉRIMÈTRE INITIAL

Il est important de ne pas transformer Matelio en ERP.

Ne pas développer dans le MVP :

- Comptabilité.
- Gestion complète des achats.
- Gestion des commandes fournisseurs.
- Facturation.
- Comptabilité analytique.
- Gestion financière avancée.
- Gestion complète des stocks.
- MDM et contrôle à distance des appareils.
- Déploiement logiciel.
- Gestion avancée des licences SaaS.
- GMAO industrielle.
- Gestion de flotte automobile avancée.
- Signature électronique intégrée.
- Intelligence artificielle générative.

Ces fonctionnalités pourront être étudiées ultérieurement.

L'architecture doit permettre des extensions, mais ne doit pas les anticiper avec une complexité excessive.

---

# 5. STACK TECHNIQUE

La stack doit privilégier TypeScript et des technologies stables.

## Frontend

- Next.js.
- React.
- TypeScript strict.
- Tailwind CSS.
- shadcn/ui.
- TanStack Query.
- Zustand si nécessaire.
- React Hook Form.
- Zod.
- TanStack Table.

L'interface doit être moderne, accessible, responsive et cohérente.

## Backend

- NestJS.
- Node.js LTS.
- TypeScript strict.
- REST API.
- OpenAPI / Swagger.
- Zod pour les validations.
- Pino pour les logs.

Utiliser NodeAdapter si la version stable de NestJS retenue le permet et si les dépendances sont compatibles. Sinon, choisir l'adaptateur le plus adapté sans forcer une migration.

## Base de données

- PostgreSQL.
- Prisma ORM.
- Migrations versionnées.
- Contraintes d'intégrité.
- Transactions explicites.

## Traitements asynchrones

- BullMQ.
- Redis uniquement pour les besoins de queue et de coordination.

Prévoir un worker distinct de l'API.

## Stockage

Prévoir une abstraction de stockage :

- Stockage local.
- S3-compatible.

Ne pas coupler la logique métier à un fournisseur de stockage précis.

## Tests

- Vitest.
- Playwright.
- Tests d'intégration PostgreSQL.
- Tests de permissions et d'isolation multi-tenant.

## Monorepo

- pnpm.
- Turborepo.

## Déploiement

- Docker.
- Docker Compose.
- GitHub Actions.

---

# 6. ARCHITECTURE LOGICIELLE

## 6.1 Architecture générale

Utiliser un monolithe modulaire.

Ne pas créer de microservices.

Les domaines métier doivent être séparés et communiquer via des interfaces internes explicites.

Les contrôleurs NestJS ne doivent pas contenir la logique métier.

Les services métier ne doivent pas dépendre directement des composants React ou des détails HTTP.

## 6.2 Structure indicative

```text
matelio/
├── apps/
│   ├── web/
│   ├── api/
│   └── worker/
│
├── packages/
│   ├── database/
│   ├── shared/
│   ├── auth/
│   ├── organizations/
│   ├── users/
│   ├── employees/
│   ├── assets/
│   ├── categories/
│   ├── locations/
│   ├── assignments/
│   ├── maintenance/
│   ├── suppliers/
│   ├── documents/
│   ├── inventory/
│   ├── notifications/
│   ├── audit/
│   └── ui/
│
├── infrastructure/
│   ├── docker/
│   ├── scripts/
│   └── monitoring/
│
├── docs/
│   ├── product/
│   ├── architecture/
│   ├── api/
│   ├── security/
│   └── deployment/
│
├── docker-compose.yml
├── pnpm-workspace.yaml
└── turbo.json
```

Cette structure est indicative.

Ne pas créer systématiquement un package indépendant pour chaque dossier. Choisir les frontières selon les responsabilités et les dépendances réelles.

## 6.3 Modèle métier

Les principaux domaines doivent être séparés :

- Organization.
- OrganizationMember.
- User.
- Role.
- Permission.
- Employee.
- Establishment.
- Location.
- Asset.
- AssetCategory.
- AssetAssignment.
- AssetMovement.
- AssetStatusHistory.
- Supplier.
- Warranty.
- MaintenanceRecord.
- Incident.
- Document.
- InventoryCampaign.
- InventoryItem.
- Notification.
- AuditLog.

Le modèle devra être affiné avant toute migration définitive.

---

# 7. MODÈLE DE DONNÉES ET RÈGLES D'INTÉGRITÉ

Les données doivent être conçues pour garantir la cohérence du parc.

## 7.1 Multi-tenancy

Toutes les entités métier doivent être rattachées à une organisation lorsque cela est pertinent.

Les requêtes doivent être systématiquement limitées à l'organisation autorisée.

L'organisation ne doit jamais être acceptée aveuglément depuis le frontend.

Elle doit être déterminée et validée à partir du contexte d'authentification et des appartenances de l'utilisateur.

Les opérations sensibles doivent vérifier l'appartenance de chaque ressource à l'organisation.

Prévoir des tests automatisés prouvant qu'un utilisateur d'une organisation A ne peut pas accéder aux ressources de l'organisation B.

## 7.2 Identifiants

Utiliser des identifiants non prédictibles pour les ressources exposées par API.

Les références internes des équipements doivent être uniques au sein de leur organisation.

Le numéro de série ne doit pas être obligatoirement unique globalement : plusieurs fabricants ou équipements peuvent partager des valeurs similaires ou ne pas avoir de numéro de série.

## 7.3 Historisation

Les affectations et mouvements doivent être conservés dans des enregistrements historiques.

Ne pas simplement remplacer le collaborateur ou l'emplacement d'un équipement sans conserver l'ancien état.

Les événements métier importants doivent être historisés.

## 7.4 Suppression

Préférer l'archivage ou la suppression logique pour les entités ayant un historique.

Une suppression ne doit jamais détruire les informations nécessaires à la compréhension des événements passés.

Prévoir des règles de suppression physique contrôlée lorsque cela est nécessaire.

## 7.5 Transactions

Les opérations suivantes doivent être transactionnelles :

- Affectation d'un équipement.
- Restitution.
- Transfert.
- Changement de statut.
- Validation d'inventaire.
- Import de données lorsque l'opération doit être atomique.

Éviter les états partiellement enregistrés.

---

# 8. SÉCURITÉ

La plateforme manipulera des informations internes aux entreprises.

Prévoir :

- Authentification sécurisée.
- Gestion des sessions.
- Vérification des permissions côté backend.
- Isolation des organisations.
- Protection contre les accès IDOR.
- Validation des entrées.
- Protection contre les injections.
- Gestion sécurisée des fichiers.
- Limitation des tentatives de connexion.
- Protection des endpoints sensibles.
- Journalisation des opérations importantes.
- HTTPS en production.
- Secrets dans des variables d'environnement ou un gestionnaire adapté.
- Sauvegardes.
- Procédures de restauration.

Les documents privés ne doivent jamais être accessibles via des URL publiques permanentes.

Les URL de téléchargement doivent être sécurisées et limitées dans le temps lorsque nécessaire.

Ne jamais exposer les erreurs internes, traces de pile ou secrets au client.

---

# 9. UX ET DESIGN SYSTEM

L'interface doit donner une impression de qualité et de fiabilité.

Références d'inspiration :

- Linear pour la clarté.
- Notion pour la simplicité.
- Stripe Dashboard pour la cohérence.
- Vercel pour la sobriété.

Ne pas copier leurs interfaces.

## Principes visuels

- Interface épurée.
- Hiérarchie visuelle claire.
- Espacements cohérents.
- Typographie lisible.
- Couleurs utilisées avec parcimonie.
- Tableaux ergonomiques.
- Filtres accessibles.
- Feedback immédiat.
- États de chargement.
- États vides utiles.
- Messages d'erreur compréhensibles.
- Confirmation des opérations destructrices.

Prévoir un thème clair et sombre si cela ne complique pas excessivement le développement.

## Navigation principale

Proposition :

- Dashboard.
- Équipements.
- Affectations.
- Collaborateurs.
- Emplacements.
- Inventaires.
- Maintenance.
- Fournisseurs.
- Documents.
- Rapports.
- Paramètres.

Adapter la navigation aux permissions de l'utilisateur.

## Responsive

L'interface doit être utilisable sur mobile.

Les parcours de scan QR code, signalement d'incident et consultation d'équipement doivent être particulièrement optimisés pour mobile.

---

# 10. API

L'API doit être REST et versionnée.

Prévoir une base de routes cohérente.

Exemples indicatifs :

```text
/api/v1/organizations
/api/v1/establishments
/api/v1/locations
/api/v1/assets
/api/v1/assets/:id
/api/v1/assets/:id/history
/api/v1/assets/:id/assignments
/api/v1/assets/:id/documents
/api/v1/assets/:id/incidents
/api/v1/assignments
/api/v1/employees
/api/v1/categories
/api/v1/suppliers
/api/v1/maintenance
/api/v1/inventory-campaigns
/api/v1/documents
/api/v1/notifications
/api/v1/audit-logs
```

Prévoir :

- Pagination.
- Tri.
- Filtres.
- Validation.
- Gestion uniforme des erreurs.
- Documentation OpenAPI.

Les contrats API doivent être documentés.

Ne pas exposer directement les modèles Prisma comme contrats publics.

---

# 11. QUALITÉ ET TESTS

Chaque module doit être accompagné de tests adaptés.

## Tests unitaires

Tester les règles métier :

- Transitions de statuts.
- Affectations.
- Restitutions.
- Transferts.
- Garanties.
- Rappels.
- Inventaires.
- Détection des doublons.

## Tests d'intégration

Tester :

- PostgreSQL.
- Transactions.
- Permissions.
- Multi-tenancy.
- Stockage.
- Jobs.
- Imports et exports.

## Tests E2E

Parcours prioritaires :

1. Création d'une organisation.
2. Invitation d'un utilisateur.
3. Création d'un établissement.
4. Création d'un emplacement.
5. Création d'une catégorie.
6. Ajout d'un équipement.
7. Affectation à un collaborateur.
8. Consultation de l'historique.
9. Restitution.
10. Signalement d'un incident.
11. Création d'un inventaire.
12. Scan d'un QR code.
13. Export du parc.

Aucune fonctionnalité critique ne doit être considérée comme terminée sans tests pertinents.

---

# 12. DÉPLOIEMENT ET DISTRIBUTION

## 12.1 Open source

Le code doit être publié sous licence AGPL-3.0.

Le dépôt doit contenir :

- README.
- Licence.
- Instructions d'installation.
- Variables d'environnement documentées.
- Docker Compose.
- Procédure de mise à jour.
- Procédure de sauvegarde.
- Procédure de restauration.

La version self-hosted doit pouvoir fonctionner sans dépendance à un service propriétaire du projet.

## 12.2 SaaS

Le SaaS officiel utilisera le même code.

Les fonctionnalités de facturation et de gestion des abonnements devront être isolées dans une couche spécifique à l'exploitation SaaS.

Ne pas introduire de logique propriétaire dans les modules métier essentiels.

## 12.3 Sauvegardes

Prévoir une stratégie de sauvegarde :

- PostgreSQL.
- Fichiers.
- Configuration nécessaire à la restauration.

Documenter la restauration complète.

Ne pas considérer une sauvegarde comme valide tant qu'une procédure de restauration n'a pas été testée.

---

# 13. ROADMAP

Le développement doit se faire progressivement.

## V0.1 : Fondations

- Monorepo.
- Configuration TypeScript.
- Next.js.
- NestJS.
- PostgreSQL.
- Prisma.
- Docker Compose.
- CI.
- Authentification.
- Organisations.
- Multi-tenancy.
- Utilisateurs.
- Permissions.
- Documentation.

## V0.2 : Référentiel des équipements

- Catégories.
- Établissements.
- Emplacements.
- Création d'équipements.
- Fiches détaillées.
- Statuts.
- Recherche.
- Filtres.
- Import CSV.
- Export CSV.

## V0.3 : Cycle de vie

- Collaborateurs.
- Affectations.
- Restitutions.
- Transferts.
- Historique.
- Prêts temporaires.
- Notifications de restitution.

## V0.4 : QR codes et inventaires

- QR codes.
- Impression.
- Scan mobile.
- Campagnes d'inventaire.
- Détection des écarts.
- Validation.
- Rapports.

## V0.5 : Maintenance et documents

- Incidents.
- Interventions.
- Maintenance préventive simple.
- Fournisseurs.
- Garanties.
- Documents.
- Alertes.

## V0.6 : Reporting et stabilisation

- Dashboard complet.
- Statistiques.
- Exports avancés.
- Audit.
- Optimisation.
- Tests E2E.
- Sécurité.
- Documentation.
- Déploiement self-hosted simplifié.

## V1.0 : Première version stable

Les parcours principaux doivent être complets, testés et documentés.

Les fonctionnalités essentielles doivent être utilisables sans intervention technique.

---

# 14. CRITÈRES D'ACCEPTATION DU MVP

Le MVP ne sera considéré comme fonctionnel que si les parcours suivants sont opérationnels :

### Parcours 1 : Enregistrer du matériel

Un administrateur peut créer une organisation, un établissement, une catégorie et plusieurs équipements.

Il peut retrouver chaque équipement par son nom, sa référence ou son numéro de série.

### Parcours 2 : Affecter du matériel

Un administrateur peut créer un collaborateur et lui attribuer un équipement.

L'affectation est historisée.

### Parcours 3 : Restituer du matériel

Un équipement peut être restitué.

L'ancienne affectation est conservée dans l'historique.

### Parcours 4 : Déplacer du matériel

Un équipement peut être transféré d'un établissement ou d'un emplacement à un autre.

Le mouvement est historisé.

### Parcours 5 : Inventorier

Un administrateur peut créer une campagne d'inventaire et scanner les QR codes des équipements.

Les écarts sont identifiés et présentés avant validation.

### Parcours 6 : Gérer les incidents

Un utilisateur autorisé peut signaler un problème.

Un responsable peut prendre en charge et clôturer l'incident.

### Parcours 7 : Garanties

Un administrateur peut enregistrer une date de fin de garantie et recevoir une alerte avant son expiration.

### Parcours 8 : Isolation

Un utilisateur d'une organisation ne peut jamais consulter les équipements, documents, collaborateurs ou historiques d'une autre organisation.

### Parcours 9 : Export

Un administrateur peut exporter l'inventaire de son organisation.

### Parcours 10 : Historique

Chaque opération importante est consultable dans l'historique de l'équipement.

---

# 15. MÉTHODE DE TRAVAIL DE L'IA DE DÉVELOPPEMENT

Tu dois agir comme un architecte logiciel et développeur senior.

Ne commence pas immédiatement à générer toute l'application.

Travaille de façon progressive.

## Étape 1 : Analyse

Présente :

- Ta compréhension du produit.
- Les utilisateurs cibles.
- Les principaux cas d'utilisation.
- Les modules.
- Les risques.
- Les ambiguïtés.
- Les décisions manquantes.

Identifie les incohérences et propose des améliorations.

Ne considère pas toutes mes propositions comme obligatoirement correctes.

## Étape 2 : Architecture

Prépare :

- Architecture générale.
- Structure du monorepo.
- Organisation des modules.
- Frontend.
- Backend.
- Base de données.
- Authentification.
- Multi-tenancy.
- Stockage.
- Jobs.
- Sécurité.
- Déploiement.

Justifie les décisions structurantes.

## Étape 3 : Modèle de données

Prépare le modèle de données détaillé.

Identifie les relations, contraintes, index et règles d'historisation.

Porte une attention particulière aux affectations, mouvements et transitions de statut.

## Étape 4 : Documentation

Créer les documents suivants :

- docs/product/PRD.md
- docs/product/ROADMAP.md
- docs/architecture/ARCHITECTURE.md
- docs/architecture/DATABASE.md
- docs/architecture/SECURITY.md
- docs/architecture/MULTI-TENANCY.md
- docs/api/API-CONVENTIONS.md
- docs/deployment/SELF-HOSTING.md
- docs/development/CONTRIBUTING.md

## Étape 5 : Backlog

Découper le projet en :

- Epics.
- Features.
- User stories.
- Tâches techniques.
- Critères d'acceptation.
- Dépendances.

Chaque tâche doit avoir un périmètre suffisamment précis pour être développée et vérifiée.

## Étape 6 : Développement

Commencer par V0.1 uniquement après validation du cadrage.

Ne pas développer plusieurs modules complexes simultanément.

Chaque fonctionnalité doit être :

- Implémentée.
- Testée.
- Documentée.
- Vérifiée.
- Intégrée proprement.

Mettre à jour le backlog au fur et à mesure.

---

# 16. RÈGLES ABSOLUES

- Pas de microservices prématurés.
- Pas de sur-ingénierie.
- Pas de logique métier dans les composants React.
- Pas de logique métier importante dans les contrôleurs.
- Pas de dépendance à un fournisseur cloud particulier.
- Pas de dépendance SaaS obligatoire pour le self-hosting.
- Pas de données fictives en production.
- Pas de suppression silencieuse d'historique.
- Pas de contrôle d'accès uniquement côté frontend.
- Pas de `any` injustifié.
- Pas de duplication inutile.
- Pas de dépendance ajoutée sans justification.
- Pas de fonctionnalité considérée comme terminée sans tests adaptés.
- Pas de migration destructive sans analyse de son impact.
- Pas de promesse de sécurité sans vérification.

Privilégier systématiquement la simplicité, la lisibilité, la robustesse et la maintenabilité.

---

# 17. OBJECTIF FINAL

Matelio doit devenir une solution open source et SaaS de référence pour les petites et moyennes organisations qui souhaitent maîtriser leur parc matériel.

Le produit doit permettre de connaître à tout moment :

- Ce que possède l'organisation.
- Où se trouve chaque équipement.
- Qui en est responsable.
- Dans quel état il se trouve.
- Quel est son historique.
- Quels coûts lui sont associés.
- Quelles actions doivent être réalisées.

Je souhaite construire un véritable produit logiciel, pas une démonstration technique.

La priorité est de livrer un MVP cohérent, fiable et réellement utilisable, puis de l'enrichir progressivement.

**Commence par l'étape 1 : analyse du projet. Ne commence pas à coder avant d'avoir terminé le cadrage et identifié les décisions structurantes.**