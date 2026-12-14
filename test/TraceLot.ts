import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

// États d'un lot (même ordre que l'enum Solidity)
const Etat = { Inexistant: 0n, Cree: 1n, EnTransit: 2n, Livre: 3n };

const ADMIN_ROLE = ethers.ZeroHash; // DEFAULT_ADMIN_ROLE
const PRODUCTEUR_ROLE = ethers.id("PRODUCTEUR_ROLE");
const TRANSPORTEUR_ROLE = ethers.id("TRANSPORTEUR_ROLE");
const DISTRIBUTEUR_ROLE = ethers.id("DISTRIBUTEUR_ROLE");

const REF = ethers.encodeBytes32String("LOT-001");
const REF_INCONNUE = ethers.encodeBytes32String("LOT-999");
const EMPREINTE = ethers.id("bon-de-fabrication.pdf");

/** Date (timestamp) du bloc qui contient une transaction (RG-07). */
async function dateDuBloc(tx: any): Promise<bigint> {
  const recu = await tx.wait();
  const bloc = await ethers.provider.getBlock(recu.blockNumber);
  return BigInt(bloc!.timestamp);
}

describe("TraceLot", function () {
  async function deployer() {
    const [admin, producteur, transporteur, distributeur, autre] = await ethers.getSigners();
    const traceLot = await ethers.deployContract("TraceLot");

    await traceLot.grantRole(PRODUCTEUR_ROLE, producteur.address);
    await traceLot.grantRole(TRANSPORTEUR_ROLE, transporteur.address);
    await traceLot.grantRole(DISTRIBUTEUR_ROLE, distributeur.address);

    return { traceLot, admin, producteur, transporteur, distributeur, autre };
  }

  // -------------------------------------------------------------------
  describe("Déploiement et rôles (EF-01, EF-02, RG-05, RG-06)", function () {
    it("se déploie et reçoit une adresse", async function () {
      const traceLot = await ethers.deployContract("TraceLot");
      expect(await traceLot.getAddress()).to.be.properAddress;
    });

    it("fait du déployeur l'administrateur, et de lui seul", async function () {
      const [admin, autre] = await ethers.getSigners();
      const traceLot = await ethers.deployContract("TraceLot");

      expect(await traceLot.hasRole(ADMIN_ROLE, admin.address)).to.equal(true);
      expect(await traceLot.hasRole(ADMIN_ROLE, autre.address)).to.equal(false);
    });

    it("permet à l'administrateur d'attribuer un rôle", async function () {
      const { traceLot, producteur, transporteur, distributeur } = await deployer();

      expect(await traceLot.hasRole(PRODUCTEUR_ROLE, producteur.address)).to.equal(true);
      expect(await traceLot.hasRole(TRANSPORTEUR_ROLE, transporteur.address)).to.equal(true);
      expect(await traceLot.hasRole(DISTRIBUTEUR_ROLE, distributeur.address)).to.equal(true);
    });

    it("refuse l'attribution d'un rôle par une autre adresse", async function () {
      const { traceLot, autre } = await deployer();

      await expect(traceLot.connect(autre).grantRole(PRODUCTEUR_ROLE, autre.address))
        .to.be.revertedWithCustomError(traceLot, "AccessControlUnauthorizedAccount")
        .withArgs(autre.address, ADMIN_ROLE);
    });

    it("permet à l'administrateur de retirer un rôle", async function () {
      const { traceLot, producteur } = await deployer();

      await traceLot.revokeRole(PRODUCTEUR_ROLE, producteur.address);

      expect(await traceLot.hasRole(PRODUCTEUR_ROLE, producteur.address)).to.equal(false);
      await expect(traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash))
        .to.be.revertedWithCustomError(traceLot, "RoleManquant")
        .withArgs(producteur.address, PRODUCTEUR_ROLE);
    });

    it("refuse le retrait d'un rôle par une autre adresse", async function () {
      const { traceLot, producteur, autre } = await deployer();

      await expect(traceLot.connect(autre).revokeRole(PRODUCTEUR_ROLE, producteur.address))
        .to.be.revertedWithCustomError(traceLot, "AccessControlUnauthorizedAccount")
        .withArgs(autre.address, ADMIN_ROLE);
    });

    it("permet à une même adresse de cumuler plusieurs rôles", async function () {
      const { traceLot, autre } = await deployer();

      await traceLot.grantRole(PRODUCTEUR_ROLE, autre.address);
      await traceLot.grantRole(TRANSPORTEUR_ROLE, autre.address);
      await traceLot.grantRole(DISTRIBUTEUR_ROLE, autre.address);

      const t = traceLot.connect(autre);
      await t.creerLot(REF, ethers.ZeroHash);
      await t.prendreEnCharge(REF);
      await t.receptionner(REF);

      const lot = await traceLot.getLot(REF);
      expect(lot.etat).to.equal(Etat.Livre);
      expect(lot.producteur).to.equal(autre.address);
      expect(lot.transporteur).to.equal(autre.address);
      expect(lot.distributeur).to.equal(autre.address);
    });
  });

  // -------------------------------------------------------------------
  describe("creerLot (EF-03, EF-09)", function () {
    it("crée un lot à l'état Créé avec son producteur et sa date", async function () {
      const { traceLot, producteur } = await deployer();

      const tx = await traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash);
      const date = await dateDuBloc(tx);

      const lot = await traceLot.getLot(REF);
      expect(lot.etat).to.equal(Etat.Cree);
      expect(lot.producteur).to.equal(producteur.address);
      expect(lot.dateCreation).to.equal(date);
    });

    it("stocke l'empreinte du document associé", async function () {
      const { traceLot, producteur } = await deployer();

      await traceLot.connect(producteur).creerLot(REF, EMPREINTE);

      expect((await traceLot.getLot(REF)).empreinteDocument).to.equal(EMPREINTE);
    });

    it("émet un événement avec la référence, l'acteur et le nouvel état (EF-07)", async function () {
      const { traceLot, producteur } = await deployer();

      await expect(traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash))
        .to.emit(traceLot, "EtapeDeclaree")
        .withArgs(REF, producteur.address, Etat.Cree);
    });

    it("refuse un appelant sans le rôle producteur (EF-08)", async function () {
      const { traceLot, transporteur } = await deployer();

      await expect(traceLot.connect(transporteur).creerLot(REF, ethers.ZeroHash))
        .to.be.revertedWithCustomError(traceLot, "RoleManquant")
        .withArgs(transporteur.address, PRODUCTEUR_ROLE);
    });

    it("refuse une référence déjà utilisée (RG-01)", async function () {
      const { traceLot, producteur } = await deployer();
      await traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash);

      await expect(traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash))
        .to.be.revertedWithCustomError(traceLot, "LotDejaExistant")
        .withArgs(REF);
    });
  });

  // -------------------------------------------------------------------
  describe("prendreEnCharge (EF-04)", function () {
    it("passe le lot En transit avec le transporteur et la date", async function () {
      const { traceLot, producteur, transporteur } = await deployer();
      await traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash);

      const tx = await traceLot.connect(transporteur).prendreEnCharge(REF);
      const date = await dateDuBloc(tx);

      const lot = await traceLot.getLot(REF);
      expect(lot.etat).to.equal(Etat.EnTransit);
      expect(lot.transporteur).to.equal(transporteur.address);
      expect(lot.datePriseEnCharge).to.equal(date);
    });

    it("émet un événement (EF-07)", async function () {
      const { traceLot, producteur, transporteur } = await deployer();
      await traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash);

      await expect(traceLot.connect(transporteur).prendreEnCharge(REF))
        .to.emit(traceLot, "EtapeDeclaree")
        .withArgs(REF, transporteur.address, Etat.EnTransit);
    });

    it("refuse un appelant sans le rôle transporteur", async function () {
      const { traceLot, producteur } = await deployer();
      await traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash);

      await expect(traceLot.connect(producteur).prendreEnCharge(REF))
        .to.be.revertedWithCustomError(traceLot, "RoleManquant")
        .withArgs(producteur.address, TRANSPORTEUR_ROLE);
    });

    it("refuse un lot inconnu", async function () {
      const { traceLot, transporteur } = await deployer();

      await expect(traceLot.connect(transporteur).prendreEnCharge(REF_INCONNUE))
        .to.be.revertedWithCustomError(traceLot, "LotInconnu")
        .withArgs(REF_INCONNUE);
    });

    it("refuse un lot déjà pris en charge (étape hors ordre, RG-03)", async function () {
      const { traceLot, producteur, transporteur } = await deployer();
      await traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash);
      await traceLot.connect(transporteur).prendreEnCharge(REF);

      await expect(traceLot.connect(transporteur).prendreEnCharge(REF))
        .to.be.revertedWithCustomError(traceLot, "EtapeHorsOrdre")
        .withArgs(REF, Etat.EnTransit);
    });
  });

  // -------------------------------------------------------------------
  describe("receptionner (EF-05)", function () {
    async function lotEnTransit() {
      const ctx = await deployer();
      await ctx.traceLot.connect(ctx.producteur).creerLot(REF, ethers.ZeroHash);
      await ctx.traceLot.connect(ctx.transporteur).prendreEnCharge(REF);
      return ctx;
    }

    it("passe le lot Livré avec le distributeur et la date", async function () {
      const { traceLot, distributeur } = await lotEnTransit();

      const tx = await traceLot.connect(distributeur).receptionner(REF);
      const date = await dateDuBloc(tx);

      const lot = await traceLot.getLot(REF);
      expect(lot.etat).to.equal(Etat.Livre);
      expect(lot.distributeur).to.equal(distributeur.address);
      expect(lot.dateLivraison).to.equal(date);
    });

    it("émet un événement (EF-07)", async function () {
      const { traceLot, distributeur } = await lotEnTransit();

      await expect(traceLot.connect(distributeur).receptionner(REF))
        .to.emit(traceLot, "EtapeDeclaree")
        .withArgs(REF, distributeur.address, Etat.Livre);
    });

    it("refuse un appelant sans le rôle distributeur", async function () {
      const { traceLot, transporteur } = await lotEnTransit();

      await expect(traceLot.connect(transporteur).receptionner(REF))
        .to.be.revertedWithCustomError(traceLot, "RoleManquant")
        .withArgs(transporteur.address, DISTRIBUTEUR_ROLE);
    });

    it("refuse un lot inconnu", async function () {
      const { traceLot, distributeur } = await deployer();

      await expect(traceLot.connect(distributeur).receptionner(REF_INCONNUE))
        .to.be.revertedWithCustomError(traceLot, "LotInconnu")
        .withArgs(REF_INCONNUE);
    });

    it("refuse un lot seulement créé : aucune étape ne peut être sautée (RG-02)", async function () {
      const { traceLot, producteur, distributeur } = await deployer();
      await traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash);

      await expect(traceLot.connect(distributeur).receptionner(REF))
        .to.be.revertedWithCustomError(traceLot, "EtapeHorsOrdre")
        .withArgs(REF, Etat.Cree);
    });

    it("refuse un lot déjà livré : pas de retour en arrière (RG-03)", async function () {
      const { traceLot, distributeur } = await lotEnTransit();
      await traceLot.connect(distributeur).receptionner(REF);

      await expect(traceLot.connect(distributeur).receptionner(REF))
        .to.be.revertedWithCustomError(traceLot, "EtapeHorsOrdre")
        .withArgs(REF, Etat.Livre);
    });
  });

  // -------------------------------------------------------------------
  describe("getLot (EF-06, RG-08)", function () {
    it("refuse une référence inconnue", async function () {
      const { traceLot } = await deployer();

      await expect(traceLot.getLot(REF_INCONNUE))
        .to.be.revertedWithCustomError(traceLot, "LotInconnu")
        .withArgs(REF_INCONNUE);
    });

    it("renvoie l'historique complet sans wallet ni rôle", async function () {
      const { traceLot, producteur, transporteur, distributeur, autre } = await deployer();
      await traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash);
      await traceLot.connect(transporteur).prendreEnCharge(REF);
      await traceLot.connect(distributeur).receptionner(REF);

      // Lecture par une adresse sans aucun rôle
      const lot = await traceLot.connect(autre).getLot(REF);

      expect(lot.etat).to.equal(Etat.Livre);
      expect(lot.producteur).to.equal(producteur.address);
      expect(lot.transporteur).to.equal(transporteur.address);
      expect(lot.distributeur).to.equal(distributeur.address);
      expect(lot.dateCreation).to.be.greaterThan(0n);
      expect(lot.datePriseEnCharge).to.be.greaterThanOrEqual(lot.dateCreation);
      expect(lot.dateLivraison).to.be.greaterThanOrEqual(lot.datePriseEnCharge);
    });

    it("laisse à zéro les étapes non encore franchies", async function () {
      const { traceLot, producteur } = await deployer();
      await traceLot.connect(producteur).creerLot(REF, ethers.ZeroHash);

      const lot = await traceLot.getLot(REF);

      expect(lot.transporteur).to.equal(ethers.ZeroAddress);
      expect(lot.distributeur).to.equal(ethers.ZeroAddress);
      expect(lot.datePriseEnCharge).to.equal(0n);
      expect(lot.dateLivraison).to.equal(0n);
    });
  });
});