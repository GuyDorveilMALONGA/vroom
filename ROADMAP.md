# Vroom - Roadmap

## Intention

Cette roadmap transforme les documents de fondation en sequence d'execution.

Le cap reste :

```text
Vroom = plateforme locale d'orchestration de mobilite a Dakar
```

La regle :

```text
On construit petit, mais structurellement juste.
```

## Garde-Fous

- Pas de revenu principal base sur une dette cash illimitee du Driver.
- Pas de logique metier centrale dans les frontends.
- Pas de mutation admin directe en base de donnees.
- Pas de microservices avant un signal reel.
- Pas de Redis, Kafka ou cache avant besoin mesure.
- Pas de feature sensible sans spec, invariants, audit et test d'acceptation.

## Phase 0 - Fondation Projet

Objectif : rendre le projet pilotable par humains et agents IA.

Statut : en cours.

Livrables :

- `README.md`
- `CLAUDE.md`
- `AGENTS.md`
- `.claude/doryx/`
- `.claude/skills/`
- `docs/01-domain-model.md`
- `docs/02-business-model.md`
- `docs/03-product-architecture.md`
- `docs/04-discipline-execution.md`
- `docs/05-spec-tech-v0.md`
- `ROADMAP.md`

Critere de sortie :

- Les agents savent quoi lire avant de coder.
- Les invariants cash, ledger, pricing et audit sont explicites.
- Le repo GitHub contient une base propre.

## Phase 1 - Backend Skeleton

Objectif : creer le monolithe modulaire Vroom.

Livrables :

- Projet NestJS TypeScript strict.
- Prisma configure.
- PostgreSQL via Docker Compose.
- Config typee.
- Healthcheck API.
- Structure modules :
  - `identity`
  - `supply`
  - `booking`
  - `trip`
  - `money`
  - `compliance`
  - `safety`
  - `operations`
- `shared/audit`
- `shared/ledger`
- `shared/events`
- `infra/prisma`

Critere de sortie :

- `npm run build` passe.
- `npm run lint` passe.
- Test healthcheck passe.
- Prisma se connecte a Postgres local.

## Phase 2 - Identity et Auth

Objectif : permettre l'identification minimale des acteurs.

Livrables :

- `users`
- `rider_profiles`
- `driver_profiles`
- `admin_users`
- OTP phone mock en local.
- JWT access token.
- Refresh token.
- Permissions admin simples.

Critere de sortie :

- Un user peut demander et verifier OTP.
- Un admin peut etre cree via seed local.
- Les endpoints proteges refusent les roles non autorises.

## Phase 3 - Compliance et Audit

Objectif : rendre l'onboarding driver/vehicle controlable.

Livrables :

- `compliance_documents`
- Upload document mock/local.
- Validation document admin.
- Rejet document admin.
- `audit_events` append-only.
- Passage conditionnel Driver/Vehicle vers `approved`.

Critere de sortie :

- Toute approbation/rejet cree un AuditEvent.
- Un Driver non approuve ne peut pas passer online.
- Un document expire bloque la prochaine course, pas une course en cours.

## Phase 4 - Supply

Objectif : representer chauffeurs, vehicules et disponibilite.

Livrables :

- `vehicles`
- `vehicle_assignments`
- `driver_availability`
- Index uniques actifs :
  - un Driver actif ne peut avoir qu'un Vehicle actif
  - un Vehicle actif ne peut avoir qu'un Driver actif
- Endpoint driver online/offline.

Critere de sortie :

- Un Driver approved avec Vehicle approved peut passer online.
- Un Driver sans affectation active est refuse.
- Les contraintes d'affectation sont testees.

## Phase 5 - Money Core

Objectif : poser la verite financiere avant les courses.

Livrables :

- `pricing_policies` versionnees.
- `ledger_entries` append-only.
- Triggers SQL anti-update/anti-delete.
- `access_plans`
- Paiement AccessPlan mock.
- Calcul solde par compte.

Critere de sortie :

- Une PricingPolicy modifiee cree une nouvelle version.
- Une LedgerEntry ne peut pas etre modifiee ou supprimee.
- Un Driver sans AccessPlan actif ne peut pas recevoir d'offre.

## Phase 6 - Booking et Dispatch v0

Objectif : creer le flux demande -> devis -> booking -> assignation.

Livrables :

- `ride_requests`
- `quotes`
- `bookings`
- Dispatch v0 :
  - drivers actifs
  - online
  - AccessPlan actif
  - pas de booking en cours
  - proximite pickup
- Annulation system `no_driver_available`.

Critere de sortie :

- Une demande cree un Quote.
- Un Quote cree un Booking.
- Un Booking peut etre assigne a un Driver eligible.
- Aucun Driver non eligible ne recoit d'offre.

