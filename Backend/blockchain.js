const { createPublicClient, createWalletClient, http, keccak256, toBytes } = require("viem");
const { hardhat } = require("viem/chains");
const { privateKeyToAccount } = require("viem/accounts");
require("dotenv").config();

const publicClient = createPublicClient({
  chain: hardhat,
  transport: http(process.env.HARDHAT_RPC),
});

const adminAccount = privateKeyToAccount(process.env.ADMIN_PRIVATE_KEY);
const walletClient = createWalletClient({
  account: adminAccount,
  chain: hardhat,
  transport: http(process.env.HARDHAT_RPC),
});

const roleManagerAbi = [
  { name: "assignProfessor", type: "function", inputs: [{ name: "account", type: "address" }], outputs: [], stateMutability: "nonpayable" },
  { name: "assignStudent",   type: "function", inputs: [{ name: "account", type: "address" }, { name: "group", type: "string" }], outputs: [], stateMutability: "nonpayable" },
  { name: "getGroup",        type: "function", inputs: [{ name: "account", type: "address" }], outputs: [{ type: "string" }], stateMutability: "view" },
  { name: "PROFESSOR_ROLE",  type: "function", inputs: [], outputs: [{ type: "bytes32" }], stateMutability: "view" },
  { name: "STUDENT_ROLE",    type: "function", inputs: [], outputs: [{ type: "bytes32" }], stateMutability: "view" },
  { name: "hasRole",         type: "function", inputs: [{ name: "role", type: "bytes32" }, { name: "account", type: "address" }], outputs: [{ type: "bool" }], stateMutability: "view" },
];

