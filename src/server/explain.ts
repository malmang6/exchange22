import "server-only";

import { z } from "zod";

import { DEADLINES, kstLabel, NEXT_RECRUITMENT } from "@/lib/constants";
import type { Verdict } from "@/lib/judge";
import { generateJson, type GeminiSchema } from "./gemini";
import { EXPLAIN_SYSTEM_PROMPT } from "./prompts.generated";

// AI 판정 설명 (prompts/02_판정설명.md). 판정은 이미 끝났고 AI는 설명만 쓴다.
// 형식·검사를 통과하지 못하면 저장하지 않는다. 자동 재시도 없음.

// Vercel 함수는 60초에 끊긴다. 요청 시작부터 50초 안에 Gemini를 끝내고, 나머지는 저장·메일에 쓴다.
const FUNCTION_BUDGET_MS = 50_000;
const MIN_TIMEOUT_MS = 10_000;
/** 요청 시작 시각 기준으로 Gemini에 줄 수 있는 남은 시간 */
export const explainTimeout = (startedAt: number) => Math.max(MIN_TIMEOUT_MS, FUNCTION_BUDGET_MS - (Date.now() - startedAt));

const responseSchema = z
  .object({
    summary: z.string().min(20).max(600),
    steps: z.array(z.string().min(5).max(150)).min(2).max(4),
  })
  .strict();

export type Explanation = z.infer<typeof responseSchema>;

const EXPLAIN_GEMINI_SCHEMA: GeminiSchema = {
  type: "OBJECT",
  required: ["summary", "steps"],
  properties: {
    summary: {
      type: "STRING",
      description: "존댓말 3~4문장. 첫 문장에 '가능 N곳, 조건부 N곳, 불가 N곳'(counts 그대로, 0곳 포함), 마지막 문장에 schedule.onlineDeadline 그대로.",
    },
    steps: { type: "ARRAY", items: { type: "STRING", description: "학생이 할 일 한 문장" }, description: "2~4개" },
  },
};

const BANNED = ["합격 가능", "합격할", "확률", "가능성이 높", "가능성이 낮", "환산", "경쟁률", "대신 제출", "대신 지원"];

export type ExplainRequest = {
  counts: Record<Verdict, number>;
  results: { university: string; country: string; verdict: Verdict; reasons: string[] }[];
  alternatives: string[];
  schedule: { onlineDeadline: string; documentDeadline: string; today: string };
  nextRecruitment: string[];
};

const WEEKDAY = ["일", "월", "화", "수", "목", "금", "토"];
function deadlineLabel(iso: string) {
  const d = new Date(Date.parse(iso) + 9 * 3600_000);
  const hm = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  return `${kstLabel(iso)}(${WEEKDAY[d.getUTCDay()]}) ${hm}`; // 예: 2027. 2. 1.(월) 18:00
}

/** 학생 개인정보(메일·학과)는 넣지 않는다. 판정 결과와 이유만. */
export function buildExplainRequest(
  rows: { name: string; country: string; verdict: Verdict; reasons: string[] }[],
  alternatives: string[],
  today: Date,
): ExplainRequest {
  const counts = { 가능: 0, 조건부: 0, 불가: 0 } as Record<Verdict, number>;
  rows.forEach((r) => counts[r.verdict]++);
  const results = (["불가", "조건부", "가능"] as Verdict[]).flatMap((v) =>
    rows
      .filter((r) => r.verdict === v)
      .slice(0, 5)
      .map((r) => ({ university: r.name, country: r.country, verdict: r.verdict, reasons: r.reasons })),
  );
  return {
    counts,
    results,
    alternatives,
    schedule: { onlineDeadline: deadlineLabel(DEADLINES.online), documentDeadline: deadlineLabel(DEADLINES.documents), today: kstLabel(today) },
    nextRecruitment: [...NEXT_RECRUITMENT],
  };
}

/** 응답 검사. 문제가 없으면 빈 배열. */
export function checkExplanation(req: ExplainRequest, raw: unknown): { value?: Explanation; errors: string[] } {
  const parsed = responseSchema.safeParse(raw);
  if (!parsed.success) return { errors: parsed.error.issues.slice(0, 3).map((i) => `형식: ${i.path.join(".")} ${i.message}`) };
  const { summary, steps } = parsed.data;
  const errors: string[] = [];
  const n = (summary.match(/[다요]\.(?=\s|$)/g) ?? []).length;
  if (n < 3 || n > 4) errors.push(`summary 문장 수 ${n} (3–4 필요)`);
  for (const w of BANNED) if (summary.includes(w) || steps.some((s) => s.includes(w))) errors.push(`금지 표현 '${w}'`);
  for (const k of ["가능", "조건부", "불가"] as Verdict[]) {
    if (!new RegExp(`${k}\\s*${req.counts[k]}\\s*곳`).test(summary)) errors.push(`판정 수 '${k} ${req.counts[k]}곳' 누락·변경`);
  }
  const m = req.schedule.onlineDeadline.match(/\d{4}\.\s*(\d+)\.\s*(\d+)\./); // 월·일만 확인
  if (m && !(summary.includes(`${m[1]}. ${m[2]}.`) || summary.includes(`${m[1]}월 ${m[2]}일`))) errors.push("마감일 누락");
  return errors.length ? { errors } : { value: parsed.data, errors };
}

export async function explain(req: ExplainRequest, timeoutMs: number): Promise<{ ok: true; value: Explanation } | { ok: false; error: string }> {
  try {
    const raw = await generateJson({
      system: EXPLAIN_SYSTEM_PROMPT,
      user: JSON.stringify(req),
      schema: EXPLAIN_GEMINI_SCHEMA,
      temperature: 0.2,
      timeoutMs,
      thinkingLevel: "low", // gemini-3.8-flash는 minimal을 지원하지 않음(400, 12-05 실배포 확인)
    });
    const c = checkExplanation(req, raw);
    if (c.value) return { ok: true, value: c.value };
    const got = (raw as { summary?: unknown })?.summary;
    return { ok: false, error: `AI 설명 검사 실패: ${c.errors.join("; ")}${typeof got === "string" ? ` (AI 응답 요약: ${got.slice(0, 300)})` : ""}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "AI 설명 실패" };
  }
}