## Phase 7 - Trip, Fare, Earnings

Objectif : terminer une course et produire la verite financiere.

Livrables :

- `trips`
- `trip_locations`
- `fares`
- `driver_earnings`
- LedgerEntries de course.
- Completion trip.

Critere de sortie :

- Un Trip ne demarre pas sans Booking accepte/assigne.
- Un Trip complete cree Fare + DriverEarning + LedgerEntries.
- Quote et Fare referencent PricingPolicy versionnee.

## Phase 8 - Safety et Cancellations

Objectif : gerer incidents, annulations et blocages.

Livrables :

- `incidents`
- `cancellations`
- Workflow incident minimal.
- Blocage Driver/Vehicle/Payout selon gravite.
- Annulations rider, driver, admin, system.

Critere de sortie :

- Toute cancellation a auteur, raison, horodatage.
- Un incident grave peut suspendre un Driver.
- Toute transition sensible cree AuditEvent.

## Phase 9 - Driver App v0

Objectif : donner au chauffeur une app minimale utile.

Livrables :

- Auth phone.
- Profil driver.
- Upload documents.
- Etat verification.
- Online/offline.
- Reception offres.
- Acceptation offre.
- Start trip.
- Complete trip.
- Earnings.
- AccessPlan status.

Critere de sortie :

- Un Driver peut faire le parcours complet en staging.
- Les erreurs metier sont comprehensibles.
- L'app ne contient pas de logique pricing/ledger.

## Phase 10 - Admin v0

Objectif : operer Vroom sans developper un gros dashboard custom.

Livrables :

- Retool/Metabase ou dashboard minimal.
- Toutes les mutations passent par Admin API.
- Ecrans :
  - verifications documents
  - drivers
  - vehicles
  - bookings
  - incidents
  - ledger
  - audit events

Critere de sortie :

- Aucun acces admin ne modifie directement Postgres.
- Toute action sensible cree AuditEvent.
- Les operations critiques sont faisables sans toucher la DB a la main.

## Phase 11 - Tests Critiques

Objectif : proteger les invariants.

Parcours E2E obligatoires :

- Onboarding Driver complet.
- Driver sans AccessPlan refuse.
- Course complete.
- Annulation rider.
- Annulation driver.
- Annulation system no_driver_available.
- Incident grave suspend Driver.
- Ledger append-only.
- PricingPolicy versionnee.
- Admin action cree AuditEvent.

Critere de sortie :

- E2E critiques passent.
- Les echecs donnent des messages exploitables.
- Aucun invariant majeur n'est teste uniquement a la main.

## Phase 12 - Staging

Objectif : tester comme en production, sans vrais clients.

Livrables :

- VPS staging.
- Postgres staging.
- Docker Compose.
- CI/CD staging.
- Variables d'environnement separees.
- Backups staging.
- Smoke tests.

Critere de sortie :

- Deploy staging reproductible.
- Smoke tests passent apres deploy.
- Restore backup teste au moins une fois.

## Phase 13 - Soft Launch Controle

Objectif : tester Vroom avec un petit groupe controle.

Conditions avant lancement :

- 5 a 20 Drivers approuves.
- Vehicules verifies.
- AccessPlans ou modele de paiement actif.
- Support humain pret.
- Process incident pret.
- Process controle/document pret.
- Dashboard admin operationnel.

Critere de sortie :

- Premieres courses completes sans intervention DB manuelle.
- Incidents et annulations traitables.
- Revenus Driver compréhensibles.
- Aucun revenu Vroom bloque dans une dette cash non maitrisee.

## Phase 14 - Retours Terrain et Decisions

Objectif : laisser le terrain choisir la suite.

Mesures a suivre :

- courses par Driver actif
- taux d'acceptation
- taux d'annulation
- no_driver_available
- revenu net Driver
- AccessPlan renouveles
- incidents par 100 courses
- support tickets
- temps moyen resolution incident
- ecarts Quote/Fare

Decisions possibles :

- activer Rider app
- activer B2BContract
- activer FleetPartner comme entite complete
- ajouter mobile money reel
- ajouter Redis pour disponibilite
- renforcer dispatch
- creer dashboard flotte

## Definition de Pret pour Coder

Avant toute feature sensible :

```text
Nom :
Acteur :
Preconditions :
Postconditions :
Invariants touches :
Evenements produits :
Audit :
Impact financier :
Impact conformite :
Cas d'erreur :
Test d'acceptation :
```

Sans cette spec, la feature n'est pas prete.

## Definition de Termine

Une phase est terminee seulement si :

- livrables presents
- tests ou verification executes
- invariants respectes
- risques residuels nommes
- Doryx mis a jour si une decision a change

