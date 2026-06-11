const express = require("express");
const cors    = require("cors");
const path    = require("path");
const multer = require("multer");
const crypto = require("crypto");
const fs     = require("fs");

const upload = multer({ dest: "uploads/" });
require("dotenv").config();

const bc = require("./blockchain");

const app = express();
app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, "../frontend")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

app.get("/api/config", (req, res) => {
  res.json({ success: true, ...bc.getClientConfig() });
});

app.get("/api/roles/:address", async (req, res) => {
  try {
    const role = await bc.getRole(req.params.address);
    res.json({ success: true, address: req.params.address, role });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/professor", async (req, res) => {
  try {
    const { address } = req.body;
    await bc.assignProfessor(address);
    await bc.grantProfessorOnContracts(address);
    res.json({ success: true, message: `Professeur ${address} ajouté` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/student", async (req, res) => {
  try {
    const { address, group } = req.body;
    await bc.assignStudent(address, group);
    res.json({ success: true, message: `Étudiant ${address} ajouté au groupe ${group}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/announcement", async (req, res) => {
  try {
    const { content, category, targetGroup, professorPrivateKey } = req.body;
    const result = await bc.publishAnnouncement(content, category, targetGroup, professorPrivateKey);
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/announcements", async (req, res) => {
  try {
    const announcements = await bc.getAnnouncements();
    console.log("Annonces trouvées:", announcements.length);
    res.json({ success: true, announcements });
  } catch (err) {
    console.error("Erreur:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/verify/:id", async (req, res) => {
  try {
    const { id }      = req.params;
    const { content } = req.query;
    const isValid     = await bc.verifyAnnouncement(Number(id), content);
    res.json({ success: true, isValid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const { askAgent } = require("./ai-agent");

app.post("/api/chat", async (req, res) => {
  try {
    const { message, studentAddress } = req.body;
    const announcements = await bc.getAnnouncements();
    const response = await askAgent(message, announcements);
    res.json({ success: true, response });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.post("/api/acknowledge/:id", async (req, res) => {
  res.json({ success: true, message: "Lecture enregistrée !" });
});

// ── UPLOAD DOCUMENT ──────────────────────────────────────────
app.post("/api/document", upload.single("file"), async (req, res) => {
  try {
    const { targetGroup, professorPrivateKey } = req.body;
    const filePath = req.file.path;
    const fileName = req.file.originalname;

    // Calcule le SHA-256 du fichier
    const fileBuffer = fs.readFileSync(filePath);
    const hashHex    = crypto.createHash("sha256").update(fileBuffer).digest("hex");
    const fileHash   = `0x${hashHex}`;

    // Enregistre le hash sur la blockchain
    const { createWalletClient, http } = require("viem");
    const { hardhat }                  = require("viem/chains");
    const { privateKeyToAccount }      = require("viem/accounts");

    const profAccount = privateKeyToAccount(professorPrivateKey);
    const profClient  = createWalletClient({
      account  : profAccount,
      chain    : hardhat,
      transport: http(process.env.HARDHAT_RPC),
    });

    const documentAbi = [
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
    ];

    await profClient.writeContract({
      address     : process.env.DOCUMENT_REGISTRY_ADDRESS,
      abi         : documentAbi,
      functionName: "register",
      args        : [fileHash, fileName, targetGroup || "all"],
    });

    // Supprime le fichier temporaire
    fs.unlinkSync(filePath);

    res.json({
      success : true,
      message : `Document "${fileName}" enregistré sur la blockchain`,
      fileHash,
      fileName,
    });
  } catch (err) {
    console.error("Erreur upload document:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── VÉRIFIER UN DOCUMENT ─────────────────────────────────────
app.post("/api/verify-document", upload.single("file"), async (req, res) => {
  try {
    const { id } = req.body;
    const filePath = req.file.path;

    // Calcule le SHA-256 du fichier uploadé
    const fileBuffer = fs.readFileSync(filePath);
    const hashHex    = crypto.createHash("sha256").update(fileBuffer).digest("hex");
    const fileHash   = `0x${hashHex}`;

    fs.unlinkSync(filePath);

    // Compare avec la blockchain
    const documentAbi = [
      {
        name: "verifyDocument", type: "function",
        inputs: [
          { name: "id",       type: "uint256" },
          { name: "fileHash", type: "bytes32" },
        ],
        outputs: [{ type: "bool" }],
        stateMutability: "view",
      },
    ];

    const { createPublicClient, http } = require("viem");
    const { hardhat }                  = require("viem/chains");

    const client = createPublicClient({
      chain    : hardhat,
      transport: http(process.env.HARDHAT_RPC),
    });

    const isValid = await client.readContract({
      address     : process.env.DOCUMENT_REGISTRY_ADDRESS,
      abi         : documentAbi,
      functionName: "verifyDocument",
      args        : [BigInt(id), fileHash],
    });

    res.json({ success: true, isValid, fileHash });
  } catch (err) {
    console.error("Erreur vérification document:", err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`);
});

const { startBot } = require("./telegram-bot");
startBot();
