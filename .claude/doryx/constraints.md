# Vroom - Constraints

## Produit

- Dakar n'est pas Bengaluru. Ne pas copier Namma Yatri sans adaptation locale.
- Vroom doit traiter cash, mobile money, flottes, controles et incidents comme contraintes de domaine.
- La transparence ne vaut que si elle produit un resultat economique concret.
- La confiance seule n'est pas un moat. Elle doit etre liee a contrats, habitudes, distribution ou couts de changement.

## Money

- Aucun montant en float. Utiliser XOF entier.
- LedgerEntry append-only.
- Pas de PlatformFee sur cash encaisse par Driver sans mecanisme de pre-paiement ou plafond strict.
- Payout seulement si solde positif et reconcilie.

## Compliance et safety

- Un Driver ne peut etre actif sans profil approuve et documents requis.
- Un Vehicle ne peut recevoir de course sans documents valides.
- Un Incident grave doit pouvoir bloquer Driver, Vehicle, Booking ou Payout rapidement.
- Un document expire ne coupe pas une course en cours, mais bloque la prochaine course.

## Technique

- TypeScript strict.
- NestJS modulaire.
- Prisma migrations versionnees.
- Postgres source unique v0.
- Pas de mutation admin directe en DB.
- Backups chiffres et restore teste.

