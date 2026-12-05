import "server-only";

import { z } from "zod";

import { isValidCriterion, TEST_CODES, type LanguageCriterion } from "@/lib/language";
import type { GeminiSchema } from "./gemini";

// AI 명단 정리 응답 형식과 검사 (prompts/01_명단정리.md, prompts/schema/명단정리.schema.json)

export const MAJOR_MATCH = ["필수", "권장", "제한없음"] as const;

const rowSchema = z
  .object({
    rowId: z.string().min(1),
    minGpa: z.number().gt(0).lte(4.5).nullable(),
    minSemesters: z.number().int().min(1).max(12).nullable(),
    language: z.array(z.object({ test: z.enum(TEST_CODES), min: z.string().min(1), raw: z.string().min(1) }).strict()),
    sectionCondition: z.boolean(),
    majorMatch: z.enum(MAJOR_MATCH).nullable(),
    reviewMemo: z.string(),
  })
  .strict();

export type ParsedRow = z.infer<typeof rowSchema>;

const responseSchema = z.object({ rows: z.array(rowSchema) }).strict();

/** Gemini에 넘기는 응답 형식 (위 zod와 같은 내용) */
export const PARSE_GEMINI_SCHEMA: GeminiSchema = {
  type: "OBJECT",
  required: ["rows"],
  properties: {
    rows: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["rowId", "minGpa", "minSemesters", "language", "sectionCondition", "majorMatch", "reviewMemo"],
        properties: {
          rowId: { type: "STRING" },
          minGpa: { type: "NUMBER", nullable: true },
          minSemesters: { type: "INTEGER", nullable: true },
          language: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              required: ["test", "min", "raw"],
              properties: {
                test: { type: "STRING", enum: [...TEST_CODES] },
                min: { type: "STRING" },
                raw: { type: "STRING" },
              },
            },
          },
          sectionCondition: { type: "BOOLEAN" },
          majorMatch: { type: "STRING", enum: [...MAJOR_MATCH], nullable: true },
          reviewMemo: { type: "STRING" },
        },
      },
    },
  },
};

export type ParseCheck = {
  /** 묶음 전체가 실패한 이유 (형식 오류, rowId 불일치). 있으면 아무 행도 저장하지 않는다. */
  batchError: string | null;
  /** 검사를 통과한 행 */
  rows: Map<string, ParsedRow>;
  /** 행별 추가 검사에 걸린 행과 이유 */
  rowErrors: Map<string, string>;
};

/**
 * 응답 전체를 검사한다.
 * - 형식(스키마)이 틀리거나 rowId 집합이 요청과 다르면 묶음 전체 실패
 * - 행별 추가 검사(시험 중복, 값 해석, 원문에 없는 MBS/HOME/OSR)에 걸린 행만 실패
 */
export function checkParseResponse(requested: { rowId: string; criteriaText: string }[], raw: unknown): ParseCheck {
  const rows = new Map<string, ParsedRow>();
  const rowErrors = new Map<string, string>();
  const parsed = responseSchema.safeParse(raw);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join(".")} ${i.message}`)
      .join("; ");
    return { batchError: `응답 형식 오류: ${detail}`, rows, rowErrors };
  }
  const want = new Set(requested.map((r) => r.rowId));
  const got = parsed.data.rows.map((r) => r.rowId);
  if (got.length !== want.size || new Set(got).size !== got.length || !got.every((id) => want.has(id))) {
    return { batchError: "응답의 rowId가 요청과 다릅니다(빠지거나 더 있음)", rows, rowErrors };
  }
  const src = new Map(requested.map((r) => [r.rowId, r.criteriaText.toLowerCase()]));
  for (const r of parsed.data.rows) {
    const errs: string[] = [];
    const tests = r.language.map((l) => l.test);
    if (new Set(tests).size !== tests.length) errs.push("시험 코드 중복");
    for (const l of r.language) if (!isValidCriterion(l.test, l.min)) errs.push(`${l.test} 최소값 '${l.min}' 해석 불가`);
    const text = src.get(r.rowId) ?? "";
    for (const [code, kw] of [
      ["TOEFL_MBS", "my best"],
      ["TOEFL_HOME", "home edition"],
      ["IELTS_OSR", "one skill"],
    ] as const) {
      if (tests.includes(code) && !text.includes(kw)) errs.push(`${code}: 원문에 '${kw}' 없음(지어낸 값)`);
    }
    if (errs.length) rowErrors.set(r.rowId, errs.join("; "));
    else rows.set(r.rowId, r);
  }
  return { batchError: null, rows, rowErrors };
}

/** 관리자 확정값 입력 검사 */
export const finalValuesSchema = z
  .object({
    minGpa: z.number().gt(0).lte(4.5).nullable(),
    minSemesters: z.number().int().min(1).max(12).nullable(),
    language: z
      .array(z.object({ test: z.enum(TEST_CODES), min: z.string().trim().min(1), raw: z.string().trim() }))
      .refine((ls) => new Set(ls.map((l) => l.test)).size === ls.length, "같은 시험이 두 번 있습니다")
      .refine((ls) => ls.every((l) => isValidCriterion(l.test, l.min)), "해석할 수 없는 최소 점수가 있습니다"),
    sectionCondition: z.boolean(),
    majorMatch: z.enum(MAJOR_MATCH).nullable(),
    memo: z.string(),
  })
  .strict();

export type FinalValues = z.infer<typeof finalValuesSchema>;

export const toLanguageJson = (ls: LanguageCriterion[]) => JSON.stringify(ls);

export function fromLanguageJson(s: unknown): LanguageCriterion[] {
  if (typeof s !== "string" || !s.trim()) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
