import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing from backend .env");
}

export const GEMINI_MODEL =
    process.env.GEMINI_MODEL || "gemini-3.8-flash";

const gemini = new GoogleGenAI({
    apiKey,
});

export default gemini;
