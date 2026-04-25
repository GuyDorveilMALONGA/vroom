# Vroom - Decisions Actives

## 2026-04-25 - Backend v0 en monolithe modulaire

Le backend v0 est un seul service NestJS organise par modules de domaine. Pas de microservices avant un signal de scaling reel. Les modules communiquent in-process et les evenements passent par une table outbox.

## 2026-04-25 - Postgres comme source unique v0

PostgreSQL 16 est la base operationnelle unique au lancement. Pas de Redis, Kafka, Elasticsearch ou cache tant qu'une decision explicite ne l'active pas.

## 2026-04-25 - Ledger append-only des le jour 1

Toute operation financiere cree une LedgerEntry immuable. Une correction se fait par entree inverse, jamais par update/delete.

## 2026-04-25 - PricingPolicy versionnee

Toute regle de prix est versionnee. Quote et Fare referencent toujours `(pricing_policy_id, pricing_version)`.

## 2026-04-25 - AccessPlan avant PlatformFee cash

Le revenu principal de Vroom ne doit pas dependre d'une dette cash post-course detenue par le Driver. AccessPlan, credits prepayes, B2BContract ou encaissement direct par Vroom sont prioritaires.

## 2026-04-25 - Dashboard admin via API

Retool/Metabase peuvent servir d'interface admin v0, mais aucune mutation directe en DB n'est autorisee en production. Les mutations passent par Admin API pour garantir invariants et AuditEvent.

