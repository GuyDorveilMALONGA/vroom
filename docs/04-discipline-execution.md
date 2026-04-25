# Vroom - Discipline d'Execution

## Intention

Ce document n'introduit pas de nouvelle vision.

Il durcit les trois documents existants (domaine, modele economique, architecture produit) sur quatre axes :

- invariants metier qui ne doivent jamais etre violes, meme sous pression
- coherence entre le modele de domaine et le modele economique
- regle de tri "maintenant" vs "plus tard" pour eviter de tout construire au jour 1
- specification minimale a fournir avant qu'une feature soit codable

Le cap reste celui des trois documents : Vroom = plateforme locale d'orchestration de mobilite, pas une app de courses opportuniste.

Ce document est la couche de discipline qui empeche le projet de deriver pendant l'execution.

## Partie 1 - Invariants Metier

Un invariant est une regle qui doit etre vraie a tout moment, quoi qu'il arrive.

Si un invariant est viole, le systeme ment. Et un systeme qui ment sur l'argent, la securite ou la conformite perd sa raison d'etre.

Les invariants ci-dessous ne sont pas negociables. Ils doivent etre verifies par le code, pas seulement par l'intention.

### Invariants Identite et Acces

```text
I1 - Un Driver ne peut pas etre disponible sans DriverProfile en etat approved.
I2 - Un Vehicle ne peut pas recevoir de course si une de ses ComplianceDocument requise est expiree ou rejected.
I3 - Un Driver ne peut conduire qu'un Vehicle pour lequel il existe un VehicleAssignment actif.
I4 - Un OperatorUser ne peut agir que sur les flottes auxquelles il est rattache via FleetMembership.
I5 - Un changement de role ou de permission produit toujours un AuditEvent.
```

### Invariants Booking et Trip

```text
I6 - Un Trip ne peut exister sans Booking en etat accepted ou driver_assigned.
I7 - Un Booking ne peut passer a in_progress sans qu'un Driver soit assigne ET present.
I8 - Une Cancellation a toujours un auteur identifie, une raison, un horodatage et un acteur (rider, driver, admin, system).
I9 - Un Booking ne peut pas etre simultanement completed et disputed sans LedgerEntry de provision pour litige.
I10 - Un Trip ne peut pas etre completed sans Fare finalisee.
```

### Invariants Argent

```text
I11 - Tout mouvement d'argent (encaissement, redistribution, frais, remboursement) cree exactement une LedgerEntry, append-only.
I12 - Une LedgerEntry passee n'est jamais modifiee. Une correction se fait par une LedgerEntry inverse.
I13 - Le prix montre au Rider est toujours rattachable a une PricingPolicy versionnee, identifiee par version_id.
I14 - Un DriverEarning n'est calcule que sur la base d'un Trip completed et d'une Fare finalisee.
I15 - Un Payout ne peut etre emis que si la somme des LedgerEntries du beneficiaire est positive et reconciliee.
I16 - Aucun acteur (incluant FleetPartner) ne peut modifier un DriverEarning passe sans creer un AuditEvent et une LedgerEntry corrective.
```

### Invariants Conformite et Securite

```text
I17 - Un Incident ouvert peut bloquer Driver, Vehicle, Booking ou Payout selon sa gravite, et ce blocage est appliquable en moins de 60 secondes.
I18 - Une suspension de Driver ou Vehicle annule automatiquement les Bookings en etat driver_assigned ou driver_arriving lui appartenant.
I19 - Un ComplianceDocument expire ne coupe pas une course en cours, mais bascule le Driver ou Vehicle en pending_documents avant toute prochaine course.
I20 - Une action sensible (approbation, rejet, suspension, modification pricing, modification payout) produit toujours un AuditEvent immuable, horodate, attribue a un AdminUser ou OperatorUser nomme.
```

### Invariant Structurel Maitre

```text
I0 - Vroom ne lance pas un mode operationnel ou son revenu attendu repose sur du cash detenu par le Driver apres la course.
```

