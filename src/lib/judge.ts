// 판정 규칙 5개 (docs/2단계_기준확정.md §3). 순수 함수: 서버와 시험 코드가 함께 쓴다.
// AI는 이 결과를 바꾸지 않는다. 선발 점수·어학 환산은 계산하지 않는다.

import { DEADLINES, kstLabel, NEXT_RECRUITMENT, SCORE_VALID_FROM, TOEFL_NEW_FROM } from "./constants";
import { DATE_EXEMPT, EXPLICIT_ONLY, rankScore, TEST_LABELS, type LanguageCriterion, type TestCode } from "./language";

export type StudentScore = { test: TestCode; score: string; date: string /* YYYY-MM-DD */ };

export type StudentInput = {
  gpa: number;
  semesters: number;
  academicProbation: boolean;
  scores: StudentScore[];
  countries: string[];
};

/** 판정에 쓰는 대학 값 (공개된 행의 확정값) */
export type JudgeUniversity = {
  id: string;
  name: string;
  country: string;
  language: string;
  quota: number;
  minGpa: number | null;
  minSemesters: number | null;
  languageCriteria: LanguageCriterion[];
  sectionCondition: boolean;
  majorMatch: "필수" | "권장" | "제한없음" | null;
  memo: string;
};

export type Verdict = "가능" | "조건부" | "불가";

export type JudgeResult = {
  verdict: Verdict;
  rules: {
    rule1_probation: "통과" | "불가";
    rule2_gpa: "통과" | "불가" | "해당없음";
    rule3_semesters: "통과" | "불가" | "해당없음";
    rule4_language: "통과" | "조건부" | "해당없음";
    rule5_major: "조건부" | "해당없음";
  };
  sectionCondition: boolean;
  reasons: string[];
  gaps: string[];
};

const scoreLabel = (s: StudentScore) => `${TEST_LABELS[s.test]} ${s.score}(${s.date})`;
const critLabel = (c: LanguageCriterion) => `${TEST_LABELS[c.test]} ${c.min}`;
/** 소수 둘째 자리에서 비교 */
const r2 = (x: number) => Math.round(x * 100) / 100;

export function judge(st: StudentInput, u: JudgeUniversity, today: string /* YYYY-MM-DD (기준 시각) */): JudgeResult {
  const reasons: string[] = [];
  const gaps: string[] = [];

  // ① 학사경고
  const rule1_probation = st.academicProbation ? "불가" : "통과";
  if (rule1_probation === "불가") {
    reasons.push("파견 직전학기 학사경고가 있어 이번 모집에 지원할 수 없습니다.");
    gaps.push("선발요강 3. 지원자격: 파견 직전학기 학사경고자 파견 불가");
  }

  // ② 학점
  let rule2_gpa: JudgeResult["rules"]["rule2_gpa"] = "해당없음";
  if (u.minGpa !== null) {
    rule2_gpa = r2(st.gpa) >= r2(u.minGpa) ? "통과" : "불가";
    if (rule2_gpa === "불가") {
      reasons.push(`이 대학의 최소 학점은 ${u.minGpa.toFixed(2)}(4.5 만점)이고, 입력한 학점은 ${st.gpa.toFixed(2)}입니다.`);
      gaps.push(`학점 ${(r2(u.minGpa) - r2(st.gpa)).toFixed(2)}점 부족. 아래 "학점 기준이 맞는 대학"을 확인하세요.`);
    }
  }

  // ③ 이수 학기
  let rule3_semesters: JudgeResult["rules"]["rule3_semesters"] = "해당없음";
  if (u.minSemesters !== null) {
    rule3_semesters = st.semesters >= u.minSemesters ? "통과" : "불가";
    if (rule3_semesters === "불가") {
      reasons.push(`이 대학은 파견 시점 기준 ${u.minSemesters}학기 이상 이수를 요구하며, 입력한 이수 학기는 ${st.semesters}학기입니다.`);
      gaps.push(`이수 학기 ${u.minSemesters - st.semesters}학기 부족`);
    }
  }

  // ④ 어학
  let rule4_language: JudgeResult["rules"]["rule4_language"] = "해당없음";
  const crit = u.languageCriteria.filter((c) => c.test !== "OTHER");
  const otherCrit = u.languageCriteria.filter((c) => c.test === "OTHER");
  if (u.languageCriteria.length > 0) {
    const byTest = new Map(crit.map((c) => [c.test, c]));
    const extra: string[] = [];
    let met = false;
    for (const s of st.scores) {
      if (s.date > today) continue; // 입력 단계에서 막지만 한 번 더
      if (!DATE_EXEMPT.has(s.test) && s.date < SCORE_VALID_FROM) {
        extra.push(`${TEST_LABELS[s.test]}(${s.date}) 성적은 2024년 11월 이전 응시분이라 인정되지 않습니다.`);
        continue;
      }
      if (s.test === "TOEFL_IBT_NEW" && s.date < TOEFL_NEW_FROM) continue;
      const c = byTest.get(s.test);
      if (!c) {
        if (s.test === "TOEFL_IBT_NEW") {
          extra.push("TOEFL iBT 신규 체계 점수는 이 대학이 신규 체계 기준을 따로 밝히지 않아 비교하지 않았습니다. 점수 환산은 하지 않습니다.");
        } else if (EXPLICIT_ONLY.has(s.test)) {
          extra.push(`${TEST_LABELS[s.test]}은 이 대학 기준에 따로 적혀 있지 않아 인정되지 않습니다.`);
        }
        continue;
      }
      const a = rankScore(s.test, s.score);
      const b = rankScore(s.test, c.min);
      if (a !== null && b !== null && a >= b) met = true;
    }
    const list = u.languageCriteria.map(critLabel).join(" / ");
    if (met) {
      rule4_language = "통과";
    } else {
      rule4_language = "조건부";
      if (st.scores.length === 0) {
        reasons.push(`어학 기준(${list})이 있지만 입력한 어학 성적이 없습니다.`);
        gaps.push("기준 시험 중 하나를 준비하세요. 재응시 일정과 성적 발표일을 확인하세요.");
      } else {
        reasons.push(`어학 기준(${list}) 중 충족한 성적이 없습니다.`);
        gaps.push(
          `제출 성적: ${st.scores.map(scoreLabel).join(", ")}. 1차 온라인 지원 마감(${kstLabel(DEADLINES.online, true)}) 전까지 기준 이상의 성적이 필요합니다. 재응시 일정과 성적 발표일을 확인하세요.`,
        );
      }
      if (otherCrit.length) gaps.push(`자동으로 비교하지 않는 기준이 있습니다: ${otherCrit.map((c) => c.raw || c.min).join(" / ")}`);
    }
    reasons.push(...extra);
  }

  // ⑤ 전공매칭
  const rule5_major = u.majorMatch === "필수" || u.majorMatch === "권장" ? "조건부" : "해당없음";
  if (rule5_major === "조건부") {
    reasons.push(`전공매칭 ${u.majorMatch} 대학입니다. 본인 전공이 파견대학 전공과 일치하거나 유사한지 확인이 필요합니다.`);
    gaps.push("최종 판단은 파견대학이 하며, 부적합 시 파견이 불가하고 국가·대학 조정도 할 수 없습니다. 지원서에 파견대학 소속 희망 전공을 꼭 적으세요.");
  }

  // 영역별 조건
  if (u.sectionCondition) {
    reasons.push("영역별 최소 점수 조건이 있습니다. 성적표의 영역별 점수를 아래 원문과 비교해 확인하세요.");
    const raws = u.languageCriteria.map((c) => c.raw).filter(Boolean);
    if (raws.length) gaps.push(`원문: ${raws.join(" / ")}`);
  }

  // 확인 필요 메모 (판정은 바꾸지 않음)
  if (u.memo.trim()) gaps.push(`⚠ 원문 확인 필요: ${u.memo.trim()}`);

  const rules = { rule1_probation, rule2_gpa, rule3_semesters, rule4_language, rule5_major } as const;
  const vals: string[] = Object.values(rules);
  const verdict: Verdict = vals.includes("불가") ? "불가" : vals.includes("조건부") || u.sectionCondition ? "조건부" : "가능";
  return { verdict, rules, sectionCondition: u.sectionCondition, reasons, gaps };
}

