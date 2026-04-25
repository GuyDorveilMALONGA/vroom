# Doryx Index - Vroom

> Charger avant toute action de code.

## Memoire architecturale

- [Architecture](architecture.md) - stack, modules, frontends, backend v0
- [Decisions](decisions.md) - decisions actives a respecter
- [Constraints](constraints.md) - contraintes produit, terrain, tech et execution
- [Dette active](debt_active.md) - lire au demarrage de chaque session
- [Dette archivee](debt_archive.md) - dettes resolues ou differees
- [Patterns](patterns.md) - patterns valides pour code et workflow

## Documents produit

- `docs/01-domain-model.md`
- `docs/02-business-model.md`
- `docs/03-product-architecture.md`
- `docs/04-discipline-execution.md`
- `docs/05-spec-tech-v0.md`

## Regle de session

Lire `debt_active.md` au demarrage de chaque session avant toute action de code.

Verifier `decisions.md` avant toute decision architecturale.

## Regles absolues

- IMPORTANT: Pas de revenu principal base sur une dette cash illimitee du Driver.
- IMPORTANT: LedgerEntry append-only.
- IMPORTANT: PricingPolicy versionnee.
- IMPORTANT: AuditEvent obligatoire pour action sensible.
- IMPORTANT: Retool/Metabase ne mutent pas la base en production.
- IMPORTANT: Backend v0 = monolithe modulaire.
- IMPORTANT: Postgres v0 = source unique de verite.

## Skills disponibles

- `brainstorming`
- `writing-plans`
- `test-driven-development`
- `systematic-debugging`
- `verification-before-completion`
- `subagent-driven-development`
- `dispatching-parallel-agents`
- `requesting-code-review`
- `receiving-code-review`
- `finishing-a-development-branch`

