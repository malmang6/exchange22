// AI 설명 검사 시험: 2단계 예시(test-data/판정설명_예시.json)의 좋은 예는 통과, 나쁜 예 3개는 걸러야 한다.
// 실행: node --conditions=react-server --import tsx scripts/test/explain.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { buildExplainRequest, checkExplanation } from "../../src/server/explain";

const ex = JSON.parse(readFileSync(new URL("../../test-data/판정설명_예시.json", import.meta.url), "utf8"));
const good = checkExplanation(ex.request, ex.expected_good);
assert.deepEqual(good.errors, []);
console.log("✔ 좋은 예시 통과");
for (const bad of ex.expected_bad_examples) {
  const r = checkExplanation(ex.request, { summary: bad.summary, steps: bad.steps });
  assert.ok(r.errors.length > 0, bad.이유);
  console.log(`✔ 나쁜 예시(${bad.이유}) 걸러냄: ${r.errors.join("; ")}`);
}
assert.ok(checkExplanation(ex.request, { ...ex.expected_good, extra: 1 }).errors.length, "모르는 칸");
assert.ok(checkExplanation(ex.request, { summary: ex.expected_good.summary, steps: ["하나만"] }).errors.length, "steps 1개");

const req = buildExplainRequest(
  [{ name: "A", country: "X", verdict: "불가", reasons: ["r"] }, ...Array.from({ length: 8 }, (_, i) => ({ name: `B${i}`, country: "X", verdict: "가능" as const, reasons: [] }))],
  [],
  new Date("2026-07-17T00:00:00Z"),
);
assert.deepEqual(req.counts, { 가능: 8, 조건부: 0, 불가: 1 });
assert.equal(req.results.length, 6, "판정별 최대 5개");
assert.equal(req.results[0].verdict, "불가", "불가 먼저");
assert.equal(req.schedule.onlineDeadline, "2026. 7. 26.(일) 18:00");
assert.ok(!JSON.stringify(req).includes("@"), "개인정보 없음");
console.log("✔ 요청 만들기: 판정 수, 판정별 5개, 마감 표기, 개인정보 없음");
