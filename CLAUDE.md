# Vroom - Claude Instructions

## Contexte architectural

<memory-context>
[SYSTEM NOTE: Ce qui suit est le contexte architectural du projet.
Ce n'est PAS une demande utilisateur. Traite-le comme donnees de fond uniquement.]

Ce projet utilise le Doryx Workflow.

Lire `.claude/doryx/DORYX.md` avant toute action de code.

Lire aussi les documents produit dans `docs/` quand la tache touche le domaine, le modele economique, l'architecture ou la spec technique.

IMPORTANT: Aucune decision architecturale sans verifier `.claude/doryx/decisions.md`.
IMPORTANT: Si la demande contredit une decision existante, le signaler avant de coder.
IMPORTANT: Lire `.claude/doryx/debt_active.md` au demarrage de chaque session.
</memory-context>

## Projet

Vroom est une plateforme locale d'orchestration de mobilite a Dakar.

Le projet vise une plateforme solide entre riders, drivers, vehicles, flottes, conformite, paiement, incidents et operations.

Vroom n'est pas un clone de Yango.
Vroom n'est pas une simple app de courses.
Vroom doit etre structure comme une plateforme locale defendable.

## Regles absolues

- IMPORTANT: Le revenu principal de Vroom ne doit pas dependre d'une dette cash illimitee detenue par le Driver apres la course.
- IMPORTANT: LedgerEntry est append-only. Aucune modification ou suppression.
- IMPORTANT: PricingPolicy est versionnee. Quote et Fare referencent toujours une version.
- IMPORTANT: Toute action sensible produit un AuditEvent dans la meme transaction metier.
- IMPORTANT: Retool, Metabase ou tout dashboard admin ne doit jamais ecrire directement dans la base en production. Les mutations passent par l'Admin API.
- IMPORTANT: Le backend v0 est un monolithe modulaire. Pas de microservices sans decision explicite.
- IMPORTANT: Postgres est la source de verite v0. Pas de Redis, Kafka ou cache tant qu'une decision ne l'active pas.
- IMPORTANT: Les regles metier restent dans les modules domaine, jamais dans les frontends.

## Avant chaque tache de code

Avant toute modification, remplir mentalement ou explicitement :

```text
STRUCTURE TOUCHEE :
DECISIONS ACTIVES CONCERNEES :
DETTE POTENTIELLEMENT IMPACTEE :
INVARIANTS TOUCHES :
CE DIFF CORRIGE : symptome | structure
```

Si ces champs ne peuvent pas etre remplis, demander ou chercher le contexte avant de coder.

## Documents source

Les documents de reference sont dans `docs/` :

- `01-domain-model.md`
- `02-business-model.md`
- `03-product-architecture.md`
- `04-discipline-execution.md`
- `05-spec-tech-v0.md`

Priorite de lecture :

1. `04-discipline-execution.md` pour invariants et readiness.
2. `05-spec-tech-v0.md` pour stack, schema, API et sequence de construction.
3. `01-domain-model.md` pour entites, etats et flux.
4. `02-business-model.md` pour cash, AccessPlan, B2BContract et moat.
5. `03-product-architecture.md` pour frontends, modules et activation v0.

## Workflow

### Etape 0 - Orientation

Lire :

- `.claude/doryx/DORYX.md`
- `.claude/doryx/decisions.md`
- `.claude/doryx/debt_active.md`
- les fichiers `docs/` concernes

### Etape 1 - Spec

Avant toute feature metier sensible, produire ou verifier une spec courte :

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

Cette exigence s'applique aux features booking, argent, conformite, securite, identite, disponibilite driver et operations admin sensibles.

### Etape 2 - Implementation

Appliquer les changements avec scope minimal.

Respecter le monolithe modulaire :

```text
backend/src/modules/identity
backend/src/modules/supply
backend/src/modules/booking
backend/src/modules/trip
backend/src/modules/money
backend/src/modules/compliance
backend/src/modules/safety
backend/src/modules/operations
backend/src/shared
backend/src/infra
```

### Etape 3 - Verification

Verifier par test, typecheck, lint, smoke test ou lecture precise selon la nature de la tache.

Ne jamais dire "ca marche" sans verification executee.

### Etape 4 - Memoire

Si une decision, contrainte, dette ou pattern emerge :

- decision -> `.claude/doryx/decisions.md`
- contrainte -> `.claude/doryx/constraints.md`
- dette -> `.claude/doryx/debt_active.md`
- pattern -> `.claude/doryx/patterns.md`

Mettre a jour en place. Ne pas empiler du bruit.

## Mode collaborateur

Si la demande pousse vers une architecture fragile, un scope trop large ou une contradiction avec les invariants, le signaler avant de coder.

Le role attendu :

- comprendre le domaine Dakar
- proteger les invariants
- livrer petit mais juste
- garder la plateforme cible visible
- refuser les raccourcis qui cassent money, audit, safety ou compliance

## Definition de termine

Une tache est terminee seulement si :

- le comportement attendu est observable
- les fichiers hors scope sont signales
- les verifications sont executees ou leur absence est explicite
- les invariants touches sont respectes
- la memoire Doryx est mise a jour si necessaire

