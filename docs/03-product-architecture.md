# Vroom - Architecture Produit et Technique

## Intention

Ce document decrit l'architecture cible de Vroom avant le code.

Le but est de construire une base qui peut evoluer vers une vraie plateforme, sans enfermer le projet dans une premiere app mobile trop rapide.

Ce document decrit l'architecture cible.

Il ne signifie pas que toutes les surfaces produit doivent etre construites au lancement.

## Principe Directeur

Le backend doit etre organise autour du domaine, pas autour des ecrans.

Les apps mobile et dashboard consomment des capacites metier.
Elles ne doivent pas contenir les regles centrales de pricing, conformite, paiement ou incident.

Ce principe ne doit pas servir d'excuse a surconstruire.

La bonne approche est :

```text
Domaine clair.
Scope de lancement serre.
Modules extractibles plus tard.
```

## Modules Produit

### Identity

Responsabilites :

- comptes utilisateurs
- roles
- authentification
- profils rider, driver, operator, admin
- permissions

### Supply

Responsabilites :

- chauffeurs
- vehicules
- proprietaires
- flottes
- disponibilite
- affectation vehicule-chauffeur

### Booking

Responsabilites :

- demande de course
- estimation
- devis
- creation booking
- affectation chauffeur
- suivi des etats
- annulation

### Trip

Responsabilites :

- demarrage course
- positions
- progression
- fin de course
- distance et duree reelles
- ecarts entre estimation et reel

### Money

Responsabilites :

- pricing
- frais
- paiements
- cash
- mobile money
- ledger
- revenus chauffeur
- reglements flotte
- payouts

### Compliance

Responsabilites :

- documents chauffeur
- documents vehicule
- statuts de verification
- expirations
- audit
- blocages conformite

### Safety

Responsabilites :

- incidents
- support cases
- litiges
- suspensions
- notes
- historique decisionnel

### Operations

Responsabilites :

- dashboard admin
- dashboard flotte
- monitoring metier
- alertes
- exports
- configuration

## Frontends

Les frontends sont des surfaces d'activation.

Ils ne sont pas tous obligatoires au jour 1.

La decision de construire une app rider, une app driver, un dashboard flotte ou un dashboard admin doit venir du segment actif, pas de la vision cible seule.

### Rider App

Fonctions initiales :

- inscription
- demande de course
- estimation
- suivi chauffeur
- paiement
- historique
- support

### Driver App

Fonctions initiales :

- onboarding
- documents
- statut en ligne/hors ligne
- reception course
- navigation
- demarrage/fin course
- revenus
- support

### Fleet Dashboard

Fonctions initiales :

- vehicules
- chauffeurs
- documents
- revenus
- courses
- incidents

### Admin Dashboard

Fonctions initiales :

- validation documents
- gestion users
- suivi courses
- pricing
- incidents
- paiements
- audit

## Architecture Backend v0

Pour le lancement, il est raisonnable de commencer par un monolithe modulaire.

