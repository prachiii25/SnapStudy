/* global process */
const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
  console.error("Set GEMINI_API_KEY before listing models.");
  process.exit(1);
}

async function listModels() {
  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": API_KEY },
    });
    if (!response.ok) throw new Error(`Gemini returned HTTP ${response.status}.`);
    const data = await response.json();
    console.log("Available Models:");
    data.models.forEach(m => console.log(m.name));
  } catch (e) {
    console.error("Error listing models:", e);
    process.exitCode = 1;
  }
}

listModels();