I0 est l'invariant qui domine tous les autres dans la conception du modele economique v0. Il ne dit pas "pas de cash". Il dit : si le Driver encaisse cash, alors Vroom n'a pas de creance recuperable a posteriori sur cette course. Le revenu Vroom doit etre encaisse autrement (AccessPlan prepaye, B2BContract facture a l'institution, frais explicite encaisse cote rider). Cet invariant elimine de facto le modele "commission Yango appliquee sur cash" qui creerait une dette chauffeur ingerable.

## Partie 2 - Coherence Domaine / Economique

Le modele de domaine et le modele economique doivent dire la meme chose. Si une entite existe dans le domaine mais ne porte aucune ligne dans le modele economique, ou si une promesse economique existe sans etre tracable dans le domaine, il y a une fracture.

### Carte de Coherence

| Entite domaine | Mecanisme economique | Trace financiere | Statut v0 |
|---|---|---|---|
| Rider | Paiement course (cash, mobile money, B2B) | LedgerEntry credit | Actif si retail. Reduit si v0 institutionnelle |
| Driver | AccessPlan prepaye OU revenu net de course | LedgerEntry debit (frais), credit (revenu) | Actif |
| Vehicle | Pas de revenu direct, support de la course | Indirect via Trip | Actif |
| VehicleOwner | Eventuelle redistribution si separe du Driver | LedgerEntry credit conditionnelle | Differable v0 |
| FleetPartner | FleetSettlement, eventuels FleetTools payants | LedgerEntry credit / debit | Differable v0 |
| InstitutionalClient | B2BContract, facturation periodique | Invoice + LedgerEntry credit | Actif si segment B2B retenu |
| PlatformAdmin | Pas de flux economique direct | AuditEvent uniquement | Actif |
| Operator | Acces a un perimetre flotte, pas de flux direct | AuditEvent | Differable v0 |

### Regles de Coherence

```text
C1 - Toute entite qui apparait dans le modele economique doit exister dans le modele de domaine.
C2 - Toute LedgerEntry reference au moins une entite du domaine identifiee par son id.
C3 - Toute promesse marketing economique (revenu, transparence, paiement rapide) doit etre traduite en regle de domaine ou d'invariant. Sinon elle est creuse.
C4 - Si un mecanisme economique (AccessPlan, PlatformFee, B2BContract) est annonce comme actif, alors les entites, etats et evenements correspondants doivent etre implementes. Pas d'annonce sans implementation.
C5 - Inversement, une entite presente dans le modele de domaine sans contrepartie economique ni operationnelle est un signal d'over-engineering pour v0.
```

### Trois Promesses Economiques a Traduire

Le document business-model fait trois promesses fortes. Chacune doit etre traduite en regles de domaine pour ne pas rester un slogan.

**Promesse 1 : "Le chauffeur comprend ses revenus."**

Traduction domaine :

```text
- DriverEarning est consultable par le Driver lui-meme via l'API.
- Chaque DriverEarning reference le Trip, la Fare, la PricingPolicy version, et la deduction (AccessPlan ou PlatformFee).
- Aucun champ "ajustement opaque" n'est autorise. Tout ajustement passe par une LedgerEntry nommee et auditable.
```

**Promesse 2 : "Le pricing n'est pas une boite noire."**

Traduction domaine :

```text
- PricingPolicy est versionnee. Chaque version est immuable.
- Un Quote reference une PricingPolicy version_id.
- La Fare finale reference la meme version, ou explicite la deviation (ex: trajet plus long que estime).
- Toute modification de PricingPolicy active produit AuditEvent + nouvelle version, jamais ecrasement.
```

**Promesse 3 : "Les incidents sont traites serieusement."**

Traduction domaine :

```text
- Un Incident a un workflow d'etat documente (opened, triaged, under_review, escalated, resolved, closed).
- Un Incident peut declencher des effets immediats : suspension Driver, blocage Vehicle, hold Payout, annulation Booking.
- Chaque transition d'etat d'un Incident produit un AuditEvent.
- Un Incident grave (categorie safety) a un SLA de prise en charge defini (ex: 5 minutes).
```

Si une de ces traductions n'est pas implementable au lancement, alors la promesse correspondante ne doit pas etre annoncee au lancement. C'est cette discipline qui evite que le projet se vende au-dela de ce qu'il livre.

## Partie 3 - Regles "Maintenant" vs "Plus Tard"

Le piege classique : tout est important dans le modele cible, donc tout devient prioritaire au jour 1, donc rien ne livre.

La discipline ici n'est pas de choisir un segment unique de force (les documents existants gardent une vision plateforme). La discipline est de classer chaque element du modele en trois categories explicites :

- **NOW** : doit exister au lancement, sinon le service ne peut pas fonctionner.
- **NEXT** : doit exister dans les 90 jours suivant le lancement, sinon une promesse devient creuse.
- **LATER** : doit exister un jour, mais peut etre simule manuellement ou differe sans casser le service.

### Tri par Domaine

**Identity**

```text
NOW   - UserAccount, RiderProfile (minimal), DriverProfile, AdminUser
NEXT  - OperatorUser, gestion fine des permissions
LATER - Multi-tenant complet, federation d'identite, SSO entreprise
```

**Supply**

```text
NOW   - Driver, Vehicle, VehicleAssignment (1 driver - 1 vehicle suffit en v0)
NEXT  - DriverAvailability programmable, FleetMembership
LATER - VehicleOwner comme entite distincte du Driver, FleetPartner avec son propre dashboard
```

Note importante : le document de domaine pose la separation Driver / VehicleOwner / FleetPartner comme non negociable a cible. Cela reste vrai. La question NOW/LATER ici n'est pas "est-ce que ces roles existent dans la realite" (ils existent), mais "est-ce que la plateforme les modelise comme entites distinctes au jour 1". Reponse : non. Au jour 1, on capture le nom du proprietaire dans un champ texte sur Vehicle, et on capture le rattachement flotte dans un champ texte sur Driver. On les promeut en entites quand on signe la premiere flotte ou le premier proprietaire qui possede plusieurs vehicules. La verite operationnelle est preservee, la complexite de modelisation est reportee.

**Demand**

```text
NOW   - RideRequest, Quote, Booking, Trip, RouteEstimate
NEXT  - ServiceZone (zonage tarifaire), reservations differees, courses recurrentes
LATER - Multi-stop, partage de course, dispatch automatique avance
```

**Money**

```text
NOW   - PricingPolicy versionnee, Fare, Payment, LedgerEntry, DriverEarning, AccessPlan
NEXT  - PlatformFee explicite par segment, Payout automatique, Invoice B2B
LATER - FleetSettlement complexe, wallet client, credits pre-payes rider, devises multiples
```

**Compliance**

```text
NOW   - ComplianceDocument, DriverVerification, VehicleVerification (workflow manuel acceptable)
NEXT  - Alertes d'expiration, AuditEvent sur toute action sensible
LATER - OCR, verification automatique, integration partenaire KYC
```

**Safety**

```text
NOW   - Incident (workflow basique), Cancellation (avec auteur, raison, horodatage)
NEXT  - SupportCase, Rating, Dispute
LATER - Score de risque automatique, detection d'anomalies, escalade automatisee
```

**Operations / Frontends**

```text
NOW   - Backend modules NOW ci-dessus, dashboard admin minimal (Retool ou equivalent acceptable), Driver app minimale
NEXT  - Rider app (si retail active), dashboard flotte, exports B2B
LATER - Apps natives premium, dashboard analytics, API publique partenaires
```

### Regle de Promotion

Un element ne passe de LATER a NEXT, ou de NEXT a NOW, que si :

```text
- un signal terrain reel le justifie (premier client, premiere flotte, premier incident type),
- ET son cout d'implementation est inferieur au cout de continuer sans,
- ET il ne casse aucun invariant existant.
```

Cette regle empeche les remontees de scope par anxiete ou par conviction. La conviction sans signal terrain n'est pas un argument suffisant.

### Regle de Coupe

Inversement, si un element NOW se revele difficile a livrer dans les delais :

```text
- on cherche d'abord a le simuler manuellement (humain dans la boucle),
- puis a le degrader (version reduite mais juste),
- jamais a le supprimer s'il porte un invariant.
```

Un invariant ne se simplifie pas. Un workflow oui.

## Partie 4 - Decisions Architecturales Maintenant

Ces decisions sont a prendre une fois pour toutes au lancement. Les changer plus tard coute cher.

### A1 - Monolithe Modulaire en v0

```text
Decision : un seul backend, organise par modules de domaine (identity, supply, booking, trip, money, compliance, safety, operations).
Pas de microservices avant un signal de scaling reel.
Chaque module a son propre namespace, ses propres tests, son propre point d'entree.
Les modules communiquent par appel direct in-process, pas par HTTP.
Les evenements metier passent par une table d'evenements en base (outbox pattern), pas par un broker.
```

Rationale : la complexite microservices au jour 1 est une dette qui ne se rembourse jamais sur les volumes Vroom v0.

### A2 - Ledger Append-Only des le Jour 1

```text
Decision : LedgerEntry est immuable, stockee dans une table dediee, sans UPDATE ni DELETE autorises.
Toute correction est une nouvelle entree.
Une vue materialisee fournit le solde courant par entite.
```

Rationale : le ledger est l'unique source de verite financiere. S'il accepte la modification, plus rien n'est auditable.

### A3 - PricingPolicy Versionnee des le Jour 1

```text
Decision : PricingPolicy a un id et une version, et toute version active est immuable.
Une modification de prix cree une nouvelle version, ne modifie jamais une version existante.
Quote et Fare referencent toujours (policy_id, version).
```

Rationale : la transparence pricing n'est pas un slogan mais une propriete technique. Sans versioning, elle est invendable.

### A4 - AccessPlan Avant PlatformFee Cash

```text
Decision : le mecanisme AccessPlan (prepaye, hebdomadaire ou mensuel) est implementable et active des le jour 1.
Le mecanisme PlatformFee par course n'est active que sur des flux ou Vroom encaisse en premier (mobile money via Vroom, B2BContract).
Aucun PlatformFee par course n'est facture sur un flux ou le Driver encaisse cash directement.
```

Rationale : invariant I0. Voir Partie 1.

### A5 - Postgres Comme Source Unique en v0

```text
Decision : Postgres est la seule base operationnelle. Pas de Redis, pas de cache, pas de Kafka au lancement.
Les requetes "live" (disponibilite chauffeur, dispatch) sont resolues en SQL avec index.
Quand Postgres devient un goulot, on extrait Redis pour le cache de disponibilite, puis eventuellement un broker.
```

Rationale : un composant en moins, c'est une classe entiere de pannes en moins. On ne paie la complexite que quand le volume la justifie.

### A6 - Audit Event Comme Log d'Action, pas comme Log Technique

```text
Decision : AuditEvent est ecrit synchrone dans la transaction qui produit l'action sensible.
Un AuditEvent ne peut pas etre ecrit a posteriori "best effort".
Si l'AuditEvent ne s'ecrit pas, l'action ne s'execute pas.
```

Rationale : l'audit n'a de valeur que s'il est garanti. Un audit "best effort" est pire qu'aucun audit, parce qu'il cree une fausse confiance.

### A7 - API Multi-Surface sur le Meme Backend

```text
Decision : une seule API backend, plusieurs surfaces (rider, driver, fleet, admin) qui consomment des sous-ensembles de cette API.
Pas de BFF (backend-for-frontend) au jour 1.
L'authentification distingue les types de compte et expose les endpoints autorises.
```

Rationale : eviter la duplication de regles metier dans des couches intermediaires.

## Partie 5 - Specification Minimale par Feature

Le document architecture pose deja la regle :

```text
Avant toute implementation, chaque feature doit dire clairement :
Entite touchee :
Etat modifie :
Regle metier appliquee :
Evenement produit :
Trace d'audit necessaire :
Impact financier :
Impact conformite :
```

Cette section etend cette regle en un format de spec exploitable directement par une equipe (humain ou agent IA).

### Format de Spec

Chaque feature, avant d'etre codee, produit un fichier court (1 page) avec ces sections.

```text
1. NOM
   Court, verbe + objet. Ex : "Approuver un document chauffeur".

2. ACTEUR
   Qui declenche. Ex : "AdminUser avec permission compliance:approve".

3. PRECONDITIONS
   Etats requis avant l'action. Ex :
   - DriverProfile en etat pending_review
   - ComplianceDocument en etat submitted

4. POSTCONDITIONS
   Etats apres l'action. Ex :
   - ComplianceDocument en etat approved
   - DriverProfile passe a approved si tous les documents requis sont approved

5. INVARIANTS TOUCHES
   Liste explicite des invariants concernes. Ex : I1, I2, I20.

6. EVENEMENTS PRODUITS
   Ex : DocumentApproved, DriverApproved (conditionnel).

7. AUDIT
   Quel AuditEvent, avec quels champs. Ex :
   - type: compliance.document.approved
   - actor: admin_user_id
   - target: document_id
   - timestamp, ip, user_agent

8. IMPACT FINANCIER
   Aucun, ou liste des LedgerEntry produites.

9. IMPACT CONFORMITE
   Decrit explicitement. Ex : "Le chauffeur devient eligible a recevoir des courses."

10. CAS D'ERREUR
    Liste explicite. Ex :
    - Document deja approuve : 409, pas de modification.
    - Document expire : refus, retour pending_documents.
    - AdminUser sans permission : 403, AuditEvent de tentative.

11. TEST D'ACCEPTATION
    Une phrase de scenario verifiable.
    Ex : "Etant donne un Driver en pending_review avec 3 documents submitted,
          quand un AdminUser approuve le dernier document,
          alors le Driver passe en approved et un AuditEvent est cree."
```

### Critere de Readiness

Une feature metier n'est pas codable tant que ces 11 sections ne sont pas remplies, et tant qu'au moins une des reponses suivantes n'est pas claire.

Cette exigence s'applique strictement aux features qui touchent booking, argent, conformite, securite, identite, disponibilite chauffeur ou operation admin sensible. Elle ne doit pas devenir une ceremonie lourde pour une correction de texte, une petite vue non sensible ou une tache purement technique sans impact metier.

```text
- Quels invariants sont touches ? Si la reponse est "aucun", il faut verifier deux fois. La plupart des features metier touchent au moins un invariant.
- Quel est l'impact financier ? Si la reponse est "indirect", il faut decider si une LedgerEntry est produite ou non. Les "indirects" cachent des fuites.
- Quelle trace d'audit ? Si la reponse est "pas necessaire", il faut justifier. Les actions sans audit sont rares.
- Comment cette feature peut-elle echouer ? Si la liste fait moins de 3 cas, elle est probablement incomplete.
```

### Anti-Pattern Bloquant

Une spec qui contient une de ces phrases est rejetee :

```text
- "On gerera ce cas plus tard."
- "Le frontend s'occupera de la validation."
- "L'admin pourra le corriger a la main."
- "C'est un edge case rare."
```

Ces phrases sont des reports masques de complexite. Soit le cas est documente et traite, soit il est explicitement hors scope avec une raison ecrite.

## Partie 6 - Ce Qui Reste Ouvert

Les decisions ci-dessous ne sont pas tranchees par ce document. Elles le seront au moment ou un signal terrain les forcera. Les noter ici evite de les oublier.

```text
O1 - Quel mix exact de segments au lancement (retail, B2B hotel, B2B entreprise, flottes) ?
O2 - Tarification AccessPlan : montant, frequence, modulation par zone ou segment ?
O3 - Quel acteur est integre comme PSP en premier (Wave, Orange Money, autre) ?
O4 - Quel niveau de conformite formelle viser au depart : autorisation VTC, partenariat existant, statut transitoire ?
O5 - Quelle relation institutionnelle prioritaire (ministere transport, mairie Dakar, syndicats chauffeurs) ?
O6 - Strategie de gestion des controles routiers et incidents legaux pour les chauffeurs en course ?
O7 - Politique de remboursement et de litige client : qui tranche, en combien de temps, sur quelle base ?
```

Chaque decision ouverte doit avoir un proprietaire nomme et une date de revue, pas etre laissee en suspension indefinie.

## Regle Finale

Ce document n'est utile que s'il est applique a chaque feature avant codage.

Si une feature commence a etre codee sans que sa spec et ses invariants soient verifies, le document a echoue.

La discipline ne se delegue pas a un document. Le document rappelle la discipline. Elle se tient.
