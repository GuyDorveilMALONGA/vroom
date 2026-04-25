# Vroom - Specification Technique v0

## Intention

Ce document specifie la stack technique, la structure du code, le schema de base de donnees, les APIs et l'infrastructure de Vroom v0.

Il prolonge les quatre documents precedents (domaine, modele economique, architecture produit, discipline d'execution) en descendant au niveau implementation. Ce qui est ici doit pouvoir etre code directement, sans relire l'ensemble des autres documents.

Cible : un seul backend Node/TypeScript, une base Postgres, un dashboard admin minimal, une driver app React Native. Tout le reste est differe.

## Partie 1 - Stack

### Backend

```text
Langage     : TypeScript (strict mode)
Runtime     : Node.js 20 LTS
Framework   : NestJS
ORM         : Prisma
Validation  : Zod (DTO entree/sortie)
Auth        : JWT (acces) + refresh token, Argon2id pour mots de passe
Tests       : Vitest pour unitaires, Supertest pour integration
Lint        : ESLint + Prettier, config partagee
Build       : SWC, Docker multi-stage
```

Pourquoi NestJS plutot que Express seul : la structure modulaire imposee par NestJS (modules, providers, controllers) correspond exactement au monolithe modulaire decide en A1. Chaque domaine metier devient un module NestJS isolable. Quand un module devra etre extrait en service plus tard, le decoupage est deja en place.

Pourquoi Prisma plutot que TypeORM : migrations versionnees, schema declaratif, type-safety au niveau des requetes, communaute active. Prisma a des limites sur les requetes complexes (raw SQL acceptable pour les rares cas hors-norme).

Pourquoi pas Haskell : Namma Yatri l'utilise et c'est solide, mais le cout de recrutement et la rarete de l'ecosysteme local Dakar le rendent risque pour une equipe qui doit livrer vite et iterer avec des agents IA.

### Mobile

```text
Framework   : React Native (Expo si possible, bare workflow sinon)
Langage     : TypeScript
Etat        : Zustand (simple) ou Redux Toolkit si la complexite l'exige
Navigation  : React Navigation
Maps        : react-native-maps avec Google Maps SDK
Push        : Expo Notifications ou Firebase Cloud Messaging
HTTP        : Tanstack Query + Axios
```

Une seule app mobile au lancement : la Driver app. Pas de Rider app au jour 1.

### Dashboard Admin

```text
Approche    : Retool ou Metabase pour les ecrans CRUD et reporting
Custom      : React + Vite + Tailwind UNIQUEMENT pour les ecrans qui ne tiennent pas dans Retool
```

Discipline : ne pas developper d'ecrans admin custom tant que Retool fait le travail. Le seul ecran qui justifie du custom est celui qui produit un AuditEvent ou modifie un etat metier complexe (validation document avec workflow specifique, par exemple).

Regle dure : Retool ou Metabase ne doit jamais ecrire directement dans la base de donnees en production. Toute action qui modifie l'etat metier passe par l'Admin API afin de garantir validations, invariants et AuditEvent.

### Base de donnees

```text
Principal   : PostgreSQL 16
Extensions  : uuid-ossp, pgcrypto, btree_gin
Cache       : aucun en v0. Postgres + index suffit pour la v0 et peut tenir environ 1000 courses/jour si le schema et les index sont propres.
Search      : Postgres full-text en v0. Pas d'Elasticsearch.
Files       : S3-compatible (Scaleway Object Storage ou AWS S3) pour les documents chauffeurs
```

### Infrastructure

```text
Hebergement   : VPS unique au lancement (Hetzner, OVH, ou Scaleway region la plus proche)
Conteneurs    : Docker Compose en v0, pas de Kubernetes
Reverse proxy : Caddy (TLS automatique) ou Nginx
CI/CD         : GitHub Actions
Backups       : pg_dump quotidien chiffre vers S3, restore teste mensuellement
Monitoring    : Sentry pour erreurs, OpenTelemetry + Grafana Cloud pour metriques (free tier)
Logs          : stdout structure JSON, agregation via Grafana Loki ou solution managee
```

Pourquoi pas Kubernetes : un seul VPS bien configure tient la v0 et peut viser environ 1000 courses/jour. La complexite K8s est prematuree.

### Tiers

```text
Cartographie : Google Maps Platform (Distance Matrix, Directions, Geocoding)
SMS / OTP    : Twilio ou un fournisseur local Senegal si moins cher
Mobile money : Wave API en priorite, Orange Money en seconde phase
Email        : Resend ou Postmark
PDF          : pdfkit ou puppeteer pour les factures B2B
```

## Partie 2 - Structure du Code

```text
vroom-backend/
+-- src/
|   +-- modules/
|   |   +-- identity/          # users, profils, auth
|   |   |   +-- identity.module.ts
|   |   |   +-- identity.controller.ts
|   |   |   +-- identity.service.ts
|   |   |   +-- dto/
|   |   |   +-- entities/
|   |   |   `-- identity.spec.ts
|   |   +-- supply/            # drivers, vehicles, assignments
|   |   +-- booking/           # ride_requests, quotes, bookings
|   |   +-- trip/              # trips, locations, fares
|   |   +-- money/             # pricing, payments, ledger, earnings, payouts
|   |   +-- compliance/        # documents, verifications, audit
|   |   +-- safety/            # incidents, support, cancellations
|   |   `-- operations/        # admin endpoints, reporting
|   +-- shared/
|   |   +-- audit/             # AuditEvent service utilise par tous les modules
|   |   +-- ledger/            # LedgerEntry service, append-only
|   |   +-- events/            # outbox pattern, dispatch d'evenements internes
|   |   +-- auth/              # guards, decorators, JWT strategy
|   |   +-- errors/            # exceptions metier, mapping HTTP
|   |   +-- pagination/
|   |   `-- validation/
|   +-- infra/
|   |   +-- prisma/            # client, transactions
|   |   +-- storage/           # S3 client
|   |   +-- maps/              # wrapper Google Maps
|   |   +-- sms/               # wrapper Twilio
|   |   +-- payments/          # wrappers Wave, Orange Money
|   |   `-- notifications/     # push, email
|   +-- config/                # config typee, env, secrets
|   +-- main.ts
|   `-- app.module.ts
+-- prisma/
|   +-- schema.prisma
|   `-- migrations/
+-- test/
|   `-- e2e/
+-- docker/
|   +-- Dockerfile
|   `-- docker-compose.yml
+-- .env.example
+-- package.json
`-- README.md
```

### Regles de structure

```text
R1 - Aucun module ne depend directement d'un autre module. La communication entre modules passe par les services exposes ou par evenements.
R2 - Le dossier shared/ contient ce qui est utilise par >=2 modules ET qui ne contient pas de logique metier specifique a un module.
R3 - Le dossier infra/ contient les wrappers de tiers. Aucun module ne consomme un SDK tiers directement, toujours via un wrapper de infra/.
R4 - Chaque module a son propre fichier *.spec.ts pour les tests unitaires et un dossier test/e2e/<module> pour les tests d'integration.
R5 - Les DTOs sont definis avec Zod et derives en types TypeScript. Pas de classes DTO manuelles.
```

## Partie 3 - Schema de base de donnees

Le schema ci-dessous est le minimum NOW. Les colonnes `created_at`, `updated_at`, `created_by`, `updated_by` sont implicites sur toutes les tables sauf `ledger_entries` et `audit_events` qui n'ont que `created_at` (immuables).

### Identity

```sql
users (
  id              uuid PRIMARY KEY,
  phone           text UNIQUE NOT NULL,
  email           text UNIQUE,
  password_hash   text,
  type            user_type NOT NULL,  -- enum: rider, driver, admin, operator
  status          user_status NOT NULL DEFAULT 'active',
  created_at, updated_at
)

rider_profiles (
  id              uuid PRIMARY KEY,
  user_id         uuid UNIQUE REFERENCES users(id),
  full_name       text NOT NULL,
  preferred_lang  text DEFAULT 'fr',
  created_at, updated_at
)

driver_profiles (
  id              uuid PRIMARY KEY,
  user_id         uuid UNIQUE REFERENCES users(id),
  full_name       text NOT NULL,
  date_of_birth   date,
  status          driver_status NOT NULL DEFAULT 'drafted',
    -- enum: drafted, pending_documents, pending_review, approved, active, suspended, blocked
  approved_at     timestamptz,
  approved_by     uuid REFERENCES users(id),
  fleet_label     text,  -- v0 : champ texte libre, pas d'entite FleetPartner
  created_at, updated_at
)

admin_users (
  id              uuid PRIMARY KEY,
  user_id         uuid UNIQUE REFERENCES users(id),
  permissions     text[] NOT NULL DEFAULT '{}',  -- ex: ['compliance:approve', 'pricing:edit']
  created_at, updated_at
)
```

### Supply

```sql
vehicles (
  id              uuid PRIMARY KEY,
  plate           text UNIQUE NOT NULL,
  make            text,
  model           text,
  year            int,
  color           text,
  status          vehicle_status NOT NULL DEFAULT 'registered',
    -- enum: registered, pending_documents, approved, assigned, inactive, banned
  owner_label     text,  -- v0 : champ texte libre, pas d'entite VehicleOwner
  created_at, updated_at
)

vehicle_assignments (
  id              uuid PRIMARY KEY,
  vehicle_id      uuid REFERENCES vehicles(id),
  driver_id       uuid REFERENCES driver_profiles(id),
  active          boolean NOT NULL DEFAULT true,
  started_at      timestamptz NOT NULL,
  ended_at        timestamptz,
  created_at, updated_at
)

-- Index partiels a creer via migration SQL manuelle.
-- Un Driver ne peut pas avoir deux Vehicle actifs.
CREATE UNIQUE INDEX uniq_active_assignment_driver
  ON vehicle_assignments(driver_id)
  WHERE active = true;

-- Un Vehicle ne peut pas etre affecte a deux Driver actifs.
CREATE UNIQUE INDEX uniq_active_assignment_vehicle
  ON vehicle_assignments(vehicle_id)
  WHERE active = true;

driver_availability (
  driver_id       uuid PRIMARY KEY REFERENCES driver_profiles(id),
  online          boolean NOT NULL DEFAULT false,
  last_lat        numeric(9,6),
  last_lng        numeric(9,6),
  last_seen_at    timestamptz,
  updated_at
)
```

### Demand

```sql
ride_requests (
  id              uuid PRIMARY KEY,
  rider_id        uuid REFERENCES rider_profiles(id),
  pickup_lat      numeric(9,6) NOT NULL,
  pickup_lng      numeric(9,6) NOT NULL,
  pickup_label    text,
  dropoff_lat     numeric(9,6) NOT NULL,
  dropoff_lng     numeric(9,6) NOT NULL,
  dropoff_label   text,
  payment_mode    payment_mode NOT NULL,  -- enum: cash, mobile_money, b2b_invoice
  created_at, updated_at
)

quotes (
  id                  uuid PRIMARY KEY,
  ride_request_id     uuid REFERENCES ride_requests(id),
  pricing_policy_id   uuid NOT NULL,
  pricing_version     int NOT NULL,
  estimated_distance_m int NOT NULL,
  estimated_duration_s int NOT NULL,
  amount_xof          int NOT NULL,  -- montant en FCFA, entier, jamais en float
  expires_at          timestamptz NOT NULL,
  created_at,
  FOREIGN KEY (pricing_policy_id, pricing_version)
    REFERENCES pricing_policies(id, version)
)

bookings (
  id              uuid PRIMARY KEY,
  quote_id        uuid UNIQUE REFERENCES quotes(id),
  rider_id        uuid REFERENCES rider_profiles(id),
  driver_id       uuid REFERENCES driver_profiles(id),
  vehicle_id      uuid REFERENCES vehicles(id),
  status          booking_status NOT NULL DEFAULT 'requested',
    -- enum: requested, quoted, accepted, driver_assigned, driver_arriving,
    --       in_progress, completed, cancelled, disputed
  cancel_reason   text,
  cancel_actor    cancel_actor,  -- enum: rider, driver, admin, system
  cancelled_at    timestamptz,
  created_at, updated_at
)
```

### Trip

```sql
trips (
  id                  uuid PRIMARY KEY,
  booking_id          uuid UNIQUE REFERENCES bookings(id),
  started_at          timestamptz,
  completed_at        timestamptz,
  actual_distance_m   int,
  actual_duration_s   int,
  created_at, updated_at
)

trip_locations (
  id              bigserial PRIMARY KEY,
  trip_id         uuid REFERENCES trips(id),
  lat             numeric(9,6) NOT NULL,
  lng             numeric(9,6) NOT NULL,
  recorded_at     timestamptz NOT NULL
)
-- Index : (trip_id, recorded_at)
-- Politique de retention : 90 jours en chaud, archive S3 ensuite

fares (
  id                  uuid PRIMARY KEY,
  trip_id             uuid UNIQUE REFERENCES trips(id),
  pricing_policy_id   uuid NOT NULL,
  pricing_version     int NOT NULL,
  base_xof            int NOT NULL,
  distance_xof        int NOT NULL,
  duration_xof        int NOT NULL,
  surge_multiplier    numeric(3,2) DEFAULT 1.00,
  total_xof           int NOT NULL,
  finalized_at        timestamptz NOT NULL,
  created_at,
  FOREIGN KEY (pricing_policy_id, pricing_version)
    REFERENCES pricing_policies(id, version)
)
```

### Money

```sql
pricing_policies (
  id              uuid NOT NULL,
  version         int NOT NULL,
  name            text NOT NULL,
  scope           text NOT NULL,  -- ex: 'dakar_standard', 'dakar_airport'
  config          jsonb NOT NULL,
    -- ex: {base: 1000, per_km: 300, per_min: 100, min_fare: 1500, currency: 'XOF'}
  active          boolean NOT NULL DEFAULT true,
  effective_from  timestamptz NOT NULL,
  effective_until timestamptz,
  created_at,
  created_by      uuid REFERENCES users(id),
  PRIMARY KEY (id, version)
)
-- Aucun UPDATE autorise sur (id, version) existant. Toute modification cree (id, version+1).

payments (
  id              uuid PRIMARY KEY,
  booking_id      uuid REFERENCES bookings(id),
  mode            payment_mode NOT NULL,
  amount_xof      int NOT NULL,
  status          payment_status NOT NULL DEFAULT 'pending',
    -- enum: pending, cash_expected, mobile_money_pending, paid, failed, refunded, partially_refunded
  provider_ref    text,  -- ref Wave / Orange Money
  paid_at         timestamptz,
  created_at, updated_at
)

ledger_entries (
  id              bigserial PRIMARY KEY,
  account_type    ledger_account NOT NULL,
    -- enum: rider, driver, platform, fleet (futur), reserve_disputes
  account_id      uuid NOT NULL,
  direction       ledger_direction NOT NULL,  -- enum: debit, credit
  amount_xof      int NOT NULL CHECK (amount_xof > 0),
  ref_type        text NOT NULL,
    -- ex: 'fare', 'access_plan_charge', 'platform_fee', 'refund', 'correction'
  ref_id          uuid NOT NULL,
  description     text,
  created_at      timestamptz NOT NULL DEFAULT now()
)
-- AUCUN UPDATE, AUCUN DELETE. Trigger SQL pour bloquer.

driver_earnings (
  id              uuid PRIMARY KEY,
  driver_id       uuid REFERENCES driver_profiles(id),
  trip_id         uuid UNIQUE REFERENCES trips(id),
  fare_xof        int NOT NULL,
  platform_deduction_xof int NOT NULL DEFAULT 0,
  net_xof         int NOT NULL,
  computed_at     timestamptz NOT NULL,
  created_at
)

access_plans (
  id              uuid PRIMARY KEY,
  driver_id       uuid REFERENCES driver_profiles(id),
  plan_type       text NOT NULL,  -- ex: 'weekly_unlimited', 'monthly_unlimited'
  amount_xof      int NOT NULL,
  starts_at       timestamptz NOT NULL,
  expires_at      timestamptz NOT NULL,
  status          text NOT NULL,  -- enum: pending_payment, active, expired, cancelled
  payment_id      uuid REFERENCES payments(id),
  created_at, updated_at
)
-- Invariant applicatif : un Driver ne peut pas etre 'active' s'il n'a pas d'access_plan en status='active' ET expires_at > now()

payouts (
  id              uuid PRIMARY KEY,
  beneficiary_type text NOT NULL,  -- enum: driver, fleet (futur)
  beneficiary_id  uuid NOT NULL,
  amount_xof      int NOT NULL,
  mode            text NOT NULL,  -- ex: 'wave', 'orange_money'
  destination     text NOT NULL,  -- numero de compte
  status          text NOT NULL,  -- enum: requested, processing, completed, failed
  requested_at    timestamptz NOT NULL,
  completed_at    timestamptz,
  provider_ref    text,
  created_at, updated_at
)
```

### Compliance

```sql
compliance_documents (
  id              uuid PRIMARY KEY,
  owner_type      text NOT NULL,  -- enum: driver, vehicle
  owner_id        uuid NOT NULL,
  doc_type        text NOT NULL,
    -- ex: 'driver_license', 'national_id', 'vehicle_registration',
    --     'vehicle_insurance', 'transport_permit'
  file_url        text NOT NULL,  -- S3 URL signee
  status          doc_status NOT NULL DEFAULT 'submitted',
    -- enum: submitted, under_review, approved, rejected, expired
  expires_at      date,
  reviewed_by     uuid REFERENCES users(id),
  reviewed_at     timestamptz,
  rejection_reason text,
  created_at, updated_at
)

audit_events (
  id              bigserial PRIMARY KEY,
  type            text NOT NULL,
    -- ex: 'compliance.document.approved', 'pricing.policy.updated',
    --     'driver.suspended', 'payout.requested'
  actor_user_id   uuid REFERENCES users(id),
  target_type     text,
  target_id       uuid,
  payload         jsonb,
  ip              inet,
  user_agent      text,
  created_at      timestamptz NOT NULL DEFAULT now()
)
-- AUCUN UPDATE, AUCUN DELETE.
```

### Safety

```sql
incidents (
  id              uuid PRIMARY KEY,
  category        text NOT NULL,
    -- ex: 'safety_critical', 'payment_dispute', 'driver_misconduct',
    --     'vehicle_issue', 'route_problem'
  severity        int NOT NULL CHECK (severity BETWEEN 1 AND 5),
  status          incident_status NOT NULL DEFAULT 'opened',
    -- enum: opened, triaged, under_review, escalated, resolved, closed
  reporter_user_id uuid REFERENCES users(id),
  booking_id      uuid REFERENCES bookings(id),
  driver_id       uuid REFERENCES driver_profiles(id),
  vehicle_id      uuid REFERENCES vehicles(id),
  description     text NOT NULL,
  resolution      text,
  effects         jsonb,
    -- ex: {driver_suspended: true, vehicle_blocked: false, payout_held: true}
  opened_at       timestamptz NOT NULL DEFAULT now(),
  resolved_at     timestamptz,
  created_at, updated_at
)

cancellations (
  id              uuid PRIMARY KEY,
  booking_id      uuid UNIQUE REFERENCES bookings(id),
  actor           cancel_actor NOT NULL,
  actor_user_id   uuid REFERENCES users(id),
  reason          text NOT NULL,
  occurred_at     timestamptz NOT NULL,
  created_at
)
```

### Outbox d'evenements

```sql
event_outbox (
  id              bigserial PRIMARY KEY,
  type            text NOT NULL,
  payload         jsonb NOT NULL,
  occurred_at     timestamptz NOT NULL,
  processed_at    timestamptz,
  attempts        int NOT NULL DEFAULT 0,
  last_error      text
)
-- Pattern : ecrire l'evenement dans la meme transaction que le changement metier.
-- Un worker (poll toutes les 2s) lit les evenements non processed et les dispatch.
```

### Index essentiels

```sql
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_driver_profiles_status ON driver_profiles(status);
CREATE INDEX idx_vehicles_status ON vehicles(status);
CREATE INDEX idx_driver_availability_online ON driver_availability(online) WHERE online = true;
CREATE INDEX idx_bookings_status ON bookings(status);
CREATE INDEX idx_bookings_driver_status ON bookings(driver_id, status);
CREATE INDEX idx_bookings_rider_created ON bookings(rider_id, created_at DESC);
CREATE INDEX idx_trips_booking ON trips(booking_id);
CREATE INDEX idx_trip_locations_trip_time ON trip_locations(trip_id, recorded_at);
CREATE INDEX idx_ledger_account ON ledger_entries(account_type, account_id, created_at);
CREATE INDEX idx_ledger_ref ON ledger_entries(ref_type, ref_id);
CREATE INDEX idx_documents_owner ON compliance_documents(owner_type, owner_id);
CREATE INDEX idx_documents_expires ON compliance_documents(expires_at) WHERE status = 'approved';
CREATE INDEX idx_audit_target ON audit_events(target_type, target_id, created_at);
CREATE INDEX idx_audit_actor ON audit_events(actor_user_id, created_at);
CREATE INDEX idx_outbox_pending ON event_outbox(occurred_at) WHERE processed_at IS NULL;
```

### Triggers d'invariants

```sql
-- Empeche modification du ledger
CREATE OR REPLACE FUNCTION block_ledger_modification() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ledger_entries are append-only';
END; $$ LANGUAGE plpgsql;

CREATE TRIGGER ledger_no_update BEFORE UPDATE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION block_ledger_modification();
CREATE TRIGGER ledger_no_delete BEFORE DELETE ON ledger_entries
  FOR EACH ROW EXECUTE FUNCTION block_ledger_modification();

-- Idem pour audit_events
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION block_ledger_modification();
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION block_ledger_modification();
```

## Partie 4 - APIs

Toutes les routes sont prefixees `/api/v1`. Format JSON. Auth Bearer JWT sauf endpoints publics nommes.

### Conventions

```text
- Tous les ids sont des UUID v4 strings.
- Tous les montants sont en entiers FCFA (XOF). Jamais de float.
- Toutes les dates en ISO 8601 UTC.
- Pagination : ?cursor=<last_id>&limit=20 (cursor-based, pas d'offset).
- Erreurs : { error: { code: 'STRING_CODE', message: 'human readable', details: {} } }
- Codes HTTP : 200, 201, 204, 400, 401, 403, 404, 409, 422, 429, 500.
```

### Auth

```text
POST /auth/request-otp
  Body: { phone }
  Response: 204
  Effet: envoi SMS avec OTP 6 chiffres, valide 5 min, max 3 tentatives.

POST /auth/verify-otp
  Body: { phone, otp }
  Response: { access_token, refresh_token, user: { id, type } }
  Effet: cree user si inexistant (rider par defaut), retourne tokens.

POST /auth/refresh
  Body: { refresh_token }
  Response: { access_token, refresh_token }

POST /auth/logout
  Header: Authorization
  Response: 204
  Effet: revoque refresh_token.
```

### Rider API

```text
POST /rider/ride-requests
  Body: { pickup: {lat, lng, label}, dropoff: {lat, lng, label}, payment_mode }
  Response: 201 { ride_request_id, quote: { id, amount_xof, expires_at, ... } }

GET /rider/quotes/:id
  Response: 200 { id, amount_xof, expires_at, pricing_policy: { id, version, name } }

POST /rider/bookings
  Body: { quote_id }
  Response: 201 { booking_id, status: 'accepted' }
  Effet: cree booking, declenche dispatch.

GET /rider/bookings/:id
  Response: 200 { booking complet avec driver et vehicle si assigne }

POST /rider/bookings/:id/cancel
  Body: { reason }
  Response: 200 { booking_id, status: 'cancelled' }

GET /rider/bookings?cursor=&limit=
  Response: 200 { items: [...], next_cursor }

GET /rider/trips/:id
  Response: 200 { trip avec fare si finalisee }

POST /rider/incidents
  Body: { booking_id?, category, description }
  Response: 201 { incident_id, status: 'opened' }
```

### Driver API

```text
POST /driver/documents
  Body: multipart { doc_type, file }
  Response: 201 { document_id, status: 'submitted' }

GET /driver/me
  Response: 200 { profile, vehicle assigne, access_plan actif, status }

POST /driver/availability
  Body: { online: bool, lat?, lng? }
  Response: 200 { online, last_seen_at }
  Note : 401 si access_plan expire.

GET /driver/offers
  Response: 200 { items: [{ booking_id, pickup, dropoff, fare_estimate_xof, expires_in_s }] }
  Note : long-poll ou WebSocket en NEXT, polling 5s en NOW.

POST /driver/offers/:booking_id/accept
  Response: 200 { booking_id, status: 'driver_assigned' }
  Erreurs : 409 si booking deja assigne, 410 si expire.

POST /driver/bookings/:id/arrived
  Response: 200 { booking_id, status: 'driver_arriving' }

POST /driver/trips/:id/start
  Body: { lat, lng }
  Response: 200 { trip_id, started_at }

POST /driver/trips/:id/locations
  Body: { lat, lng, recorded_at }
  Response: 204
  Note : le driver app envoie un point toutes les 5-10s pendant la course.

POST /driver/trips/:id/complete
  Body: { lat, lng, actual_distance_m, actual_duration_s }
  Response: 200 { trip_id, fare: {...}, earning: {...} }
  Effet: finalise fare, cree ledger_entries, cree driver_earning.

GET /driver/earnings?from=&to=
  Response: 200 { items, total_xof, period }

GET /driver/access-plan
  Response: 200 { current: {...}, history: [...] }

POST /driver/access-plan/renew
  Body: { plan_type }
  Response: 201 { access_plan_id, payment: { provider_url } }
```

### Admin API

```text
GET /admin/verifications?status=&owner_type=
  Response: 200 { items: [{ document_id, owner, doc_type, status, file_url }] }

POST /admin/verifications/:doc_id/approve
  Response: 200 { document_id, status: 'approved' }
  Effet: AuditEvent, evaluation status driver/vehicle.

POST /admin/verifications/:doc_id/reject
  Body: { reason }
  Response: 200 { document_id, status: 'rejected' }

GET /admin/drivers?status=&q=&cursor=
GET /admin/drivers/:id
POST /admin/drivers/:id/suspend
  Body: { reason }
POST /admin/drivers/:id/unblock
  Body: { reason }

GET /admin/vehicles?status=&q=
POST /admin/vehicles/:id/ban
  Body: { reason }

GET /admin/bookings?status=&from=&to=
GET /admin/bookings/:id

GET /admin/payments?status=&from=&to=
GET /admin/ledger?account_type=&account_id=&from=&to=

GET /admin/pricing-policies
POST /admin/pricing-policies
  Body: { name, scope, config, effective_from }
  Response: 201 { id, version: 1 }
POST /admin/pricing-policies/:id/new-version
  Body: { config, effective_from }
  Response: 201 { id, version: N+1 }

GET /admin/incidents?status=&severity=
POST /admin/incidents/:id/triage
POST /admin/incidents/:id/resolve
  Body: { resolution, effects: { driver_suspended?, vehicle_blocked?, payout_held? } }

GET /admin/audit-events?actor=&target=&from=&to=

POST /admin/payouts
  Body: { beneficiary_type, beneficiary_id, amount_xof, mode, destination }
GET /admin/payouts?status=
```

### Webhooks entrants

```text
POST /webhooks/wave
POST /webhooks/orange-money
  Effet: maj statut payment, idempotent par provider_ref.
  Securite : signature HMAC verifiee.
```

## Partie 5 - Authentification et autorisation

```text
- Tokens JWT signes (HS256 acceptable en v0, RS256 pour multi-services plus tard).
- Access token : 15 min. Refresh token : 30 jours, stocke en DB hashe.
- Permissions admin granulaires : tableau de strings sur admin_users.permissions.
  Exemples : 'compliance:approve', 'compliance:reject', 'driver:suspend',
             'pricing:edit', 'payout:create', 'audit:read'.
- Guards NestJS lisent les permissions et verifient avant execution.
- Rate limiting : 60 requetes/min par user, 10 OTP/h par phone, 100 requetes/min par IP non authentifiee.
```

## Partie 6 - Dispatch v0

```text
Algorithme NOW (volontairement simple) :

1. Quand un Booking passe en accepted, declencher dispatch.
2. Selectionner les drivers eligibles :
   - status = 'active'
   - online = true
   - access_plan actif et non expire
   - aucun booking en cours (driver_assigned, driver_arriving, in_progress)
   - distance < 5km du pickup (Postgres earthdistance ou calcul Haversine SQL)
3. Trier par distance croissante, prendre les 3 plus proches.
4. Notifier le premier (push). Attendre 15s.
5. S'il accepte, booking -> driver_assigned. Sinon, notifier le suivant.
6. Si aucun n'accepte apres les 3, marquer le booking en cancelled (system) avec raison 'no_driver_available'.
```

Ce que ce dispatch ne fait pas en v0 : surge pricing dynamique, optimisation multi-courses, prediction de demande, chaining. Ces choses sont LATER.

## Partie 7 - Outbox et evenements internes

```text
Pattern :
  1. Une transaction metier (ex: trip completed) fait son INSERT/UPDATE
     ET ecrit une ligne dans event_outbox dans la meme transaction.
  2. Un worker (NestJS scheduler, toutes les 2s) lit les lignes processed_at IS NULL,
     les dispatch aux handlers internes (compute earning, notify, etc.),
     marque processed_at = now() ou incremente attempts + last_error en cas d'echec.
  3. Apres 10 echecs, l'evenement est mis en quarantaine (statut, alerte).

Evenements minimaux NOW :
  - DriverApproved
  - VehicleApproved
  - BookingAccepted
  - DriverAssigned
  - TripStarted
  - TripCompleted
  - PaymentReceived
  - AccessPlanCharged
  - LedgerEntryCreated
  - IncidentOpened
  - DriverSuspended
```

## Partie 8 - Tests

```text
Pyramide cible :
  - Unitaires (Vitest) : 70% de la couverture, focalisent sur les services et la logique pure.
  - Integration (NestJS testing module + Postgres test container) : 25%, valident les flux par module.
  - E2E (Supertest + serveur reel + DB de test) : 5%, valident les parcours critiques bout-en-bout.

Parcours E2E obligatoires NOW :
  - Onboarding driver : creation -> documents -> approbation -> access plan -> online.
  - Course complete : ride request -> quote -> booking -> assignment -> trip -> fare -> ledger.
  - Annulation : par rider, par driver, par admin (avec verification AuditEvent).
  - Refus de course pour driver sans access plan actif.
  - Paiement Wave avec webhook (en mode mock).
```

## Partie 9 - Deploiement

```text
Environnements :
  - dev (local Docker Compose)
  - staging (VPS dedie petit, donnees synthetiques)
  - prod (VPS dedie, backups quotidiens, restore teste)

Pipeline CI/CD (GitHub Actions) :
  1. push sur main
  2. lint + typecheck
  3. tests unitaires
  4. tests integration (avec Postgres en service GitHub Actions)
  5. build Docker image, push GHCR
  6. deploy staging automatique
  7. tests smoke staging
  8. deploy prod manuel (approbation requise)

Migrations Prisma :
  - executees au demarrage du conteneur en dev
  - executees comme step CI/CD separe en staging et prod, avant le rollout des nouveaux conteneurs
  - rollback : prevoir une migration de rollback explicite pour chaque migration risquee
```

## Partie 10 - Observabilite

```text
Logs :
  - Format JSON sur stdout, niveau info en prod, debug en staging.
  - Champs obligatoires : timestamp, level, request_id, user_id?, module, message.
  - Aucune donnee sensible loggee : pas de mot de passe, pas de token, pas de OTP, pas de numero de telephone complet (4 derniers chiffres OK).

Traces :
  - OpenTelemetry instrumentation NestJS + Prisma.
  - Export vers Grafana Cloud Tempo ou Honeycomb.

Metriques (NOW) :
  - http_requests_total{route, status}
  - http_request_duration_seconds (histogramme)
  - bookings_created_total
  - bookings_completed_total
  - bookings_cancelled_total{actor}
  - dispatch_offers_sent_total
  - dispatch_no_driver_total
  - drivers_online (gauge)
  - access_plans_active (gauge)
  - payments_failed_total{provider}
  - ledger_entries_total

Alertes :
  - taux d'erreur 5xx > 1% sur 5 min
  - p95 latence API > 2s sur 5 min
  - taux de bookings cancelled (system) > 10% sur 15 min
  - drivers_online < 5 sur les heures actives
  - payments_failed > 5 sur 5 min pour un provider
  - ledger inconsistency check (job hebdomadaire) detecte un ecart
```

## Partie 11 - Securite minimale NOW

```text
- TLS partout, HSTS active.
- Tous les secrets en variables d'environnement, jamais en code, jamais commits.
- Postgres : connexions TLS, user applicatif sans privileges DDL en prod.
- S3 : bucket prive, URLs signees a duree limitee pour les documents chauffeurs.
- CORS : whitelist des domaines connus uniquement.
- CSRF : pas de cookies de session pour l'API mobile, donc non applicable. Sur le dashboard admin, tokens CSRF si auth par cookie.
- Headers : helmet par defaut.
- Audit : toute action admin produit AuditEvent (regle dure).
- Backups chiffres, cle de chiffrement separee de la DB.
- 2FA admin obligatoire (TOTP) avant la prod.
- Politique de retention : trip_locations 90j chaud, archive 1 an. audit_events et ledger_entries jamais supprimes.
```

## Partie 12 - Plan de demarrage

Sequence de construction recommandee, par ordre :

```text
S1 : Skeleton backend (NestJS + Prisma + auth phone OTP).
S2 : Module identity complet (users, profils, admin_users, permissions).
S3 : Module compliance (documents, verifications, AuditEvent).
S4 : Module supply (drivers, vehicles, assignments, availability).
S5 : Module money cote pricing (PricingPolicy versionnee, fares).
S6 : Module money cote ledger (LedgerEntry, triggers append-only).
S7 : Module booking (ride_requests, quotes, bookings, dispatch v0).
S8 : Module trip (locations, fares finalisees, earnings).
S9 : Module money cote access_plan + payments (integration Wave).
S10 : Module safety (incidents, cancellations, effets).
S11 : Driver app React Native (auth, documents, online, offers, trip).
S12 : Dashboard admin Retool/Metabase (verifications, users, ledger, audit).
S13 : Tests E2E des parcours critiques.
S14 : Deploiement staging, smoke tests.
S15 : Soft launch avec un nombre tres limite de drivers controles.
```

Chaque etape produit un increment livrable et testable. Aucune etape ne peut etre sautee sans casser une dependance.

## Regle Finale

Cette spec est un contrat. Elle precise jusqu'au schema SQL et aux signatures d'API parce que c'est ce qui rend une equipe (humaine ou IA) capable de produire du code sans inventer.

Si une feature a coder n'apparait pas ici, elle n'est pas codable. Soit elle est ajoutee (avec invariants, schema, route, tests) dans une mise a jour de cette spec, soit elle est differee.

Coder hors spec, c'est creer une dette technique sans contrepartie. C'est exactement ce que la discipline du document precedent visait a empecher.
