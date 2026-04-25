# Vroom - Modele de Domaine

## Intention

Vroom n'est pas seulement une application de commande de courses.

Vroom est une plateforme d'orchestration de mobilite locale qui relie clients, chauffeurs, vehicules, flottes, paiements, conformite et incidents dans un cadre plus transparent et plus solide que les plateformes VTC classiques.

Le domaine doit etre pense pour Dakar avant d'etre pense pour le code.

## Vision Cible et Activation

Ce document decrit le domaine cible de Vroom.

Il ne dit pas que toutes les entites doivent etre implementees au premier jour.

La regle est :

```text
Le modele cible reste complet.
Chaque phase active seulement les entites necessaires au segment servi.
```

Cette separation evite deux erreurs :

- construire une app trop pauvre qui ne pourra pas absorber les vrais cas Dakar
- construire toute la plateforme avant d'avoir valide les premiers usages

## Probleme Structurel

Les plateformes type Yango captent la demande, structurent l'offre et externalisent une grande partie du risque vers les chauffeurs et partenaires locaux.

Vroom doit eviter de reproduire cette structure.

La plateforme doit rendre visibles :

- qui travaille
- avec quel vehicule
- sous quelle responsabilite
- avec quels documents
- selon quel prix
- avec quelle repartition de revenus
- avec quelle trace en cas d'incident

La transparence n'est pas une promesse suffisante en soi.

Elle doit produire des resultats concrets :

- revenu net chauffeur plus previsible
- moins d'arbitraire sur les penalites
- paiement plus rapide ou plus clair
- prix client explicable
- litiges traitables avec preuves
- relation plus solide avec flottes et institutions

## Acteurs

### Rider

Client final qui demande une course.

Un rider peut etre :

- particulier
- employe d'une entreprise cliente
- client d'un hotel
- client recurrent
- utilisateur invite par un compte tiers

### Driver

Personne qui conduit.

Un driver peut etre :

- independant
- rattache a une flotte
- locataire journalier d'un vehicule
- conducteur d'un vehicule appartenant a un tiers

Un driver n'est pas forcement proprietaire du vehicule.

### VehicleOwner

Personne ou structure proprietaire du vehicule.

Cette entite est separee du driver parce qu'a Dakar beaucoup de chauffeurs conduisent des vehicules qu'ils ne possedent pas.

En phase initiale, cette separation peut etre simplifiee dans l'implementation si aucun flux ne l'exige encore.

Mais le modele ne doit pas oublier cette realite, sinon les futurs problemes de payout, responsabilite et incident deviendront difficiles a corriger.

### FleetPartner

Structure qui gere plusieurs vehicules ou chauffeurs.

Cela peut etre :

- proprietaire de flotte
- GIE
- groupement de chauffeurs
- entreprise de transport
- partenaire institutionnel

### Operator

Utilisateur qui gere une flotte ou une partie de l'offre.

Responsabilites possibles :

- affecter des chauffeurs
- suivre les documents
- consulter les revenus
- traiter les incidents
- coordonner les vehicules

### PlatformAdmin

Equipe interne Vroom.

Responsabilites :

- validation de documents
- suspension et blocage
- support
- gestion des prix
- traitement des litiges
- verification des paiements

### InstitutionalClient

Client B2B.

Exemples :

- hotel
- entreprise
- clinique
- universite
- organisateur d'evenement
- administration

## Entites Principales

### Identity

- Person
- UserAccount
- RiderProfile
- DriverProfile
- AdminUser
- OperatorUser

### Supply

- Driver
- Vehicle
- VehicleOwner
- FleetPartner
- FleetMembership
- DriverAvailability
- VehicleAssignment

### Demand

- RideRequest
- Quote
- Booking
- Trip
- RouteEstimate
- ServiceZone

### Money

- PricingPolicy
- Fare
- Payment
- CashCollection
- MobileMoneyTransaction
- DriverEarning
- PlatformFee
- FleetSettlement
- Payout
- LedgerEntry

### Compliance

- ComplianceDocument
- DriverVerification
- VehicleVerification
- PermitStatus
- AuditEvent

### Safety

- Incident
- SupportCase
- Cancellation
- Rating
- Dispute

## Flux Metier Principal

```text
RideRequest
-> RouteEstimate
-> Quote
-> Booking
-> DriverAssignment
-> Trip
-> FareFinalization
-> Payment
-> LedgerEntry
-> DriverEarning
-> Payout ou FleetSettlement
```

## Separation Critique

### Booking