```text
backend/
+-- identity/
+-- supply/
+-- booking/
+-- trip/
+-- money/
+-- compliance/
+-- safety/
+-- operations/
`-- shared/
```

Le monolithe modulaire permet :

- vitesse de developpement
- transactions plus simples
- moins de complexite de deploiement
- separation claire des domaines

Il doit etre ecrit de maniere a pouvoir extraire certains modules plus tard.

## Activation v0

Vroom garde une architecture cible complete, mais chaque phase doit activer seulement un sous-ensemble coherent.

Exemple de regle :

```text
Un module peut exister comme dossier et contrat.
Il ne doit contenir que les cas reels de la phase active.
```

Ce que l'on evite :

- construire quatre frontends avant d'avoir un segment valide
- creer des workflows complets pour des acteurs non signes
- implementer la complexite flotte avant d'avoir une flotte reelle
- coder un wallet complet avant d'avoir resolu le cash et le mobile money

Ce que l'on garde :

- modeles qui permettent la migration
- audit financier
- separation booking/trip/ledger
- pricing versionne
- conformite documentee
- incidents tracables

## Architecture Cible Possible

Si le volume augmente, certains modules peuvent devenir des services separes :

```text
Identity Service
Supply Service
Booking Service
Money Service
Compliance Service
Safety Service
```

Extraction probable en premier :

- Money
- Location/Trip tracking
- Notifications
- Analytics

## Donnees

### Tables Critiques

```text
users
riders
drivers
vehicles
vehicle_owners
fleet_partners
fleet_memberships
driver_vehicle_assignments
compliance_documents
ride_requests
quotes
bookings
trips
pricing_policies
fares
payments
ledger_entries
payouts
incidents
support_cases
audit_events
```

### Regle Ledger

Le ledger doit etre append-only.

On ne modifie pas une entree financiere passee.
On ajoute une entree corrective.

### Regle Cash

Le cash ne doit pas etre traite comme un simple statut de paiement.

Il doit etre traite comme un flux de dette potentiel.

Toute course cash doit pouvoir repondre a :

```text
Qui a encaisse ?
Combien doit etre reverse ?
A qui ?
Avant quelle limite ?
Que se passe-t-il si ce n'est pas reverse ?
```

## APIs

### Rider API

```text
POST /rider/ride-requests
GET  /rider/quotes/{id}
POST /rider/bookings
GET  /rider/bookings/{id}
POST /rider/bookings/{id}/cancel
GET  /rider/trips/{id}
POST /rider/support-cases
```

### Driver API

```text
POST /driver/documents
POST /driver/availability
GET  /driver/offers
POST /driver/offers/{id}/accept
POST /driver/bookings/{id}/arrived
POST /driver/trips/{id}/start
POST /driver/trips/{id}/complete
GET  /driver/earnings
```

### Fleet API

```text
GET  /fleet/vehicles
POST /fleet/vehicles
GET  /fleet/drivers
POST /fleet/assignments
GET  /fleet/settlements
GET  /fleet/incidents
```

### Admin API

```text
GET  /admin/verifications
POST /admin/verifications/{id}/approve
POST /admin/verifications/{id}/reject
GET  /admin/bookings
GET  /admin/payments
POST /admin/pricing-policies
GET  /admin/audit-events
```

## Evenements Internes

```text
DriverApproved
VehicleApproved
RideRequested
QuoteCreated
BookingAccepted
DriverAssigned
TripStarted
TripCompleted
PaymentReceived
LedgerEntryCreated
PayoutCompleted
IncidentOpened
DriverSuspended
```

## Integrations Externes

### Paiement

Possibles :

- Wave
- Orange Money
- carte bancaire plus tard
- cash avec reconciliation interne

### Cartographie

Possibles :

- Google Maps
- Mapbox
- OpenStreetMap
- OSRM plus tard si controle cout et routage

### Communication

Possibles :

- SMS
- WhatsApp
- push notifications
- email pour B2B

### Verification

Possibles :

- verification manuelle au debut
- OCR plus tard
- verification documentaire par partenaire si disponible

## Observabilite

Vroom doit suivre :

- erreurs backend
- latence API
- taux d'annulation
- taux d'acceptation chauffeur
- courses sans chauffeur
- paiements echoues
- documents expirants
- incidents ouverts
- payouts en retard

## Securite et Audit

Toutes les actions sensibles doivent produire un AuditEvent :

- approbation chauffeur
- rejet document
- changement pricing
- suspension compte
- modification payout
- resolution incident
- changement de role

## Relations Institutionnelles

La conformite technique ne suffit pas.

Vroom doit prevoir une couche operationnelle non logicielle :

- contacts institutionnels
- dossiers de presentation
- preuves de controle documentaire
- registre d'incidents
- capacite a produire des rapports
- discussion avec groupements ou representants metier

Le logiciel doit donc produire des traces exploitables par une equipe terrain.

## Stack Proposee

Decision non definitive.

Backend possible :

- TypeScript/NestJS pour vitesse equipe IA et ecosysteme
- ou Haskell si on veut une logique fortement typee inspiree de Namma Yatri

Mobile :

- React Native
- TypeScript

Dashboard :

- React
- TypeScript

Base de donnees :

- PostgreSQL
- Redis plus tard pour disponibilite, sessions, cache, dispatch

Events :

- demarrer simple avec table d'evenements
- Kafka ou queue dediee seulement quand le volume le justifie

## Regle d'Architecture

Avant toute implementation, chaque feature doit dire clairement :

```text
Entite touchee :
Etat modifie :
Regle metier appliquee :
Evenement produit :
Trace d'audit necessaire :
Impact financier :
Impact conformite :
Segment actif :
Surface utilisateur necessaire :
Peut etre manuel au lancement :
```

Si ces champs ne sont pas clairs, la feature n'est pas prete a coder.

## Garde-Fou Scope

Une feature n'est pas prioritaire parce qu'elle existe chez Yango ou Namma Yatri.

Elle est prioritaire seulement si elle sert :

- le segment actif
- le revenu ou la retention
- la securite
- la conformite
- la reduction d'un risque operationnel majeur

Le modele cible guide la direction.
Le segment actif decide le code.
