import "server-only";

import type { AdminUniversity } from "@/lib/admin-types";
import type { JudgeUniversity } from "@/lib/judge";
import { listRecords, type AirtableRecord } from "./airtable";
import { fromLanguageJson } from "./parse";

export type { AdminUniversity };

// Universities 표의 필드 이름 (scripts/airtable_schema.mjs 와 같아야 함)
export const UNI_TABLE = "Universities";

export type UniFields = {
  name?: string;
  name_en?: string;
  program_type?: "교환" | "교비";
  country?: string;
  language?: string;
  quota?: number;
  criteria_raw?: string;
  major_match_raw?: string;
  details_raw?: string;
  upload_batch?: string;
  ai_min_gpa?: number | null;
  ai_min_semesters?: number | null;
  ai_language?: string;
  ai_section_condition?: boolean;
  ai_major_match?: "필수" | "권장" | "제한없음" | null;
  ai_review_memo?: string;
  ai_raw_response?: string;
  parse_status?: "대기" | "완료" | "실패";
  parse_error?: string;
  final_min_gpa?: number | null;
  final_min_semesters?: number | null;
  final_language?: string;
  final_section_condition?: boolean;
  final_major_match?: "필수" | "권장" | "제한없음" | null;
  final_memo?: string;
  reviewed_at?: string | null;
  published?: boolean;
};

const num = (v: unknown) => (typeof v === "number" ? v : null);

export function toAdminUniversity(r: AirtableRecord<UniFields>): AdminUniversity {
  const f = r.fields;
  return {
    id: r.id,
    name: f.name ?? "",
    nameEn: f.name_en ?? "",
    programType: f.program_type ?? "",
    country: f.country ?? "",
    language: f.language ?? "",
    quota: f.quota ?? 0,
    criteriaRaw: f.criteria_raw ?? "",
    detailsRaw: f.details_raw ?? "",
    parseStatus: f.parse_status ?? "대기",
    parseError: f.parse_error ?? "",
    ai: {
      minGpa: num(f.ai_min_gpa),
      minSemesters: num(f.ai_min_semesters),
      language: fromLanguageJson(f.ai_language),
      sectionCondition: !!f.ai_section_condition,
      majorMatch: f.ai_major_match ?? null,
      memo: f.ai_review_memo ?? "",
    },
    // 확정 저장 시각이 있어야 확정값이 있는 것으로 본다(빈칸=기준 없음과 구분)
    final: f.reviewed_at
      ? {
          minGpa: num(f.final_min_gpa),
          minSemesters: num(f.final_min_semesters),
          language: fromLanguageJson(f.final_language),
          sectionCondition: !!f.final_section_condition,
          majorMatch: f.final_major_match ?? null,
          memo: f.final_memo ?? "",
        }
      : null,
    reviewedAt: f.reviewed_at ?? null,
    published: !!f.published,
  };
}

export async function listUniversities() {
  return listRecords<UniFields>(UNI_TABLE);
}

/** 공개된 대학의 확정값만 판정용으로 읽는다 */
export async function listPublishedForJudge(): Promise<(JudgeUniversity & { criteriaRaw: string; detailsRaw: string; nameEn: string; programType: string })[]> {
  const recs = await listRecords<UniFields>(UNI_TABLE, { filterByFormula: "AND({published}, {reviewed_at})" });
  return recs.map((r) => {
    const f = r.fields;
    return {
      id: r.id,
      name: f.name ?? "",
      nameEn: f.name_en ?? "",
      programType: f.program_type ?? "",
      country: f.country ?? "",
      language: f.language ?? "",
      quota: f.quota ?? 0,
      minGpa: num(f.final_min_gpa),
      minSemesters: num(f.final_min_semesters),
      languageCriteria: fromLanguageJson(f.final_language),
      sectionCondition: !!f.final_section_condition,
      majorMatch: f.final_major_match ?? null,
      memo: f.final_memo ?? "",
      criteriaRaw: f.criteria_raw ?? "",
      detailsRaw: f.details_raw ?? "",
    };
  });
}

/** 공개된 대학의 국가 목록 (입력 화면 선택지) */
export async function listPublishedCountries(): Promise<{ country: string; count: number }[]> {
  const recs = await listRecords<UniFields>(UNI_TABLE, { filterByFormula: "AND({published}, {reviewed_at})", fields: ["country"] });
  const m = new Map<string, number>();
  recs.forEach((r) => r.fields.country && m.set(r.fields.country, (m.get(r.fields.country) ?? 0) + 1));
  return [...m].map(([country, count]) => ({ country, count })).sort((a, b) => a.country.localeCompare(b.country, "ko"));
}
