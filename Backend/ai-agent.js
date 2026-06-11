const ollama = require("ollama").default;

async function askAgent(question, announcements) {
  // Prépare le contexte avec les annonces
  let context = "Tu es un assistant académique. Voici les annonces disponibles :\n\n";

  if (announcements.length === 0) {
    context += "Aucune annonce disponible pour le moment.\n";
  } else {
    announcements.forEach((a, i) => {
      const date = new Date(a.timestamp * 1000).toLocaleString("fr-FR");
      context += `Annonce #${i + 1}:\n`;
      context += `- Catégorie: ${a.category}\n`;
      context += `- Groupe: ${a.targetGroup}\n`;
      context += `- Date: ${date}\n`;
      context += `- Hash (preuve blockchain): ${a.contentHash}\n\n`;
    });
  }

  context += "\nRéponds en français de manière claire et concise.";

  try {
    const response = await ollama.chat({
      model: "mistral",
      messages: [
        { role: "system", content: context },
        { role: "user",   content: question },
      ],
    });

    return response.message.content;
  } catch (err) {
    console.error("Erreur Ollama:", err.message);
    return "❌ L'agent IA n'est pas disponible. Assurez-vous qu'Ollama tourne.";
  }
}

module.exports = { askAgent };