const announcementAbi = [
  { name: "grantProfessor",     type: "function", inputs: [{ name: "account", type: "address" }], outputs: [], stateMutability: "nonpayable" },
  { name: "totalAnnouncements", type: "function", inputs: [], outputs: [{ type: "uint256" }], stateMutability: "view" },
  {
    name: "publish", type: "function",
    inputs: [
      { name: "contentHash",  type: "bytes32" },
      { name: "category",     type: "string"  },
      { name: "targetGroup",  type: "string"  },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    // ✅ FIX : le contrat retourne une struct → on déclare un tuple
    name: "getAnnouncement", type: "function",
    inputs: [{ name: "id", type: "uint256" }],
    outputs: [{
      type: "tuple",
      components: [
        { name: "contentHash",  type: "bytes32" },
        { name: "category",     type: "string"  },
        { name: "targetGroup",  type: "string"  },
        { name: "timestamp",    type: "uint256" },
        { name: "publisher",    type: "address" },
      ],
    }],
    stateMutability: "view",
  },
  {
    name: "verify", type: "function",
    inputs: [{ name: "id", type: "uint256" }, { name: "contentHash", type: "bytes32" }],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
];

const documentAbi = [
  { name: "grantProfessor", type: "function", inputs: [{ name: "account", type: "address" }], outputs: [], stateMutability: "nonpayable" },
  {
    name: "register", type: "function",
    inputs: [
      { name: "fileHash",    type: "bytes32" },
      { name: "fileName",    type: "string"  },
      { name: "targetGroup", type: "string"  },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    name: "verifyDocument", type: "function",
    inputs: [{ name: "id", type: "uint256" }, { name: "fileHash", type: "bytes32" }],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
];

const acknowledgmentAbi = [
  { name: "acknowledge",     type: "function", inputs: [{ name: "announcementId", type: "uint256" }], outputs: [], stateMutability: "nonpayable" },
  { name: "hasAcknowledged", type: "function", inputs: [{ name: "announcementId", type: "uint256" }, { name: "student", type: "address" }], outputs: [{ type: "bool" }], stateMutability: "view" },
];

const addresses = {
  roleManager      : process.env.ROLE_MANAGER_ADDRESS,
  announcementLog  : process.env.ANNOUNCEMENT_LOG_ADDRESS,
  documentRegistry : process.env.DOCUMENT_REGISTRY_ADDRESS,
  acknowledgmentLog: process.env.ACKNOWLEDGMENT_LOG_ADDRESS,
};

// ── Rôles ────────────────────────────────────────────────────────────────────

async function assignProfessor(address) {
  return await walletClient.writeContract({
    address: addresses.roleManager,
    abi: roleManagerAbi,
    functionName: "assignProfessor",
    args: [address],
  });
}

async function assignStudent(address, group) {
  return await walletClient.writeContract({
    address: addresses.roleManager,
    abi: roleManagerAbi,
    functionName: "assignStudent",
    args: [address, group],
  });
}

async function getGroup(address) {
  return await publicClient.readContract({
    address: addresses.roleManager,
    abi: roleManagerAbi,
    functionName: "getGroup",
    args: [address],
  });
}

async function getRole(address) {
  const professorRole = await publicClient.readContract({
    address: addresses.roleManager,
    abi: roleManagerAbi,
    functionName: "PROFESSOR_ROLE",
  });
  const studentRole = await publicClient.readContract({
    address: addresses.roleManager,
    abi: roleManagerAbi,
    functionName: "STUDENT_ROLE",
  });
  const isProfessor = await publicClient.readContract({
    address: addresses.roleManager,
    abi: roleManagerAbi,
    functionName: "hasRole",
    args: [professorRole, address],
  });
  const isStudent = await publicClient.readContract({
    address: addresses.roleManager,
    abi: roleManagerAbi,
    functionName: "hasRole",
    args: [studentRole, address],
  });

  if (isProfessor) return "Professor";
  if (isStudent) return "Student";
  return "None";
}

function getClientConfig() {
  return {
    network: {
      name: "Hardhat Local",
      chainId: 31337,
      chainIdHex: "0x7a69",
      rpcUrl: process.env.HARDHAT_RPC || "http://127.0.0.1:8545",
      nativeCurrency: { name: "Ethereum", symbol: "ETH", decimals: 18 },
    },
    addresses,
    abi: {
      roleManager: roleManagerAbi,
      announcementLog: announcementAbi,
      documentRegistry: documentAbi,
      acknowledgmentLog: acknowledgmentAbi,
    },
  };
}

// ── Annonces ─────────────────────────────────────────────────────────────────

async function publishAnnouncement(content, category, targetGroup, professorPrivateKey) {
  const contentHash = keccak256(toBytes(content));
  const profAccount = privateKeyToAccount(professorPrivateKey);
  const profClient  = createWalletClient({
    account: profAccount,
    chain: hardhat,
    transport: http(process.env.HARDHAT_RPC),
  });
  const txHash = await profClient.writeContract({
    address: addresses.announcementLog,
    abi: announcementAbi,
    functionName: "publish",
    args: [contentHash, category, targetGroup],
  });
  return { txHash, contentHash };
}

async function getAnnouncements() {
  const total = await publicClient.readContract({
    address: addresses.announcementLog,
    abi: announcementAbi,
    functionName: "totalAnnouncements",
  });

  console.log("Total annonces:", Number(total));

  const announcements = [];
  for (let i = 0; i < Number(total); i++) {
    // ✅ FIX : viem retourne le tuple comme un objet à l'index [0]
    const result = await publicClient.readContract({
      address: addresses.announcementLog,
      abi: announcementAbi,
      functionName: "getAnnouncement",
      args: [BigInt(i)],
    });
    const a = result[0] ?? result; // compatibilité selon version viem
    announcements.push({
      id          : i,
      contentHash : a.contentHash,
      category    : a.category,
      targetGroup : a.targetGroup,
      timestamp   : Number(a.timestamp),
      publisher   : a.publisher,
    });
  }
  return announcements;
}

async function verifyAnnouncement(id, content) {
  const contentHash = keccak256(toBytes(content));
  return await publicClient.readContract({
    address: addresses.announcementLog,
    abi: announcementAbi,
    functionName: "verify",
    args: [BigInt(id), contentHash],
  });
}

// ── Droits professeur sur les contrats ───────────────────────────────────────

async function grantProfessorOnContracts(address) {
  await walletClient.writeContract({
    address: addresses.announcementLog,
    abi: announcementAbi,
    functionName: "grantProfessor",
    args: [address],
  });
  await walletClient.writeContract({
    address: addresses.documentRegistry,
    abi: documentAbi,
    functionName: "grantProfessor",
    args: [address],
  });
}

module.exports = {
  assignProfessor,
  assignStudent,
  getGroup,
  getRole,
  getClientConfig,
  publishAnnouncement,
  getAnnouncements,
  verifyAnnouncement,
  grantProfessorOnContracts,
};
