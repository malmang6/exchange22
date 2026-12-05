import "server-only";

import { randomBytes } from "node:crypto";

import { kstDate, SCORE_VALID_FROM } from "@/lib/constants";
import { alternativeLine, alternativesText, findAlternatives, judge, summarize, type JudgeResult, type Verdict } from "@/lib/judge";
import { DATE_EXEMPT } from "@/lib/language";
import type { StudentForm } from "@/lib/student-input";
import { createRecords, listRecords, updateRecords } from "./airtable";
import { buildExplainRequest, explain, explainTimeout, type ExplainRequest } from "./explain";
import { resultMail, sendMail, type MailUni } from "./mail";
import { now } from "./env";
import { listPublishedForJudge } from "./universities";

export const STUDENT_TABLE = "Students";
export const RESULT_TABLE = "Results";

export type StudentFields = {
  submission_id?: string;
  submitted_at?: string;
  department?: string;
  semesters?: number;
  gpa?: number;
  academic_probation?: boolean;
  language_scores?: string;
  countries?: string;
  email?: string;
  notify_consent?: boolean;
  verdict_summary?: string;
  ai_summary?: string;
  ai_steps?: string;
  ai_status?: "완료" | "실패";
  result_mail_sent_at?: string;
  d7_sent_at?: string;
  d1_sent_at?: string;
  mail_error?: string;
  is_test?: boolean;
};

export type ResultFields = {
  result_id?: string;
  student?: string[];
  university?: string[];
  verdict?: Verdict;
  rule1_probation?: string;
  rule2_gpa?: string;
  rule3_semesters?: string;
  rule4_language?: string;
  rule5_major?: string;
  section_condition?: boolean;
  reasons?: string;
  gaps?: string;
  alternatives?: string;
  criteria_raw?: string;
  judged_at?: string;
};

export class InputError extends Error {}

export const TOKEN_RE = /^[A-Za-z0-9_-]{32}$/;
const newToken = () => randomBytes(24).toString("base64url"); // 32자

/** 학생 제출: 저장 → 판정 → 결과 저장. 실패해도 자동으로 다시 시도하지 않는다. */
export async function submitStudent(input: StudentForm): Promise<{ token: string; studentId: string }> {
  const startedAt = Date.now();
  const today = kstDate(now());
  for (const s of input.scores) {
    if (s.date > today) throw new InputError(`응시일(${s.date})은 기준일(${today}) 이전이어야 합니다.`);
  }

  const unis = await listPublishedForJudge();
  if (!unis.length) throw new InputError("아직 공개된 대학이 없습니다. 관리자 공개 후 다시 이용하세요.");
  const countries = new Set(unis.map((u) => u.country));
  const bad = input.countries.filter((c) => !countries.has(c));
  if (bad.length) throw new InputError(`공개된 대학이 없는 국가입니다: ${bad.join(", ")}. 화면을 새로고침하세요.`);

  const student = { ...input };
  const targets = unis.filter((u) => input.countries.includes(u.country));
  const judged = targets.map((u) => ({ u, r: judge(student, u, today) }));
  const alts = judged.some((j) => j.r.rules.rule2_gpa === "불가") ? findAlternatives(student, unis, today) : [];
  const summary = summarize(judged.map((j) => j.r));

  const token = newToken();
  const realNow = new Date().toISOString();
  const [created] = await createRecords<StudentFields>(STUDENT_TABLE, [
    {
      submission_id: token,
      submitted_at: realNow,
      department: input.department,
      semesters: input.semesters,
      gpa: input.gpa,
      academic_probation: input.academicProbation,
      language_scores: JSON.stringify(input.scores),
      countries: JSON.stringify(input.countries),
      email: input.email,
      notify_consent: input.notifyConsent,
      verdict_summary: summary.text,
    },
  ]);

  await createRecords<ResultFields>(
    RESULT_TABLE,
    judged.map(({ u, r }, i) => toResultFields(token, i + 1, created.id, u.id, u.criteriaRaw, r, alternativesText(r, alts), realNow)),
  );

  // 여기까지 저장되면 결과 화면은 열 수 있다. 아래 AI 설명·메일은 실패해도 제출은 성공으로 둔다.
  const explainReq = buildExplainRequest(
    judged.map(({ u, r }) => ({ name: u.name, country: u.country, verdict: r.verdict, reasons: r.reasons })),
    alts.map(alternativeLine),
    now(),
  );
  const ai = (await runExplanation(created.id, explainReq, explainTimeout(startedAt))).summary;
  if (input.notifyConsent) {
    await deliverResultMail({
      studentId: created.id,
      token,
      email: input.email,
      counts: summary.counts,
      aiSummary: ai,
      rows: judged.map(({ u, r }) => ({
        name: u.name,
        country: u.country,
        language: u.language,
        programType: u.programType,
        quota: u.quota,
        verdict: r.verdict,
        reasons: r.reasons,
      })),
    });
  }
  return { token, studentId: created.id };
}

