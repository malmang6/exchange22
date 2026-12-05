import "server-only";

import { env } from "./env";

// Gemini REST 호출. 응답은 JSON 형식으로만 받는다. 실패해도 자동으로 다시 시도하지 않는다.

export class GeminiError extends Error {}

/** Gemini responseSchema (OpenAPI 부분집합) */
export type GeminiSchema = {
  type: "OBJECT" | "ARRAY" | "STRING" | "NUMBER" | "INTEGER" | "BOOLEAN";
  nullable?: boolean;
  description?: string;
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
  /** 이 시간(밀리초)이 지나면 기다리지 않고 실패로 끝낸다 */
  timeoutMs?: number;
  /** 생각 단계. 칸 정리·문장 쓰기라 깊은 생각이 필요 없다(기본 low). */
  thinkingLevel?: "low" | "medium" | "high";
}): Promise<unknown> {
  const url = `${env.geminiApiUrl()}/v1beta/models/${encodeURIComponent(env.geminiModel())}:generateContent`;
  const started = Date.now();
  let res: Response;
  try {
    res = await fetch(url, {
    method: "POST",
    headers: { "x-goog-api-key": env.geminiKey(), "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: [{ role: "user", parts: [{ text: opts.user }] }],
      generationConfig: {
        temperature: opts.temperature,
        responseMimeType: "application/json",
        responseSchema: opts.schema,
        thinkingConfig: { thinkingLevel: opts.thinkingLevel ?? "low" },
      },
    }),
    cache: "no-store",
    signal: opts.timeoutMs ? AbortSignal.timeout(opts.timeoutMs) : undefined,
  });
  } catch (e) {
    const sec = Math.round((Date.now() - started) / 1000);
    if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) {
      throw new GeminiError(`Gemini 응답이 ${sec}초 안에 오지 않아 중단했습니다.`);
    }
    throw new GeminiError(`Gemini에 연결하지 못했습니다: ${e instanceof Error ? e.message : e}`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 429) {
      throw new GeminiError("AI 사용 한도를 넘었습니다(Gemini 429). 한도가 다시 채워진 뒤 시도하세요. 판정 결과는 그대로 볼 수 있습니다.");
    }
    if (res.status === 503 || res.status === 500) {
      throw new GeminiError(`Gemini 서버가 잠시 바쁩니다(Gemini ${res.status}). 내 설정 문제가 아니니, 몇 분 뒤 다시 시도하세요.`);
    }
    const msg = String(data?.error?.message || `HTTP ${res.status}`).slice(0, 300);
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
