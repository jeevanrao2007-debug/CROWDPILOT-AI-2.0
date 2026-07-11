import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

let aiClient: GoogleGenAI | null = null;

export function getAIClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("WARNING: GEMINI_API_KEY is not defined in the environment variables. App running in offline/mock analysis fallback mode.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey || "MOCK_KEY",
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

interface GenerateContentParams {
  model: string;
  contents: string;
  config?: {
    systemInstruction?: string;
    responseMimeType?: string;
    responseSchema?: Record<string, unknown>;
    temperature?: number;
  };
}

interface GenerateContentResult {
  text: string | undefined;
}

/**
 * Executes a Gemini API generateContent call with automatic retry on transient errors
 * like 503 (Unavailable / High Demand).
 */
export async function generateWithRetry(params: GenerateContentParams): Promise<GenerateContentResult> {
  const ai = getAIClient();
  let lastError: unknown = null;
  const maxRetries = 3;
  let delay = 1000;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(params) as GenerateContentResult;
    } catch (error: unknown) {
      lastError = error;

      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorObj = error as { status?: number; code?: number; error?: { code?: number } };
      const errorStatus = errorObj?.status ?? errorObj?.code ?? errorObj?.error?.code;

      const isTransient = errorMessage.includes("503") ||
                          errorMessage.includes("UNAVAILABLE") ||
                          errorMessage.includes("high demand") ||
                          errorMessage.includes("overloaded") ||
                          errorStatus === 503;

      if (isTransient && attempt < maxRetries) {
        console.warn(`[Gemini API] Transient error (attempt ${attempt}/${maxRetries}): ${errorMessage || errorStatus || '503'}. Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2; // exponential backoff
      } else {
        throw error;
      }
    }
  }
  throw lastError;
}
