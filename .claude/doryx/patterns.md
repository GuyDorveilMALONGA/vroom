# Vroom - Patterns

## Feature metier

Toute feature sensible part d'une spec courte :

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

## Mutation sensible

Pattern attendu :

```text
transaction {
  verifier preconditions
  appliquer changement metier
  ecrire AuditEvent
  ecrire event_outbox si necessaire
}
```

## Ledger

Ne jamais modifier une entree existante.

```text
correction = LedgerEntry inverse + nouvelle LedgerEntry correcte
```

## Pricing

Ne jamais update une version existante.

```text
modifier pricing = creer nouvelle version
quote/fare = reference policy_id + version
```

## Dashboard admin

```text
Retool/Metabase -> Admin API -> service domaine -> transaction + AuditEvent
```