export type Alternative = { university: JudgeUniversity; verdict: Verdict };

/**
 * 학점(규칙 ②) 때문에 불가인 대학이 있을 때 보여 줄 대안 (§3.5).
 * 공개된 전체 대학 중 ①②③을 통과하는 대학, 희망 국가 → 어학 통과 → 선발인원 많은 순, 최대 5곳.
 */
export function findAlternatives(st: StudentInput, all: JudgeUniversity[], today: string, limit = 5): Alternative[] {
  const wanted = new Set(st.countries);
  return all
    .map((u) => ({ u, r: judge(st, u, today) }))
    .filter(({ r }) => r.rules.rule1_probation !== "불가" && r.rules.rule2_gpa !== "불가" && r.rules.rule3_semesters !== "불가")
    .sort(
      (a, b) =>
        Number(wanted.has(b.u.country)) - Number(wanted.has(a.u.country)) ||
        Number(b.r.rules.rule4_language !== "조건부") - Number(a.r.rules.rule4_language !== "조건부") ||
        b.u.quota - a.u.quota ||
        a.u.name.localeCompare(b.u.name, "ko"),
    )
    .slice(0, limit)
    .map(({ u, r }) => ({ university: u, verdict: r.verdict }));
}

export const alternativeLine = (a: Alternative) =>
  `${a.university.name} (${a.university.country}, ${a.university.language}, 선발 ${a.university.quota}명) — 이 대학 판정: ${a.verdict}`;

/** 결과 한 줄에 붙일 대안 문장 (불가일 때만) */
export function alternativesText(r: JudgeResult, alts: Alternative[]): string[] {
  if (r.verdict !== "불가") return [];
  const out: string[] = [];
  if (r.rules.rule2_gpa === "불가") {
    out.push(alts.length ? "학점 기준이 맞는 대학:" : "학점 기준이 맞는 공개 대학이 없습니다.");
    out.push(...alts.map((a) => `- ${alternativeLine(a)}`));
  }
  out.push(...NEXT_RECRUITMENT);
  return out;
}

export function summarize(results: { verdict: Verdict }[]) {
  const c = { 가능: 0, 조건부: 0, 불가: 0 };
  results.forEach((r) => c[r.verdict]++);
  return { counts: c, text: `가능 ${c.가능} / 조건부 ${c.조건부} / 불가 ${c.불가}` };
}
