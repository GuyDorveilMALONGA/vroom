# Vroom - Session

## Projet

Vroom est une plateforme locale d'orchestration de mobilite a Dakar.

## Etat courant

Le projet contient une base documentaire complete dans `docs/` et une memoire Doryx dans `.claude/doryx/`.

## Cap

Construire une plateforme solide, pas une app de courses opportuniste.

## Stack cible v0

- Backend : NestJS, TypeScript strict, Prisma, PostgreSQL
- Mobile v0 : React Native Driver app
- Admin v0 : Retool/Metabase via Admin API
- Infra : Docker Compose, VPS, Caddy/Nginx

## Regles a garder en tete

- Pas de revenu principal base sur dette cash Driver.
- Ledger append-only.
- Pricing versionne.
- AuditEvent garanti.
- Monolithe modulaire v0.
- Postgres source unique v0.

