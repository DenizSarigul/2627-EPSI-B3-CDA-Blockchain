# Note d'architecture · TraceLot

**Auteur :** Sarigul Deniz

## 1. Pourquoi une blockchain ?

Le besoin coche les critères de l'arbre de décision : les données sont **partagées** entre trois types d'entreprises, **plusieurs acteurs écrivent** (producteurs, transporteurs, distributeurs), ils **ne se font pas assez confiance** pour s'en remettre à l'un d'eux, aucun **tiers de confiance** n'est accepté par tous, et chaque membre doit pouvoir **vérifier** l'historique lui-même. Il faut en plus que les étapes déclarées soient **impossibles à modifier**. Une base de données centralisée obligerait à confier le registre à un membre ou à un prestataire unique, ce que le consortium refuse. Une blockchain est donc justifiée.

## 2. Quel modèle de blockchain ?

En production, une blockchain de **consortium** (permissionnée) conviendrait : les validateurs sont des organisations identifiées du consortium, personne ne contrôle seul le registre, et les données ne sont pas exposées au public. Le consensus adapté est un consensus à autorité ou BFT (par exemple **IBFT/QBFT ou Proof of Authority**), rapide et sans minage coûteux.

Pour ce projet, j'ai déployé sur le **réseau local Hardhat** : gratuit, instantané, sans faucet, et reproductible par le correcteur avec le seul README.

## 3. Sur la chaîne, hors chaîne

| Donnée ou traitement | Sur ou hors chaîne | Justification |
| --- | --- | --- |
| Rôles des adresses | Sur la chaîne | Contrôle d'accès appliqué par le contrat, vérifiable par tous |
| État de chaque lot, acteur et date de chaque étape | Sur la chaîne | Cœur du besoin : intégrité et traçabilité non modifiables |
| Événement `EtapeDeclaree` | Sur la chaîne | Permet à l'application de suivre les étapes en direct |
| Empreinte d'un document (facultatif) | Sur la chaîne | Prouve l'existence du document sans le publier |
| Documents (bons de livraison, factures) | Hors chaîne | Volumineux, coûteux en gas, potentiellement confidentiels |
| Descriptif détaillé des lots, informations sur les entreprises | Hors chaîne | Données personnelles ou métier, hors périmètre (RG-09, ENF-07) |
| Calcul de l'empreinte d'un fichier | Hors chaîne (navigateur) | Le fichier ne quitte pas le poste de l'utilisateur |

## 4. Choix de conception du contrat

- **Rôles** : `AccessControl` d'OpenZeppelin (code audité) plutôt qu'une gestion maison. Le déployeur est administrateur, une même adresse peut cumuler des rôles.
- **Lot** : une `struct` stockée dans un `mapping` indexé par la référence (`bytes32`). Il n'y a aucun tableau parcouru en boucle, donc pas de coût qui explose quand le nombre de lots augmente.
- **État** : un `enum` (Inexistant, Créé, En transit, Livré). L'état Inexistant détecte un lot inconnu sans stockage en plus. Les étapes ne peuvent avancer que d'un cran, sans retour en arrière.
- **Événements** : un événement par étape, avec la référence, l'acteur et le nouvel état.
- **Erreurs** : des erreurs personnalisées distinctes (`RoleManquant`, `LotInconnu`, `LotDejaExistant`, `EtapeHorsOrdre`), moins coûteuses que des textes et exploitables par le front.
- **Sécurité** : contrôle par `msg.sender` (jamais `tx.origin`), ordre vérifier, modifier l'état, puis interagir (le contrat ne fait aucun appel externe).

## 5. Limites de la solution

1. **La blockchain garantit l'intégrité, pas la vérité.** Un transporteur peut déclarer à tort qu'il a pris en charge un lot : l'erreur sera inscrite définitivement. Il faudrait des capteurs ou des preuves externes (oracles).
2. **Aucune correction possible.** Une étape déclarée par erreur ne peut être ni modifiée ni annulée (RG-03). Il faudrait prévoir une étape d'annulation ou de litige dans une version suivante.
3. **L'administrateur est un point de défaillance unique.** S'il perd sa clé privée, plus aucun rôle ne peut être attribué ; si elle est volée, un attaquant peut s'octroyer des rôles. Une solution serait un portefeuille multi-signatures géré par le consortium.
4. **Transparence et données personnelles.** Tout ce qui est inscrit est lisible par les membres et définitif, ce qui est incompatible avec un droit à l'effacement (RGPD) : d'où l'interdiction de mettre des données personnelles dans la référence du lot.
5. **Contrat non évolutif.** Une fois déployé, une correction de bug impose un nouveau contrat et une migration des données.