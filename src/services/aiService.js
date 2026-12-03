const API_ENDPOINT = "/api/gemini";

async function postToGeminiProxy(payload) {
  const response = await fetch(API_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  let data;
  try {
    data = await response.json();
  } catch (error) {
    throw new Error(`Unexpected response from AI server (${response.status}).`, {
      cause: error,
    });
  }

  if (!response.ok) {
    throw new Error(data?.error || `AI request failed with status ${response.status}.`);
  }

  return data;
}

/**
 * Generates a dynamic quiz for a specific topic based on the user's mastery level.
 *
 * @param {string} topicTitle - The title of the topic
 * @param {string} subjectName - The name of the subject
 * @param {string} topicNotes - The text content of the notes for context
 * @param {number} masteryLevel - The user's mastery level (1 to 5)
 * @returns {Promise<Array>} - An array of question objects
 */
export async function generateQuiz(topicTitle, subjectName, topicNotes, masteryLevel) {
  const data = await postToGeminiProxy({
    type: "quiz",
    topicTitle,
    subjectName,
    topicNotes,
    masteryLevel,
  });

  if (!Array.isArray(data.questions)) {
    throw new Error("AI did not return a valid array of questions.");
  }

  return data.questions;
}

/**
 * Generates an in-depth, markdown-formatted study guide based on the user's mastery level.
 *
 * @param {string} topicTitle - The title of the topic
 * @param {string} subjectName - The name of the subject
 * @param {number} masteryLevel - The user's mastery level (1 to 5)
 * @returns {Promise<string>} - A markdown string containing the study notes
 */
export async function generateStudyNotes(topicTitle, subjectName, masteryLevel) {
  const data = await postToGeminiProxy({
    type: "notes",
    topicTitle,
    subjectName,
    masteryLevel,
  });

  if (typeof data.notes !== "string") {
    throw new Error("AI did not return valid study notes.");
  }

  return data.notes;
}
