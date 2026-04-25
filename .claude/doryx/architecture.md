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

## Sources

Voir `docs/03-product-architecture.md` et `docs/05-spec-tech-v0.md`.

