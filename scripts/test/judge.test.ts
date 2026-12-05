// 판정 규칙 시험: 2단계 프로토타입(scripts/judge_prototype.py)의 20개 사례를 실제 코드(src/lib/judge.ts)로 다시 확인.
// 실행: npx tsx scripts/test/judge.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { findAlternatives, judge, summarize, type JudgeUniversity, type StudentInput } from "../../src/lib/judge";
import type { TestCode } from "../../src/lib/language";
import { scoreInputError } from "../../src/lib/language";

const gold = JSON.parse(readFileSync(new URL("../../test-data/명단정리_기대값.json", import.meta.url), "utf8"));
const U: Record<string, JudgeUniversity> = {};
for (const r of gold.expected.rows) {
  U[r.rowId] = {
    id: r.rowId, name: r.rowId, country: "X", language: "영어", quota: 1,
    minGpa: r.minGpa, minSemesters: r.minSemesters, languageCriteria: r.language,
    sectionCondition: r.sectionCondition, majorMatch: r.majorMatch, memo: "",
  };
}
const TODAY = "2026-07-17";
const S = (gpa: number, semesters: number, academicProbation: boolean, ...sc: [TestCode, string, string][]): StudentInput => ({
  gpa, semesters, academicProbation, countries: ["X"], scores: sc.map(([test, score, date]) => ({ test, score, date })),
});
type Exp = string | [keyof ReturnType<typeof judge>["rules"], string];
const cases: [string, StudentInput, string, Exp][] = [
  ["예시학생→레이던(학점 3.5)", S(3.4, 6, false, ["TOEFL_IBT", "85", "2026-03-14"]), "row-2", "불가"],
  ["예시학생→라드바우드(권장·영역별)", S(3.4, 6, false, ["TOEFL_IBT", "85", "2026-03-14"]), "row-1", "조건부"],
  ["예시학생→로테르담(필수)", S(3.4, 6, false, ["TOEFL_IBT", "85", "2026-03-14"]), "row-3", "조건부"],
  ["예시학생→오스트라바", S(3.4, 6, false, ["TOEFL_IBT", "85", "2026-03-14"]), "row-95", "가능"],
  ["S1 가능", S(4.0, 6, false, ["TOEFL_IBT", "100", "2026-03-01"]), "row-59", "가능"],
  ["S2 어학 미달(기준 72)", S(3.8, 6, false, ["TOEFL_IBT", "70", "2026-03-01"]), "row-59", "조건부"],
  ["S2' 기준 65 대학은 통과", S(3.8, 6, false, ["TOEFL_IBT", "70", "2026-03-01"]), "row-95", "가능"],
  ["S3 오래된 성적", S(3.8, 6, false, ["IELTS", "7.0", "2024-09-10"]), "row-95", "조건부"],
  ["S4 독일어 날짜 면제(영역별→조건부)", S(3.8, 6, false, ["ZD", "B2", "2023-05-01"]), "row-28", "조건부"],
  ["S4' 독일어 면제(어학만)", S(3.8, 6, false, ["ZD", "B2", "2023-05-01"]), "row-28", ["rule4_language", "통과"]],
  ["S5 신규 TOEFL, 기준 미명시", S(3.8, 6, false, ["TOEFL_IBT_NEW", "4.5", "2026-04-01"]), "row-95", "조건부"],
  ["S5' 신규 TOEFL, 기준 명시", S(3.8, 6, false, ["TOEFL_IBT_NEW", "4.5", "2026-04-01"]), "row-10", "가능"],
  ["S8 학점 미달", S(2.8, 6, false, ["TOEFL_IBT", "100", "2026-03-01"]), "row-95", "불가"],
  ["S9 학사경고", S(4.2, 6, true, ["TOEFL_IBT", "100", "2026-03-01"]), "row-72", "불가"],
  ["S10 학기 미달", S(4.0, 2, false, ["TOEFL_IBT", "100", "2026-03-01"]), "row-3", "불가"],
  ["S12 ITP 미명시", S(4.0, 6, false, ["TOEFL_ITP", "600", "2026-03-01"]), "row-10", "조건부"],
  ["S12' ITP 명시 대학", S(4.0, 6, false, ["TOEFL_ITP", "600", "2026-03-01"]), "row-95", "가능"],
  ["JLPT N1 ≥ N2", S(3.0, 4, false, ["JLPT", "N1", "2025-12-01"]), "row-72", "가능"],
  ["MBS 명시 대학", S(3.5, 4, false, ["TOEFL_MBS", "70", "2026-02-01"]), "row-95", "가능"],
  ["SAF(D3 한계: 기준 없음→가능)", S(2.0, 1, false), "row-128", "가능"],
];
let fail = 0;
for (const [name, st, rid, exp] of cases) {
  const r = judge(st, U[rid], TODAY);
  const [got, want] = Array.isArray(exp) ? [r.rules[exp[0]], exp[1]] : [r.verdict, exp];
  const ok = got === want;
  if (!ok) fail++;
  console.log(`${ok ? "OK" : "XX"} ${name.padEnd(28)} 기대 ${want} 결과 ${got}  ${r.reasons.join(" | ").slice(0, 110)}`);
}

// 문장 확인
const leiden = judge(S(3.4, 6, false, ["TOEFL_IBT", "85", "2026-03-14"]), U["row-2"], TODAY);
assert.match(leiden.reasons[0], /최소 학점은 3\.50\(4\.5 만점\)이고, 입력한 학점은 3\.40입니다\./);
assert.match(leiden.gaps[0], /학점 0\.10점 부족/);
const old = judge(S(3.8, 6, false, ["IELTS", "7.0", "2024-09-10"]), U["row-95"], TODAY);
assert.ok(old.reasons.some((x) => x.includes("2024년 11월 이전 응시분이라 인정되지 않습니다")));
const none = judge(S(3.8, 6, false), U["row-95"], TODAY);
assert.ok(none.reasons[0].includes("입력한 어학 성적이 없습니다"));
assert.equal(judge(S(3.5, 6, false), { ...U["row-2"], languageCriteria: [] }, TODAY).rules.rule2_gpa, "통과", "3.50 = 3.5 통과");

// 대안: 학점 기준 맞는 대학, 희망 국가 먼저
const all = Object.values(U).map((u, i) => ({ ...u, country: i % 2 ? "A" : "B", quota: i }));
const alts = findAlternatives({ ...S(3.0, 6, false, ["TOEFL_IBT", "100", "2026-03-01"]), countries: ["A"] }, all, TODAY);
assert.ok(alts.length > 0 && alts.length <= 5);
assert.ok(alts.every((a) => a.verdict !== "불가"));
assert.equal(alts[0].university.country, "A");
assert.equal(findAlternatives(S(4.5, 8, true), all, TODAY).length, 0, "학사경고면 대안 없음");
assert.equal(summarize([{ verdict: "가능" }, { verdict: "불가" }, { verdict: "불가" }]).text, "가능 1 / 조건부 0 / 불가 2");

// 입력 검사
assert.equal(scoreInputError("TOEFL_IBT", "85"), null);
assert.ok(scoreInputError("TOEFL_IBT", "130"));
assert.ok(scoreInputError("TOEFL_IBT", "85.5"));
assert.ok(scoreInputError("IELTS", "6.3"));
assert.equal(scoreInputError("IELTS", "6.5"), null);
assert.equal(scoreInputError("JLPT", "N2"), null);
assert.ok(scoreInputError("JLPT", "N6"));

console.log(`\n${cases.length - fail}/${cases.length} 사례 통과, 문장·대안·입력 검사 통과`);
process.exit(fail ? 1 : 0);
