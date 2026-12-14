// Attribue les rôles de démonstration sur le réseau local Hardhat.
// Usage : node scripts/attribuer-roles.mjs <adresse du contrat>
//
// Les comptes du réseau local (npm run node) sont déverrouillés : aucune clé
// privée n'est nécessaire. Le compte 0 est l'administrateur (celui qui déploie).
//   compte 1 -> producteur, compte 2 -> transporteur, compte 3 -> distributeur
import { JsonRpcProvider, Contract, id, isAddress } from "ethers";

const adresse = process.argv[2];
if (!isAddress(adresse ?? "")) {
  console.error("Usage : node scripts/attribuer-roles.mjs <adresse du contrat>");
  process.exit(1);
}

const provider = new JsonRpcProvider("http://127.0.0.1:8545");
const admin = await provider.getSigner(0);
const contrat = new Contract(adresse, ["function grantRole(bytes32 role, address account)"], admin);

const roles = [
  ["PRODUCTEUR_ROLE", 1],
  ["TRANSPORTEUR_ROLE", 2],
  ["DISTRIBUTEUR_ROLE", 3],
];

for (const [nom, index] of roles) {
  const compte = await provider.getSigner(index);
  const tx = await contrat.grantRole(id(nom), await compte.getAddress());
  await tx.wait();
  console.log(`${nom} attribué au compte ${index} : ${await compte.getAddress()}`);
}