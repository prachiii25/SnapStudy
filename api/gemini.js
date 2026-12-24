import { GoogleGenerativeAI } from "@google/generative-ai";

const MODEL_NAME = "gemini-2.5-flash";
const QUIZ_LENGTH = 5;

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }
  if (typeof req.body === "string") {
    return req.body ? JSON.parse(req.body) : {};
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

function buildQuizPrompt(topicTitle, subjectName, topicNotes, masteryLevel) {
  let difficultyDescription;
  if (masteryLevel <= 2) {
    difficultyDescription =
      "Focus on the basics and foundational definitions. Make the questions relatively easy and straightforward.";
  } else if (masteryLevel === 3) {
    difficultyDescription =
      "Focus on intermediate concepts and application. Make the questions moderately challenging.";
  } else {
    difficultyDescription =
      "Focus on advanced concepts, edge cases, and tricky scenarios. The student has high mastery, so make the questions difficult and thought-provoking.";
  }

  return `
    You are an expert tutor creating a practice quiz for a student studying "${subjectName}".
    The specific topic is "${topicTitle}".
    
    Here are the study notes the student just read for context:
    """
    ${topicNotes || "No notes context needed. Generate based on the topic."}
    """

    Generate exactly ${QUIZ_LENGTH} multiple choice questions.
    
    DIFFICULTY LEVEL ADJUSTMENT:
    The student's current mastery level is ${masteryLevel} out of 5.
    ${difficultyDescription}

    CRITICAL INSTRUCTIONS FOR OUTPUT FORMAT:
    You must respond ONLY with a raw JSON array of objects. Do not include markdown formatting, code blocks like \`\`\`json, or conversational text.
    
    The JSON structure MUST look exactly like this:
    [
      {
        "question": "The text of the question?",
        "options": ["Option A", "Option B", "Option C", "Option D"],
        "correctIndex": 0,
        "explanation": "Why Option A is correct."
      }
    ]
  `;
}

function buildNotesPrompt(topicTitle, subjectName, masteryLevel) {
  let levelInstructions;
  switch (masteryLevel) {
    case 1:
      levelInstructions =
        "Target audience: Absolute Beginner. Use simple analogies, avoid complex jargon, and provide extremely foundational definitions. Keep the tone encouraging.";
      break;
    case 2:
      levelInstructions =
        "Target audience: Novice. Expand on the basics with practical examples and standard use cases. Introduce technical terms but explain them clearly.";
      break;
    case 3:
      levelInstructions =
        "Target audience: Intermediate. Focus on technical implementation, standard algorithms, rules, and common pitfalls. Assume they know the basics.";
      break;
    case 4:
      levelInstructions =
        "Target audience: Advanced. Dive deep into complex scenarios, optimizations, performance tradeoffs, and advanced techniques.";
      break;
    case 5:
    default:
      levelInstructions =
        "Target audience: Elite Master. Focus on edge cases, mathematical proofs (if applicable), deep architectural tradeoffs, industry-level nuances, and expert-level insights.";
      break;
  }

  return `
    You are an expert tutor creating a comprehensive study guide for a student studying "${subjectName}".
    The specific topic is "${topicTitle}".
    
    The student's current mastery level is ${masteryLevel} out of 5.
    ${levelInstructions}

    INSTRUCTIONS:
    1. Write a massive, in-depth study guide (at least 800-1000 words).
    2. Format the response entirely in beautiful Markdown. Use headings (##, ###), bullet points, bold text, and code blocks (where applicable).
    3. Ensure the depth and breadth of the content perfectly matches the student's mastery level.
    4. Do not include any conversational filler (e.g., "Here is your study guide"). Just output the raw markdown content starting with a # Title.
  `;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return sendJson(res, 500, {
      error: "Missing GEMINI_API_KEY environment variable on the server.",
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: "Invalid JSON request body." });
  }

  const { type, topicTitle, subjectName, topicNotes, masteryLevel } = body || {};

  if (type !== "quiz" && type !== "notes") {
    return sendJson(res, 400, { error: "Invalid request type. Expected 'quiz' or 'notes'." });
  }
  if (!topicTitle || typeof topicTitle !== "string" || !subjectName || typeof subjectName !== "string") {
    return sendJson(res, 400, { error: "Missing required fields: topicTitle and subjectName." });
  }

  const normalizedLevel = Math.min(5, Math.max(1, Number(masteryLevel) || 1));
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    generationConfig: {
      temperature: 0.7,
    },
  });

  try {
    if (type === "quiz") {
      const prompt = buildQuizPrompt(topicTitle, subjectName, topicNotes, normalizedLevel);
      const result = await model.generateContent(prompt);
      let responseText = result.response.text();
      responseText = responseText.replace(/```json/g, "").replace(/```/g, "").trim();

      const questions = JSON.parse(responseText);
      const validQuiz = Array.isArray(questions) && questions.length === QUIZ_LENGTH &&
        questions.every(question =>
          typeof question?.question === "string" &&
          Array.isArray(question.options) && question.options.length === 4 &&
          question.options.every(option => typeof option === "string") &&
          Number.isInteger(question.correctIndex) &&
          question.correctIndex >= 0 && question.correctIndex < question.options.length &&
          typeof question.explanation === "string"
        );
      if (!validQuiz) {
        return sendJson(res, 502, {
          error: "Gemini did not return five valid questions. Please try again.",
        });
      }

      return sendJson(res, 200, { questions });
    }

    const prompt = buildNotesPrompt(topicTitle, subjectName, normalizedLevel);
    const result = await model.generateContent(prompt);
    const notes = result.response.text();
    return sendJson(res, 200, { notes });
  } catch (error) {
    console.error(`Failed to generate ${type}:`, error.name);
    if (error instanceof SyntaxError) {
      return sendJson(res, 502, {
        error: "The AI failed to format the questions properly. Please try again.",
      });
    }
    return sendJson(res, 502, { error: "Gemini could not complete the request. Please try again." });
  }
}
