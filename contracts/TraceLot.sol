// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title TraceLot
/// @notice Registre de traçabilité de lots partagé entre producteurs,
///         transporteurs et distributeurs.
/// @dev Un lot suit toujours le cycle Créé -> En transit -> Livré (RG-02).
///      Aucune fonction ne permet de modifier ou de supprimer une étape déjà
///      déclarée (RG-03). L'administrateur est le compte qui déploie le contrat
///      (RG-05). La référence d'un lot est un bytes32 (31 caractères max côté
///      front, voir ethers.encodeBytes32String) : aucune donnée personnelle
///      ne doit y figurer (RG-09).
contract TraceLot is AccessControl {
    // ---------------------------------------------------------------------
    // Rôles (EF-01, EF-02). L'administrateur utilise DEFAULT_ADMIN_ROLE.
    // ---------------------------------------------------------------------
    bytes32 public constant PRODUCTEUR_ROLE = keccak256("PRODUCTEUR_ROLE");
    bytes32 public constant TRANSPORTEUR_ROLE = keccak256("TRANSPORTEUR_ROLE");
    bytes32 public constant DISTRIBUTEUR_ROLE = keccak256("DISTRIBUTEUR_ROLE");

    // ---------------------------------------------------------------------
    // Lots
    // ---------------------------------------------------------------------

    /// @dev Inexistant (0) est la valeur par défaut d'un mapping : elle permet
    ///      de détecter un lot inconnu sans stockage supplémentaire.
    enum Etat {
        Inexistant,
        Cree,
        EnTransit,
        Livre
    }

    /// @dev Le minimum de données est stocké (ENF-07) : états, acteurs, dates
    ///      et éventuellement l'empreinte d'un document (EF-09).
    struct Lot {
        Etat etat;
        uint64 dateCreation;
        uint64 datePriseEnCharge;
        uint64 dateLivraison;
        address producteur;
        address transporteur;
        address distributeur;
        bytes32 empreinteDocument;
    }

    /// @dev Pas de tableau de lots : l'accès par mapping évite toute boucle
    ///      sur une liste qui grandit (ENF-03).
    mapping(bytes32 refLot => Lot) private _lots;

    // ---------------------------------------------------------------------
    // Événements (EF-07)
    // ---------------------------------------------------------------------

    /// @notice Émis à chaque étape : création, prise en charge, livraison.
    event EtapeDeclaree(bytes32 indexed refLot, address indexed acteur, Etat nouvelEtat);

    // ---------------------------------------------------------------------
    // Erreurs personnalisées (EF-08)
    // ---------------------------------------------------------------------

    /// @notice L'appelant n'a pas le rôle requis pour cette étape.
    error RoleManquant(address compte, bytes32 role);
    /// @notice Aucun lot n'existe avec cette référence.
    error LotInconnu(bytes32 refLot);
    /// @notice Un lot existe déjà avec cette référence (RG-01).
    error LotDejaExistant(bytes32 refLot);
    /// @notice L'étape demandée ne suit pas l'état actuel du lot (RG-02).
    error EtapeHorsOrdre(bytes32 refLot, Etat etatActuel);

    constructor() {
        // Le déployeur devient administrateur (RG-05).
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    /// @dev Vérifie le rôle de l'appelant avec msg.sender, jamais tx.origin (ENF-01).
    modifier seulementRole(bytes32 role) {
        if (!hasRole(role, msg.sender)) {
            revert RoleManquant(msg.sender, role);
        }
        _;
    }

    // ---------------------------------------------------------------------
    // Écritures : une fonction par étape
    // ---------------------------------------------------------------------

    /// @notice Un producteur crée un lot (EF-03).
    /// @param refLot Référence unique du lot.
    /// @param empreinteDocument Empreinte keccak256 d'un document hors chaîne,
    ///        ou bytes32(0) s'il n'y en a pas (EF-09, facultatif).
    function creerLot(
        bytes32 refLot,
        bytes32 empreinteDocument
    ) external seulementRole(PRODUCTEUR_ROLE) {
        // Vérifier
        Lot storage lot = _lots[refLot];
        if (lot.etat != Etat.Inexistant) {
            revert LotDejaExistant(refLot);
        }

        // Modifier l'état
        lot.etat = Etat.Cree;
        lot.producteur = msg.sender;
        lot.dateCreation = uint64(block.timestamp); // RG-07
        lot.empreinteDocument = empreinteDocument;

        // Aucune interaction externe : on se contente d'émettre l'événement.
        emit EtapeDeclaree(refLot, msg.sender, Etat.Cree);
    }

    /// @notice Un transporteur prend en charge un lot créé (EF-04).
    function prendreEnCharge(bytes32 refLot) external seulementRole(TRANSPORTEUR_ROLE) {
        Lot storage lot = _lots[refLot];
        _verifierEtat(refLot, lot.etat, Etat.Cree);

        lot.etat = Etat.EnTransit;
        lot.transporteur = msg.sender;
        lot.datePriseEnCharge = uint64(block.timestamp);

        emit EtapeDeclaree(refLot, msg.sender, Etat.EnTransit);
    }

    /// @notice Un distributeur réceptionne un lot en transit (EF-05).
    function receptionner(bytes32 refLot) external seulementRole(DISTRIBUTEUR_ROLE) {
        Lot storage lot = _lots[refLot];
        _verifierEtat(refLot, lot.etat, Etat.EnTransit);

        lot.etat = Etat.Livre;
        lot.distributeur = msg.sender;
        lot.dateLivraison = uint64(block.timestamp);

        emit EtapeDeclaree(refLot, msg.sender, Etat.Livre);
    }

    // ---------------------------------------------------------------------
    // Lecture, gratuite et ouverte à tous (EF-06, RG-08)
    // ---------------------------------------------------------------------

    /// @notice Renvoie l'état courant d'un lot, les acteurs et les dates de
    ///         chaque étape franchie. Les champs des étapes non atteintes
    ///         valent 0 (adresse nulle ou date nulle).
    function getLot(bytes32 refLot) external view returns (Lot memory) {
        Lot memory lot = _lots[refLot];
        if (lot.etat == Etat.Inexistant) {
            revert LotInconnu(refLot);
        }
        return lot;
    }

    // ---------------------------------------------------------------------
    // Interne
    // ---------------------------------------------------------------------

    /// @dev Refuse un lot inconnu, puis une étape qui ne suit pas l'état attendu.
    function _verifierEtat(bytes32 refLot, Etat etatActuel, Etat etatAttendu) private pure {
        if (etatActuel == Etat.Inexistant) {
            revert LotInconnu(refLot);
        }
        if (etatActuel != etatAttendu) {
            revert EtapeHorsOrdre(refLot, etatActuel);
        }
    }
}