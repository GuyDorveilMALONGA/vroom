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

## Auth et secrets

- OTP jamais stocke en clair.
- Refresh token jamais stocke en clair.
- Logs et AuditEvent ne doivent jamais contenir OTP, refresh token, secret, ni telephone complet.
- Les payloads audit auth publics peuvent contenir `phone_last4`, `reason`, `attempt_count` et `user_type` si connu.
- Refresh token v0 = selector public + secret random : lookup par `token_id`, verification par hash du secret.
- Refresh rotation atomique : un ancien refresh token ne peut emettre qu'un seul nouveau couple access/refresh.
- Admin seed explicite et idempotent, jamais automatique au demarrage de l'app.

