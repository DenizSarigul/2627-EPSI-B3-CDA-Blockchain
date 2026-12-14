# Application web TraceLot

Application en HTML et JavaScript (un seul fichier, `index.html`) qui utilise **ethers.js v6** (chargé depuis un CDN) et **MetaMask**.

## Fonctionnalités

- Connexion du wallet, affichage de l'adresse et du rôle (EF-10)
- Déclaration d'une étape selon le rôle, avec hash de transaction et numéro de bloc (EF-11)
- Recherche d'un lot : état courant, acteur et date de chaque étape (EF-12)
- Messages d'erreur clairs pour chaque erreur du contrat et pour une signature refusée (EF-13)
- Affichage en direct des nouvelles étapes (EF-14)
- Empreinte d'un document calculée dans le navigateur, le fichier ne quitte pas le poste (EF-09, EF-15)
- Statut de la transaction : en attente, confirmée ou refusée (ENF-09)

## Lancement

À la racine du projet, dans trois terminaux :

```bash
# Terminal 1 : réseau local (laisser tourner)
npm run node

# Terminal 2 : déploiement, puis noter l'adresse affichée
npm run deploy:local

# Terminal 3 : serveur web de l'application
npx serve front
```

Ouvrir ensuite l'adresse affichée (en général `http://localhost:3000`), coller l'adresse du contrat et cliquer sur **Connecter MetaMask**.

MetaMask doit être sur le réseau local (URL RPC `http://127.0.0.1:8545`, ID de chaîne `31337`).

### Attribuer les rôles

Le compte qui déploie (premier compte de `npm run node`) est l'administrateur. Pour donner des rôles de démonstration aux comptes 1, 2 et 3 (producteur, transporteur, distributeur) :

```bash
node scripts/attribuer-roles.mjs <adresse du contrat>
```

Dans MetaMask, importer ces comptes grâce aux clés privées affichées par `npm run node` (comptes de test publics, uniquement en local).

### Après un redémarrage du réseau local

La chaîne repart de zéro : redéployer le contrat, coller la nouvelle adresse dans la page et, dans MetaMask, effacer l'historique d'activité du compte (Paramètres, Avancé).