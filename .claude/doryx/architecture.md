# Vroom - Architecture

## Architecture cible

Vroom est une plateforme locale de mobilite structuree autour du domaine.

Modules cible :

- Identity
- Supply
- Booking
- Trip
- Money
- Compliance
- Safety
- Operations

## Architecture v0

Decision active : monolithe modulaire.

```text
backend/
+-- src/modules/identity
+-- src/modules/supply
+-- src/modules/booking
+-- src/modules/trip
+-- src/modules/money
+-- src/modules/compliance
+-- src/modules/safety
+-- src/modules/operations
+-- src/shared
`-- src/infra
```

## Stack v0

- Backend : Node.js 20, TypeScript strict, NestJS
- ORM : Prisma
- DB : PostgreSQL 16
- Validation : Zod
- Tests : Vitest, Supertest
- Mobile v0 : React Native Driver app
- Admin v0 : Retool/Metabase via Admin API
- Infra v0 : Docker Compose, VPS, Caddy ou Nginx

## Regles d'architecture

- Les frontends consomment des capacites metier, ils ne portent pas la logique centrale.
- Les wrappers tiers vivent dans `infra/`.
- Les regles metier vivent dans les modules domaine.
- Les actions sensibles passent par une transaction qui ecrit aussi AuditEvent.
- Les evenements internes passent d'abord par une table outbox.
- Pas de cache ou broker tant que Postgres suffit.

## Identity/Auth v0

Le module Identity porte l'auth phone-first, les profils user de base et les tokens. L'envoi SMS est isole dans `infra/sms` afin de permettre un mock local puis un provider Senegal sans changer le domaine.

Les refresh tokens suivent un pattern selector/secret :

```text
client token: rt_<token_id>.<secret_random_256bits>
db lookup:    token_id
db verify:    argon2id(secret_random) == secret_hash
```

Ce pattern evite le scan de tokens par user et garde le secret non stocke. La rotation est atomique via une revoke conditionnelle, afin qu'un token deja utilise ne puisse pas produire deux nouveaux refresh tokens en cas de requetes concurrentes.

## Sources

Voir `docs/03-product-architecture.md` et `docs/05-spec-tech-v0.md`.

