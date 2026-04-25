---
description: "Superviser une execution Vroom de brief a verification"
---

# /supervise <tache> | /supervise --with-brief <brief.md>

## Phase 1 - Brief

Si aucun brief n'est fourni, executer `/brief <tache>`.

## Phase 2 - Spec

Pour toute feature sensible, verifier le format :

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

## Phase 3 - Implementation

Coder seulement ce qui est couvert par le brief/spec.

Respecter :

- monolithe modulaire
- Ledger append-only
- PricingPolicy versionnee
- AuditEvent sur action sensible
- pas de mutation directe DB par dashboard

## Phase 4 - Validation

Executer les tests ou checks pertinents.

Si impossible, le dire.

## Phase 5 - Memoire

Mettre a jour Doryx si une decision, contrainte, dette ou pattern a emerge.

