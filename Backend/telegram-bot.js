const TelegramBot = require("node-telegram-bot-api");
const axios = require("axios");
require("dotenv").config();

const API_BASE_URL = "http://localhost:3000";
const TELEGRAM_PARSE_MODE = "Markdown";

let botInstance = null;

// Echappe les caracteres qui peuvent casser le Markdown Telegram.
function escapeMarkdown(value) {
  return String(value ?? "").replace(/([_*`[\]])/g, "\\$1");
}

// Convertit le timestamp blockchain en date lisible.
function formatDate(timestamp) {
  if (!timestamp) return "Date inconnue";
  return new Date(Number(timestamp) * 1000).toLocaleString("fr-FR");
}

async function sendMarkdown(bot, chatId, message) {
  await bot.sendMessage(chatId, message, { parse_mode: TELEGRAM_PARSE_MODE });
}

async function handleStart(bot, chatId) {
  const message = [
    "*Bienvenue sur le bot Academic Blockchain*",
    "",
    "Ce bot permet de consulter les annonces publiees sur la blockchain locale et de poser des questions a l'assistant IA.",
    "",
    "Utilisez /aide pour voir toutes les commandes disponibles.",
  ].join("\n");

  await sendMarkdown(bot, chatId, message);
}

async function handleHelp(bot, chatId) {
  const message = [
    "*Commandes disponibles*",
    "",
    "`/start` - Afficher le message de bienvenue",
    "`/annonces` - Afficher toutes les annonces on-chain",
    "`/question <texte>` - Poser une question a l'assistant IA",
    "`/status` - Afficher l'etat du systeme",
    "`/aide` - Afficher cette aide",
  ].join("\n");

  await sendMarkdown(bot, chatId, message);
}

async function handleAnnouncements(bot, chatId) {
  try {
    const { data } = await axios.get(`${API_BASE_URL}/api/announcements`);

    if (!data.success) {
      await sendMarkdown(bot, chatId, "Impossible de charger les annonces pour le moment.");
      return;
    }

    const announcements = data.announcements || [];
    if (announcements.length === 0) {
      await sendMarkdown(bot, chatId, "Aucune annonce n'est encore publiee sur la blockchain.");
      return;
    }

    const message = announcements.map((announcement) => {
      const id = escapeMarkdown(announcement.id);
      const category = escapeMarkdown(announcement.category);
      const group = escapeMarkdown(announcement.targetGroup);
      const hash = escapeMarkdown(announcement.contentHash);

      return [
        `📢 #${id} | ${category} | ${group}`,
        `📅 ${formatDate(announcement.timestamp)}`,
        `🔐 Hash: ${hash}`,
      ].join("\n");
    }).join("\n\n");

    await sendMarkdown(bot, chatId, message);
  } catch (err) {
    console.error("Erreur Telegram /annonces:", err.message);
    await sendMarkdown(
      bot,
      chatId,
      "Erreur de connexion avec le backend. Verifiez que le serveur Express est lance sur `http://localhost:3000`."
    );
  }
}

async function handleQuestion(bot, chatId, question) {
  try {
    if (!question || question.trim().length === 0) {
      await sendMarkdown(
        bot,
        chatId,
        "Veuillez ecrire une question apres la commande.\n\nExemple: `/question Quand est le prochain examen ?`"
      );
      return;
    }

    const { data } = await axios.post(`${API_BASE_URL}/api/chat`, {
      message: question.trim(),
    });

    const response = data.response || data.error || "L'assistant IA n'a pas retourne de reponse.";
    await sendMarkdown(bot, chatId, escapeMarkdown(response));
  } catch (err) {
    console.error("Erreur Telegram /question:", err.message);
    await sendMarkdown(
      bot,
      chatId,
      "Impossible de contacter l'assistant IA pour le moment. Verifiez le backend et Ollama/Mistral."
    );
  }
}

async function handleStatus(bot, chatId) {
  try {
    const { data } = await axios.get(`${API_BASE_URL}/api/announcements`);

    if (!data.success) {
      await sendMarkdown(bot, chatId, "Le backend repond, mais les statistiques ne sont pas disponibles.");
      return;
    }

    const count = (data.announcements || []).length;
    const message = [
      "*Statut du systeme*",
      "",
      `Backend: actif sur \`${API_BASE_URL}\``,
      `Annonces on-chain: *${count}*`,
    ].join("\n");

    await sendMarkdown(bot, chatId, message);
  } catch (err) {
    console.error("Erreur Telegram /status:", err.message);
    await sendMarkdown(
      bot,
      chatId,
      "Le backend ne semble pas disponible. Lancez le serveur Express avant d'utiliser le bot."
    );
  }
}

function startBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;

  if (!token) {
    console.warn("TELEGRAM_BOT_TOKEN non defini. Initialisation du bot Telegram ignoree.");
    return null;
  }

  if (botInstance) {
    return botInstance;
  }

  const bot = new TelegramBot(token, { polling: true });
  botInstance = bot;

  bot.onText(/^\/start$/, async (msg) => {
    try {
      await handleStart(bot, msg.chat.id);
    } catch (err) {
      console.error("Erreur Telegram /start:", err.message);
    }
  });

  bot.onText(/^\/aide$/, async (msg) => {
    try {
      await handleHelp(bot, msg.chat.id);
    } catch (err) {
      console.error("Erreur Telegram /aide:", err.message);
    }
  });

  bot.onText(/^\/annonces$/, async (msg) => {
    await handleAnnouncements(bot, msg.chat.id);
  });

  bot.onText(/^\/question(?:\s+(.+))?$/, async (msg, match) => {
    await handleQuestion(bot, msg.chat.id, match?.[1]);
  });

  bot.onText(/^\/status$/, async (msg) => {
    await handleStatus(bot, msg.chat.id);
  });

  bot.on("polling_error", (err) => {
    console.error("Erreur polling Telegram:", err.message);
  });

  console.log("Bot Telegram demarre en mode polling.");
  return bot;
}

module.exports = { startBot };