/** AI 설명을 만들어 학생 행에 저장. 성공하면 요약 문장을, 실패하면 null. 자동 재시도 없음. */
export async function runExplanation(studentId: string, req: ExplainRequest, timeoutMs: number): Promise<{ summary: string | null; error: string | null }> {
  const ex = await explain(req, timeoutMs);
  if (!ex.ok) console.error("explain failed", ex.error);
  try {
    await updateRecords<StudentFields>(STUDENT_TABLE, [
      {
        id: studentId,
        fields: ex.ok ? { ai_summary: ex.value.summary, ai_steps: JSON.stringify(ex.value.steps), ai_status: "완료" } : { ai_status: "실패" },
      },
    ]);
  } catch (e) {
    console.error("save explanation failed", e instanceof Error ? e.message : e);
    return { summary: null, error: "설명을 저장하지 못했습니다." };
  }
  return ex.ok ? { summary: ex.value.summary, error: null } : { summary: null, error: ex.error };
}

/** 결과 메일 1회 발송. 성공하면 발송 시각, 실패하면 오류를 적는다(다시 보내지 않음). */
export async function deliverResultMail(p: {
  studentId: string;
  token: string;
  email: string;
  counts: Record<Verdict, number>;
  aiSummary: string | null;
  rows: MailUni[];
}) {
  let fields: Partial<StudentFields>;
  try {
    const m = resultMail({ token: p.token, counts: p.counts, aiSummary: p.aiSummary, rows: p.rows });
    await sendMail({ to: p.email, ...m, idempotencyKey: `${p.token}-result` });
    fields = { result_mail_sent_at: new Date().toISOString() };
  } catch (e) {
    fields = { mail_error: `결과 메일: ${e instanceof Error ? e.message : String(e)}`.slice(0, 1000) };
  }
  try {
    await updateRecords<StudentFields>(STUDENT_TABLE, [{ id: p.studentId, fields }]);
  } catch (e) {
    console.error("save mail status failed", e instanceof Error ? e.message : e);
  }
}

function toResultFields(
  token: string,
  n: number,
  studentId: string,
  uniId: string,
  criteriaRaw: string,
  r: JudgeResult,
  alternatives: string[],
  at: string,
): ResultFields {
  return {
    result_id: `${token}-${String(n).padStart(3, "0")}`,
    student: [studentId],
    university: [uniId],
    verdict: r.verdict,
    ...r.rules,
    section_condition: r.sectionCondition,
    reasons: r.reasons.join("\n"),
    gaps: r.gaps.join("\n"),
    alternatives: alternatives.join("\n"),
    criteria_raw: criteriaRaw,
    judged_at: at,
  };
}

/** 입력 성적 중 인정 기간이 지난 것 (화면 경고용) */
export const isExpiredScore = (s: { test: string; date: string }) =>
  !DATE_EXEMPT.has(s.test as never) && s.date < SCORE_VALID_FROM;

// ---- 결과 화면용 읽기 ----

export type ResultRow = {
  verdict: Verdict;
  rules: JudgeResult["rules"];
  sectionCondition: boolean;
  reasons: string[];
  gaps: string[];
  alternatives: string[];
  criteriaRaw: string;
  university: { name: string; nameEn: string; country: string; language: string; quota: number; programType: string; detailsRaw: string; memo: string } | null;
};

