# Vroom - Dette Active

## UT2 - 2026-04-25

### [AUTH-D2] SmsService stub non remplace

`infra/sms/sms.service.ts` est un stub qui ne fait que logger.
Aucun SMS reel n'est envoye en production.
**A faire** : integrer un provider reel (ex. Infobip, Orange API Senegal) via une interface.

### [AUTH-D3] Partial index OTP hors controle Prisma

`otp_challenges_phone_active_idx` (WHERE consumed = false) est dans la migration SQL manuelle.
Prisma ne le connait pas - toute regeneration de migration le perdra.
**A faire** : re-injecter manuellement dans chaque migration qui touche otp_challenges.

### [AUTH-D4] Tests E2E auth absents

Les tests UT2 sont des tests unitaires avec mocks Prisma.
Il n'existe pas de test E2E bout-en-bout (request-otp -> verify-otp -> refresh -> logout) contre une vraie base.
**A faire** : tests d'integration avant mise en production.

## Risques fondation a surveiller

- risque de surconstruire les frontends avant le backend domaine
- risque de contourner AuditEvent via un dashboard admin
- risque de coder PlatformFee cash sans traiter le float
- risque de laisser Prisma schema diverger des invariants SQL
- risque de repousser les tests E2E des parcours critiques
