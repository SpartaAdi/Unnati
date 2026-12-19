import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-2.5-flash";

export function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

export function missingGeminiKeyMessage() {
  return "GEMINI_API_KEY is missing. Add it to .env.local (get a key at https://aistudio.google.com/apikey) and restart the dev server.";
}