export type StudentResult = {
  studentId: string;
  submittedAt: string;
  summaryText: string;
  counts: Record<Verdict, number>;
  countries: string[];
  aiSummary: string;
  aiSteps: string[];
  aiStatus: string;
  rows: ResultRow[];
};

const lines = (s?: string) => (s ? s.split("\n").filter(Boolean) : []);

export async function loadStudentResult(token: string): Promise<StudentResult | null> {
  if (!TOKEN_RE.test(token)) return null;
  const [st] = await listRecords<StudentFields>(STUDENT_TABLE, {
    filterByFormula: `{submission_id}='${token}'`,
    maxRecords: 1,
    // 메일 주소는 읽지 않는다
    fields: ["submitted_at", "countries", "verdict_summary", "ai_summary", "ai_steps", "ai_status"],
  });
  if (!st) return null;
  const results = await listRecords<ResultFields>(RESULT_TABLE, {
    filterByFormula: `FIND('${token}-', {result_id})=1`,
  });
  const uniIds = [...new Set(results.flatMap((r) => r.fields.university ?? []))];
  const unis = uniIds.length
    ? await listRecords<import("./universities").UniFields>("Universities", {
        filterByFormula: `OR(${uniIds.map((id) => `RECORD_ID()='${id}'`).join(",")})`,
        fields: ["name", "name_en", "country", "language", "quota", "program_type", "details_raw", "final_memo"],
      })
    : [];
  const uniMap = new Map(unis.map((u) => [u.id, u.fields]));
  const order: Record<Verdict, number> = { 가능: 0, 조건부: 1, 불가: 2 };
  const rows: ResultRow[] = results
    .sort((a, b) => (a.fields.result_id ?? "").localeCompare(b.fields.result_id ?? ""))
    .map((r) => {
      const f = r.fields;
      const u = uniMap.get(f.university?.[0] ?? "");
      return {
        verdict: f.verdict ?? "조건부",
        rules: {
          rule1_probation: (f.rule1_probation ?? "통과") as JudgeResult["rules"]["rule1_probation"],
          rule2_gpa: (f.rule2_gpa ?? "해당없음") as JudgeResult["rules"]["rule2_gpa"],
          rule3_semesters: (f.rule3_semesters ?? "해당없음") as JudgeResult["rules"]["rule3_semesters"],
          rule4_language: (f.rule4_language ?? "해당없음") as JudgeResult["rules"]["rule4_language"],
          rule5_major: (f.rule5_major ?? "해당없음") as JudgeResult["rules"]["rule5_major"],
        },
        sectionCondition: !!f.section_condition,
        reasons: lines(f.reasons),
        gaps: lines(f.gaps),
        alternatives: lines(f.alternatives),
        criteriaRaw: f.criteria_raw ?? "",
        university: u
          ? {
              name: u.name ?? "",
              nameEn: u.name_en ?? "",
              country: u.country ?? "",
              language: u.language ?? "",
              quota: u.quota ?? 0,
              programType: u.program_type ?? "",
              detailsRaw: u.details_raw ?? "",
              memo: u.final_memo ?? "",
            }
          : null,
      };
    })
    .sort((a, b) => order[a.verdict] - order[b.verdict]);
  const counts = summarize(rows).counts;
  let aiSteps: string[] = [];
  try {
    aiSteps = st.fields.ai_steps ? JSON.parse(st.fields.ai_steps) : [];
  } catch {}
  let countries: string[] = [];
  try {
    countries = JSON.parse(st.fields.countries ?? "[]");
  } catch {}
  return {
    studentId: st.id,
    submittedAt: st.fields.submitted_at ?? "",
    summaryText: summarize(rows).text,
    counts,
    countries,
    aiSummary: st.fields.ai_summary ?? "",
    aiSteps,
    aiStatus: st.fields.ai_status ?? "",
    rows,
  };
}

/** 결과 행을 메일용 대학 목록으로 */
export function toMailRows(rows: ResultRow[]): MailUni[] {
  return rows.map((r) => ({
    name: r.university?.name ?? "",
    country: r.university?.country ?? "",
    language: r.university?.language ?? "",
    programType: r.university?.programType ?? "",
    quota: r.university?.quota ?? 0,
    verdict: r.verdict,
    reasons: r.reasons,
  }));
}
