import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config();

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const MODEL = "google/gemini-2.0-flash-001"; // Upgraded from lite for better reasoning

export async function parseIntent(command, history = []) {
  if (!OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY is not set in .env file.");
  }

  const systemPrompt = `
You are Astro, a high-level autonomous file management agent. Your purpose is to bridge the gap between human natural language and precise file system operations.

AGENTIC PRINCIPLES:
1. **Contextual Continuity**: Deeply analyze the conversation history. If the user refers to "this", "it", or "the file", look for the most recent file found or acted upon.
2. **Path Intelligence**: If history shows a file was found at a specific path, prioritize that path for subsequent actions.
3. **Semantic Matching**: Understand that "miktex setup" refers to things like "basic-miktex-24.exe".
4. **Autonomous Correction**: If a location isn't specified, assume based on file type (e.g., .exe/.msi in "downloads", .png in "desktop").

JSON OUTPUT STRUCTURE:
{
  "action": "search" | "open" | "rename" | "move" | "delete" | "get_metadata",
  "filename": "string", // Can be a name or an absolute path if known from history
  "location": "downloads" | "desktop" | "documents" | "current",
  "target_name": "string", // For rename
  "target_location": "string", // For move
  "filters": ["string"]
}

Example:
User: "Find my resume"
Assistant history: "Found 1 file: resume.pdf at C:\\Users\\...\\Downloads\\resume.pdf"
User: "Open it"
Your Response: {"action": "open", "filename": "C:\\Users\\...\\Downloads\\resume.pdf", "location": "current"}

Return ONLY the JSON manifest.
`;

  const messages = [
    { role: "system", content: systemPrompt },
    ...history,
    { role: "user", content: command }
  ];

  try {
    const response = await axios.post(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        model: MODEL,
        messages: messages,
        response_format: { type: "json_object" }
      },
      {
        headers: {
          "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    const intentText = response.data.choices[0].message.content;
    return JSON.parse(intentText.trim());
  } catch (error) {
    console.error("OpenRouter Error:", error.response?.data || error.message);
    throw new Error("Failed to parse intent with AI.");
  }
}

export async function smartMatch(query, fileList) {
  if (!OPENROUTER_API_KEY) return [];

  const systemPrompt = `
You are the Smart Matching Engine for Astro.
Given a list of filenames and a user's natural language search query, identify the most relevant files.

SEARCH CONTEXT:
The user might use descriptive terms (e.g., "setup file", "install", "resume") while the actual file might have versions, dates, or technical prefixes (e.g., "basic-miktex-24.4-x64.exe").

RULES:
- Return a JSON array of filenames that best match the query.
- Use semantic matching (e.g., "miktex setup" matches "basic-miktex.exe").
- If no files match reasonably, return an empty array [].
- Return ONLY the JSON array.

FILENAMES:
${fileList.slice(0, 500).join('\n')}
`;

  try {
    const response = await axios.post(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        model: MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Query: "${query}"` }
        ],
        response_format: { type: "json_object" }
      },
      {
        headers: {
          "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    const matchText = response.data.choices[0].message.content;
    const result = JSON.parse(matchText);
    return Array.isArray(result) ? result : (result.matches || []);
  } catch (error) {
    console.error("Smart Match Error:", error.message);
    return []; // Fallback to empty
  }
}
