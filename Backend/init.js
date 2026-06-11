const { createWalletClient, createPublicClient, http, parseAbi } = require("viem");
const { hardhat } = require("viem/chains");
const { privateKeyToAccount } = require("viem/accounts");
require("dotenv").config();

const adminAccount = privateKeyToAccount(process.env.ADMIN_PRIVATE_KEY);

const walletClient = createWalletClient({
  account: adminAccount,
  chain: hardhat,
  transport: http(process.env.HARDHAT_RPC),
});

const publicClient = createPublicClient({
  chain: hardhat,
  transport: http(process.env.HARDHAT_RPC),
});

const announcementAbi = parseAbi([
  "function grantProfessor(address account) external",
  "function PROFESSOR_ROLE() external view returns (bytes32)",
  "function revokeRole(bytes32 role, address account) external",
  "function totalAnnouncements() external view returns (uint256)",
]);

const documentAbi = parseAbi([
  "function grantProfessor(address account) external",
  "function PROFESSOR_ROLE() external view returns (bytes32)",
  "function revokeRole(bytes32 role, address account) external",
]);

const roleManagerAbi = parseAbi([
  "function assignProfessor(address account) external",
  "function assignStudent(address account, string group) external",
  "function PROFESSOR_ROLE() external view returns (bytes32)",
  "function revokeRole(bytes32 role, address account) external",
]);

// Comptes Hardhat locaux utilises pour la demo.
const PROFESSOR_ADDRESS = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const STUDENT_ADDRESS = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";

async function revokeProfessorIfNeeded(contractAddress, abi, label) {
  try {
    const role = await publicClient.readContract({
      address: contractAddress,
      abi,
      functionName: "PROFESSOR_ROLE",
    });
    await walletClient.writeContract({
      address: contractAddress,
      abi,
      functionName: "revokeRole",
      args: [role, STUDENT_ADDRESS],
    });
    console.log(`${label}: role Professor retire de l'etudiant si present`);
  } catch (e) {
    console.log(`${label} revoke:`, e.message.slice(0, 60));
  }
}

async function init() {
  await revokeProfessorIfNeeded(process.env.ROLE_MANAGER_ADDRESS, roleManagerAbi, "RoleManager");
  await revokeProfessorIfNeeded(process.env.ANNOUNCEMENT_LOG_ADDRESS, announcementAbi, "AnnouncementLog");
  await revokeProfessorIfNeeded(process.env.DOCUMENT_REGISTRY_ADDRESS, documentAbi, "DocumentRegistry");
  console.log("🔧 Initialisation des rôles...");

  try {
    await walletClient.writeContract({
      address: process.env.ROLE_MANAGER_ADDRESS,
      abi: roleManagerAbi,
      functionName: "assignProfessor",
      args: [PROFESSOR_ADDRESS],
    });
    console.log("✅ RoleManager: professeur assigné");
  } catch (e) {
    console.log("⚠️  RoleManager:", e.message.slice(0, 60));
  }

  try {
    await walletClient.writeContract({
      address: process.env.ROLE_MANAGER_ADDRESS,
      abi: roleManagerAbi,
      functionName: "assignStudent",
      args: [STUDENT_ADDRESS, "MF1"],
    });
    console.log("RoleManager: etudiant assigne");
  } catch (e) {
    console.log("RoleManager student:", e.message.slice(0, 60));
  }

  try {
    await walletClient.writeContract({
      address: process.env.ANNOUNCEMENT_LOG_ADDRESS,
      abi: announcementAbi,
      functionName: "grantProfessor",
      args: [PROFESSOR_ADDRESS],
    });
    console.log("✅ AnnouncementLog: rôle accordé");
  } catch (e) {
    console.log("⚠️  AnnouncementLog:", e.message.slice(0, 60));
  }

  try {
    await walletClient.writeContract({
      address: process.env.DOCUMENT_REGISTRY_ADDRESS,
      abi: documentAbi,
      functionName: "grantProfessor",
      args: [PROFESSOR_ADDRESS],
    });
    console.log("✅ DocumentRegistry: rôle accordé");
  } catch (e) {
    console.log("⚠️  DocumentRegistry:", e.message.slice(0, 60));
  }

  // Vérifie combien d'annonces existent
  try {
    const total = await publicClient.readContract({
      address: process.env.ANNOUNCEMENT_LOG_ADDRESS,
      abi: announcementAbi,
      functionName: "totalAnnouncements",
    });
    console.log(`📢 Annonces sur la blockchain: ${total}`);
  } catch (e) {
    console.log("⚠️  Vérification annonces:", e.message.slice(0, 60));
  }

  console.log("🚀 Initialisation terminée !");
}

init();
