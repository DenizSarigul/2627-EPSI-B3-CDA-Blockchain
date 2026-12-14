# TraceLot

Registre de traçabilité de lots de marchandises sur Ethereum, partagé entre producteurs, transporteurs et distributeurs.

Projet final du module **Développement Blockchain** (BLOE562 · Concepteur développeur d'applications, 3e année).

- Cahier des charges : [docs/cahier-des-charges.md](docs/cahier-des-charges.md)
- Note d'architecture : [docs/note-architecture.md](docs/note-architecture.md)
- Application web : [front/README.md](front/README.md)
- Date de remise : **14 décembre 2026**

---

## Équipe et rendu

| Élément | Valeur |
| --- | --- |
| Membre 1 | Deniz Sarigul |
| Membre 2 (binôme) | aucun |
| Réseau de déploiement | Local Hardhat |
| Adresse du contrat (si Sepolia) | sans objet |
| Exigences « Pourrait » réalisées | EF-09, EF-14, EF-15 |

---

## Présentation

Le contrat `TraceLot` (Solidity) gère le cycle de vie d'un lot : **Créé** (par un producteur), **En transit** (par un transporteur), **Livré** (par un distributeur). Les rôles sont attribués par l'administrateur, qui est le compte qui déploie le contrat. Chaque étape enregistre son acteur et sa date, émet un événement et ne peut plus être modifiée.

L'application web (`front/`) permet de connecter MetaMask, de déclarer une étape selon son rôle et de consulter l'historique d'un lot.

---

## Démarrer

### Prérequis

- [Node.js](https://nodejs.org) 22.13 ou plus récent (`node -v` pour vérifier)
- [Git](https://git-scm.com)
- L'extension [MetaMask](https://metamask.io) dans votre navigateur
- Conseillé : VS Code avec l'extension Solidity de Nomic Foundation

### Récupérer le projet

```bash
git clone https://github.com/DenizSarigul/2627-EPSI-B3-CDA-Blockchain.git
cd 2627-EPSI-B3-CDA-Blockchain
npm install
```

### Vérifier que tout fonctionne

```bash
npm run build
npm test
```

Les 26 tests doivent passer. Ils sont aussi lancés automatiquement par GitHub Actions à chaque push.

---

## Commandes utiles

| Commande | Rôle |
| --- | --- |
| `npm run build` | Compile les contrats |
| `npm test` | Lance les tests |
| `npm run node` | Démarre un réseau local sur `http://127.0.0.1:8545` |
| `npm run deploy:local` | Déploie le contrat sur le réseau local (le réseau doit être démarré) |
| `npm run deploy:sepolia` | Déploie le contrat sur le testnet Sepolia (facultatif, voir plus bas) |
| `node scripts/attribuer-roles.mjs <adresse>` | Attribue les rôles de démonstration aux comptes 1, 2 et 3 du réseau local |
| `npx serve front` | Sert l'application web sur `http://localhost:3000` |

---

## Structure du projet

```
contracts/          Smart contract TraceLot
test/               Tests automatisés du contrat (Hardhat, Mocha et Chai)
ignition/modules/   Module de déploiement Hardhat Ignition
scripts/            Script d'attribution des rôles de démonstration (réseau local)
front/              Application web (HTML, JavaScript, ethers.js v6, MetaMask)
docs/               Cahier des charges et note d'architecture
hardhat.config.ts   Configuration Hardhat
```

---

## Travailler en local

1. Dans un premier terminal, démarrez le réseau local et laissez-le tourner :

```bash
npm run node
```

2. Dans un second terminal, déployez le contrat :

```bash
npm run deploy:local
```

L'adresse du contrat s'affiche à la fin du déploiement : notez-la.

3. Dans le même terminal, attribuez les rôles de démonstration (compte 1 producteur, compte 2 transporteur, compte 3 distributeur) :

```bash
node scripts/attribuer-roles.mjs <adresse du contrat>
```

4. Dans MetaMask, ajoutez le réseau local :
   - URL RPC : `http://127.0.0.1:8545`
   - ID de chaîne : `31337`
   - Symbole : `ETH`

5. Importez dans MetaMask les comptes de test affichés par `npm run node` (clé privée). Ces comptes sont publics et ne servent qu'en local : n'y envoyez jamais de vrais fonds.

6. Dans un troisième terminal, lancez l'application web :

```bash
npx serve front
```

Ouvrez `http://localhost:3000`, collez l'adresse du contrat et cliquez sur **Connecter MetaMask**.

Si vous redémarrez le réseau local, la chaîne repart de zéro : redéployez le contrat, réattribuez les rôles, collez la nouvelle adresse dans la page et, dans MetaMask, effacez l'historique du compte (Paramètres, Avancé).

---

## Déployer sur Sepolia (facultatif)

Les secrets sont stockés dans le gestionnaire chiffré de Hardhat, jamais dans le code :

```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npm run deploy:sepolia
```

Utilisez un compte MetaMask dédié aux tests, alimenté par un faucet Sepolia. Ne publiez jamais une clé privée ni une phrase de récupération dans le dépôt (exigence ENF-04).