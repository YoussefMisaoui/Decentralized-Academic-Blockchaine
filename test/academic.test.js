const { expect } = require("chai");
const hre = require("hardhat");

describe("Academic Smart Contracts", function () {
  let roleManager, announcementLog, documentRegistry, acknowledgmentLog;
  let admin, professor, student1, student2;

  beforeEach(async function () {
    [admin, professor, student1, student2] = await hre.ethers.getSigners();

    const RoleManager = await hre.ethers.getContractFactory("RoleManager");
    roleManager = await RoleManager.deploy();

    const AnnouncementLog = await hre.ethers.getContractFactory("AnnouncementLog");
    announcementLog = await AnnouncementLog.deploy();

    const DocumentRegistry = await hre.ethers.getContractFactory("DocumentRegistry");
    documentRegistry = await DocumentRegistry.deploy();

    const AcknowledgmentLog = await hre.ethers.getContractFactory("AcknowledgmentLog");
    acknowledgmentLog = await AcknowledgmentLog.deploy();

    await announcementLog.grantProfessor(professor.address);
    await documentRegistry.grantProfessor(professor.address);
  });

  // ── RoleManager ──────────────────────────────────────────
  describe("RoleManager", function () {
    it("✅ Admin peut assigner un professeur", async function () {
      await roleManager.assignProfessor(professor.address);
      const PROFESSOR_ROLE = await roleManager.PROFESSOR_ROLE();
      expect(await roleManager.hasRole(PROFESSOR_ROLE, professor.address)).to.be.true;
    });

    it("✅ Admin peut assigner un étudiant avec groupe", async function () {
      await roleManager.assignStudent(student1.address, "MF1");
      expect(await roleManager.getGroup(student1.address)).to.equal("MF1");
    });

    it("❌ Non-admin ne peut pas assigner un rôle", async function () {
      await expect(
        roleManager.connect(student1).assignProfessor(professor.address)
      ).to.be.reverted;
    });
  });

  // ── AnnouncementLog ──────────────────────────────────────
  describe("AnnouncementLog", function () {
    const hash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("Examen le 20 juin"));

    it("✅ Professeur peut publier une annonce", async function () {
      await expect(
        announcementLog.connect(professor).publish(hash, "exam", "MF1")
      ).to.emit(announcementLog, "AnnouncementPublished");
    });

    it("❌ Étudiant ne peut PAS publier", async function () {
      await expect(
        announcementLog.connect(student1).publish(hash, "exam", "MF1")
      ).to.be.reverted;
    });

    it("✅ Hash correct → vérification OK", async function () {
      await announcementLog.connect(professor).publish(hash, "exam", "MF1");
      expect(await announcementLog.verify(0, hash)).to.be.true;
    });

    it("❌ Hash falsifié → vérification échoue", async function () {
      await announcementLog.connect(professor).publish(hash, "exam", "MF1");
      const fakeHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("Faux contenu"));
      expect(await announcementLog.verify(0, fakeHash)).to.be.false;
    });
  });

  // ── DocumentRegistry ─────────────────────────────────────
  describe("DocumentRegistry", function () {
    const fileHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("contenu-pdf"));

    it("✅ Professeur peut enregistrer un document", async function () {
      await expect(
        documentRegistry.connect(professor).register(fileHash, "cours.pdf", "all")
      ).to.emit(documentRegistry, "DocumentRegistered");
    });

    it("❌ Étudiant ne peut PAS enregistrer", async function () {
      await expect(
        documentRegistry.connect(student1).register(fileHash, "cours.pdf", "all")
      ).to.be.reverted;
    });

    it("✅ Document valide → vérification OK", async function () {
      await documentRegistry.connect(professor).register(fileHash, "cours.pdf", "all");
      expect(await documentRegistry.verifyDocument(0, fileHash)).to.be.true;
    });

    it("❌ Document falsifié → vérification échoue", async function () {
      await documentRegistry.connect(professor).register(fileHash, "cours.pdf", "all");
      const fakeHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("fichier-modifie"));
      expect(await documentRegistry.verifyDocument(0, fakeHash)).to.be.false;
    });
  });

  // ── AcknowledgmentLog ────────────────────────────────────
  describe("AcknowledgmentLog", function () {
    it("✅ Étudiant peut signer qu'il a lu", async function () {
      await expect(
        acknowledgmentLog.connect(student1).acknowledge(0)
      ).to.emit(acknowledgmentLog, "Acknowledged");
    });

    it("❌ Étudiant ne peut PAS signer deux fois", async function () {
      await acknowledgmentLog.connect(student1).acknowledge(0);
      await expect(
        acknowledgmentLog.connect(student1).acknowledge(0)
      ).to.be.revertedWith("Already acknowledged");
    });

    it("✅ Étudiant qui a lu → true", async function () {
      await acknowledgmentLog.connect(student1).acknowledge(0);
      expect(await acknowledgmentLog.hasAcknowledged(0, student1.address)).to.be.true;
    });

    it("✅ Étudiant qui n'a pas lu → false", async function () {
      expect(await acknowledgmentLog.hasAcknowledged(0, student2.address)).to.be.false;
    });
  });
});