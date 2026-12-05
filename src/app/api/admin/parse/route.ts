import { NextResponse } from "next/server";
import { z } from "zod";

import { errorResponse, requireAdmin } from "@/server/admin";
import { listRecords, updateRecords } from "@/server/airtable";
import { generateJson } from "@/server/gemini";
import { checkParseResponse, PARSE_GEMINI_SCHEMA, toLanguageJson } from "@/server/parse";
import { PARSE_SYSTEM_PROMPT } from "@/server/prompts.generated";
import { toAdminUniversity, UNI_TABLE, type UniFields } from "@/server/universities";

export const runtime = "nodejs";
export const maxDuration = 60;

// Vercel 함수는 60초에 끊긴다. 한 번에 대학 5개, Gemini는 45초까지만 기다린다.
const MAX_ROWS = 5;
const GEMINI_TIMEOUT_MS = 45_000;
const bodySchema = z.object({ ids: z.array(z.string().regex(/^rec[A-Za-z0-9]{14}$/)).min(1).max(MAX_ROWS) });

// AI 명단 정리: 자격기준 원문 → ai_* 칸. 확정값(final_*)과 공개 여부는 건드리지 않는다.
// 응답이 형식에 맞지 않으면 AI 값을 저장하지 않고 '실패'와 이유만 남긴다. 자동 재시도 없음.
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: `한 번에 1~${MAX_ROWS}행까지 보낼 수 있습니다.` }, { status: 400 });
  try {
    const ids = [...new Set(parsed.data.ids)];
    const formula = `OR(${ids.map((id) => `RECORD_ID()='${id}'`).join(",")})`;
    const records = await listRecords<UniFields>(UNI_TABLE, { filterByFormula: formula });
    if (records.length !== ids.length) return NextResponse.json({ error: "없는 행이 있습니다. 새로고침 후 다시 하세요." }, { status: 404 });

    const requested = records.map((r) => ({
      rowId: r.id,
      criteriaText: r.fields.criteria_raw ?? "",
      ...(r.fields.major_match_raw ? { majorMatchText: r.fields.major_match_raw } : {}),
    }));
    const system = requested.some((r) => "majorMatchText" in r)
      ? `${PARSE_SYSTEM_PROMPT}\n\nmajorMatchText가 있으면 그 값을 우선한다.`
      : PARSE_SYSTEM_PROMPT;

    let updates: { id: string; fields: Partial<UniFields> }[];
    try {
      const raw = await generateJson({ system, user: JSON.stringify({ rows: requested }), schema: PARSE_GEMINI_SCHEMA, temperature: 0, timeoutMs: GEMINI_TIMEOUT_MS });
      const check = checkParseResponse(requested, raw);
      updates = records.map((r) => {
        const row = check.rows.get(r.id);
        if (check.batchError || !row) {
          return { id: r.id, fields: { parse_status: "실패" as const, parse_error: check.batchError ?? check.rowErrors.get(r.id) ?? "알 수 없는 오류" } };
        }
        return {
          id: r.id,
          fields: {
            ai_min_gpa: row.minGpa,
            ai_min_semesters: row.minSemesters,
            ai_language: toLanguageJson(row.language),
            ai_section_condition: row.sectionCondition,
            ai_major_match: row.majorMatch,
            ai_review_memo: row.reviewMemo,
            ai_raw_response: JSON.stringify(row),
            parse_status: "완료" as const,
            parse_error: "",
          },
        };
      });
    } catch (e) {
      // Gemini 호출 자체가 실패: 묶음 전체를 실패로 기록하고 끝낸다(재시도하지 않음)
      const base = e instanceof Error ? e.message : "Gemini 호출 실패";
      // 시간 초과일 때만 '대학 수 줄이기'가 도움이 된다
      const msg = base.includes("초 안에") ? `${base} 대학 수를 줄여 다시 정리하세요.` : `${base} [실패 N개 다시 정리]로 다시 정리하세요.`;
      updates = records.map((r) => ({ id: r.id, fields: { parse_status: "실패" as const, parse_error: msg } }));
    }
    const saved = await updateRecords<UniFields>(UNI_TABLE, updates);
    return NextResponse.json({ universities: saved.map(toAdminUniversity) });
  } catch (e) {
    return errorResponse(e);
  }
}
