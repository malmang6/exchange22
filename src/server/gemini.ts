import "server-only";

import { env } from "./env";

// Gemini REST 호출. 응답은 JSON 형식으로만 받는다. 실패해도 자동으로 다시 시도하지 않는다.

export class GeminiError extends Error {}

/** Gemini responseSchema (OpenAPI 부분집합) */
export type GeminiSchema = {
  type: "OBJECT" | "ARRAY" | "STRING" | "NUMBER" | "INTEGER" | "BOOLEAN";
  nullable?: boolean;
  enum?: string[];
  properties?: Record<string, GeminiSchema>;
  required?: string[];
  items?: GeminiSchema;
};

export async function generateJson(opts: {
  system: string;
  user: string;
  schema: GeminiSchema;
  temperature: number;
}): Promise<unknown> {
  const url = `${env.geminiApiUrl()}/v1beta/models/${encodeURIComponent(env.geminiModel())}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "x-goog-api-key": env.geminiKey(), "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: [{ role: "user", parts: [{ text: opts.user }] }],
      generationConfig: {
        temperature: opts.temperature,
        responseMimeType: "application/json",
        responseSchema: opts.schema,
      },
    }),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    throw new GeminiError(`Gemini 호출 실패 (${res.status}): ${msg}`);
  }
  const text: string | undefined = data?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text ?? "")
    .join("");
  if (!text) {
    const reason = data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason || "빈 응답";
    throw new GeminiError(`Gemini 응답이 비어 있습니다: ${reason}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new GeminiError("Gemini 응답이 JSON 형식이 아닙니다");
  }
}