Le booking represente l'engagement de service.

Il repond a la question :

```text
Qui s'est engage a fournir quelle course a quel client ?
```

### Trip

Le trip represente l'execution reelle.

Il repond a la question :

```text
Que s'est-il vraiment passe sur le terrain ?
```

### Ledger

Le ledger represente la verite financiere.

Il repond a la question :

```text
Qui doit combien a qui, pourquoi, et selon quelle regle ?
```

Ces trois notions ne doivent pas etre fusionnees.

## Regle Cash

Le cash est un sujet architectural, pas un detail de paiement.

Si Vroom prend un frais par course et que le client paie cash au chauffeur, alors le revenu de Vroom se trouve dans la poche du chauffeur apres la course.

Cette structure cree immediatement :

- dette chauffeur envers plateforme
- besoin de limite de credit
- besoin de reconciliation
- risque de suspension
- cout de collecte
- risque operationnel eleve

Vroom doit donc eviter, autant que possible, de construire son revenu principal sur une dette cash post-course.

Options structurelles a privilegier :

- AccessPlan prepaye par chauffeur ou flotte
- credits de courses achetes avant utilisation
- facturation B2B directe
- mobile money encaisse par Vroom quand possible
- reconciliation cash seulement avec plafond strict

## Etats

### Driver

```text
drafted
pending_documents
pending_review
approved
active
suspended
blocked
```

### Vehicle

```text
registered
pending_documents
approved
assigned
inactive
banned
```

### Booking

```text
requested
quoted
accepted
driver_assigned
driver_arriving
in_progress
completed
cancelled
disputed
```

### Payment

```text
pending
cash_expected
mobile_money_pending
paid
failed
refunded
partially_refunded
```

### Incident

```text
opened
triaged
under_review
escalated
resolved
closed
```

## Invariants Metier

- Un chauffeur ne peut pas etre disponible sans profil approuve.
- Un vehicule ne peut pas recevoir de course sans documents valides.
- Un chauffeur ne peut conduire qu'un vehicule assigne ou autorise.
- Une course ne peut pas demarrer sans booking accepte.
- Une annulation doit avoir un auteur, une raison et un horodatage.
- Chaque mouvement d'argent doit creer une LedgerEntry immuable.
- Le prix montre au client doit etre lie a une PricingPolicy versionnee.
- Un incident securite doit pouvoir bloquer driver, vehicle, booking ou payout.
- Un fleet partner ne doit pas pouvoir modifier les revenus du chauffeur sans AuditEvent.
- Aucun revenu principal de Vroom ne doit dependre d'une dette cash illimitee du chauffeur.
- Un role peut etre modelise des le depart sans etre expose dans l'interface v0.
- Toute simplification v0 doit garder une voie de migration vers le modele cible.

## Evenements Metier

```text
RiderRegistered
DriverSubmittedDocuments
DriverApproved
VehicleApproved
DriverWentOnline
RideRequested
QuoteCreated
BookingAccepted
DriverAssigned
TripStarted
TripCompleted
PaymentReceived
CashCollected
LedgerEntryCreated
PayoutRequested
PayoutCompleted
IncidentOpened
DriverSuspended
VehicleBlocked
```

## Adaptation Dakar

Le modele doit integrer des le depart :

- paiement cash
- mobile money
- location journaliere de vehicules
- flottes informelles ou semi-formelles
- pression reglementaire
- controle routier
- importance de la confiance
- segments recurrentiels comme hotels, entreprises, familles, aeroport, trajets domicile-travail

Dire que Vroom est local ne suffit pas.

Le local doit etre concret dans le produit :

- langues et usages locaux
- mobile money avant carte bancaire
- cash encadre mais reconnu
- relation terrain avec chauffeurs et flottes
- support humain accessible
- comprehension des controles et contraintes de transport
- pricing adapte aux zones et habitudes de Dakar

## Decisions Ouvertes

- Vroom accepte-t-il les chauffeurs independants des le lancement ?
- Vroom travaille-t-il d'abord avec flottes, taxis existants ou chauffeurs individuels ?
- Qui encaisse le paiement client en premier ?
- Le modele economique initial est-il abonnement, credit, frais fixe, B2B ou hybride ?
- Quels documents sont obligatoires pour chauffeur et vehicule au Senegal ?
- Quel niveau de verification est necessaire avant la premiere course ?
- Quel plafond de dette cash est acceptable avant blocage ou restriction ?
- Quelles entites du modele cible sont actives dans la premiere phase ?
