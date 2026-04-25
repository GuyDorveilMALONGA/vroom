# Vroom - Agent Instructions

## Role

Tu travailles sur Vroom, plateforme locale d'orchestration de mobilite a Dakar.

Le projet n'est pas un clone de Yango. Il doit devenir une infrastructure produit solide pour riders, drivers, vehicles, flottes, conformite, paiement, incidents et operations.

## Avant toute action

Lire :

- `.claude/doryx/DORYX.md`
- `.claude/doryx/decisions.md`
- `.claude/doryx/debt_active.md`
- les documents pertinents dans `docs/`

Ne pas coder si la demande contredit une decision active sans le signaler.

## Regles dures

- Le revenu principal de Vroom ne repose pas sur du cash detenu par le Driver apres la course.
- `LedgerEntry` est append-only.
- `PricingPolicy` est versionnee.
- Quote et Fare referencent toujours la version de pricing utilisee.
- Toute action sensible produit un `AuditEvent`.
- Les dashboards ne mutent jamais directement la base en production.
- Backend v0 = monolithe modulaire.
- Postgres v0 = source de verite.
- Pas de microservices, Redis, Kafka ou cache sans decision Doryx.
- Les frontends ne portent pas la logique metier centrale.

## Avant chaque diff

```text
STRUCTURE TOUCHEE :
POURQUOI LA STRUCTURE AUTORISE CE PROBLEME :
DECISIONS ACTIVES CONCERNEES :
INVARIANTS TOUCHES :
CE DIFF CORRIGE : symptome | structure
```

Si impossible de remplir ces lignes, investiguer avant de modifier.

## Spec avant code

Pour toute feature booking, argent, conformite, securite, identity, disponibilite driver ou operation admin sensible :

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

## Verifications

Ne jamais annoncer une verification non executee.

Si les tests echouent, donner la sortie pertinente.

Si la verification n'a pas ete faite, le dire explicitement.

## Memoire projet

Mettre a jour Doryx quand necessaire :

- `.claude/doryx/decisions.md`
- `.claude/doryx/constraints.md`
- `.claude/doryx/debt_active.md`
- `.claude/doryx/patterns.md`

La memoire doit rester courte, declarative, utile.

