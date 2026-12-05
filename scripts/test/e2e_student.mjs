// 학생 흐름 시험: 가상 엑셀로 대학을 공개한 뒤, 가상 학생으로 입력 → 저장 → 판정 → 결과 화면.
// 실제 개인정보·실제 키 없음. 앞서 mock_servers.mjs 와 앱(가짜 서버 주소)을 띄운다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const APP = process.env.APP || "http://127.0.0.1:3100";
const MOCK = "http://127.0.0.1:4101";
const H = { "x-admin-token": "test-admin-token" };
const ok = (m) => console.log("✔", m);
const dump = async () => (await fetch(`${MOCK}/__dump`)).json();
const api = async (path, init = {}) => {
  const r = await fetch(APP + path, { ...init, headers: { ...H, ...(init.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}), ...init.headers } });
  const d = await r.json();
  if (!r.ok) throw new Error(`${path} ${r.status} ${JSON.stringify(d)}`);
  return d;
};

await fetch(`${MOCK}/__reset`);

// 0) 공개 대학이 없을 때 입력 화면
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 1200 } });
await page.goto(APP);
await page.getByText("아직 공개된 대학이 없습니다.").waitFor();
ok("공개 대학 없음 → 준비 중 안내");

// 1) 관리자 API로 가상 대학 준비 (업로드 → AI 정리 → AI 값 그대로 확정 → 공개)
const fd = new FormData();
fd.append("file", new Blob([readFileSync("test-data/가상_교환지리스트.xlsx")]), "가상_교환지리스트.xlsx");
await api("/api/admin/upload", { method: "POST", body: fd });
let { universities } = await api("/api/admin/universities");
for (let i = 0; i < universities.length; i += 5) await api("/api/admin/parse", { method: "POST", body: JSON.stringify({ ids: universities.slice(i, i + 5).map((u) => u.id) }) });
({ universities } = await api("/api/admin/universities"));
const PUBLISH = ["(가상) 가나대학", "(가상) 다라대학", "(가상) 자차대학", "(가상) 머버대학", "(가상) 서어대학"];
for (const u of universities.filter((u) => PUBLISH.includes(u.name))) {
  const a = u.ai;
  await api(`/api/admin/universities/${u.id}`, { method: "PATCH", body: JSON.stringify({ action: "save", final: { minGpa: a.minGpa, minSemesters: a.minSemesters, language: a.language, sectionCondition: a.sectionCondition, majorMatch: a.majorMatch, memo: a.memo } }) });
  await api(`/api/admin/universities/${u.id}`, { method: "PATCH", body: JSON.stringify({ action: "publish", published: true }) });
}
ok(`가상 대학 ${PUBLISH.length}곳 공개`);

// 2) 입력 화면: 공개된 국가만 보임
await page.goto(APP);
await page.getByText("가상국A").waitFor();
const countryLabels = (await page.locator("label:has(input[type=checkbox])").allInnerTexts()).map((t) => t.split(/\s/)[0]);
assert.deepEqual(countryLabels.filter((t) => t.startsWith("가상국")), ["가상국A", "가상국C", "가상국H"], "공개한 국가만");
await page.getByText("이 서비스는 2027-1 1차 모집 기간을 가정해 운영 중입니다. (기준일: 2026. 7. 17.)").waitFor();
await page.getByText("D-9", { exact: true }).waitFor();
ok("입력 화면: 공개 국가만, 기준일 안내, 마감 D-9");

// 3) 입력 검사
await page.getByRole("button", { name: /판정 받기|다시 시도/ }).click();
await page.getByRole("alert").filter({ hasText: "학과를 입력하세요." }).waitFor();
await page.getByLabel("학과").fill("가상경영학과");
await page.getByLabel("이수 학기").fill("6");
await page.getByLabel("전체 평점평균 (4.5 만점)").fill("3.2");
await page.locator("label", { hasText: /^없음$/ }).click(); // 숨긴 라디오 대신 보이는 칸을 누른다
await page.getByRole("button", { name: "어학 성적 추가" }).click();
await page.getByLabel("점수 1").fill("130");
await page.getByLabel("응시일 1").fill("2026-03-01");
await page.locator("label", { hasText: "가상국A" }).click();
await page.locator("label", { hasText: "가상국H" }).click();
await page.getByLabel("메일 주소").fill("virtual.student@example.com");
await page.getByRole("button", { name: /판정 받기|다시 시도/ }).click();
await page.getByRole("alert").filter({ hasText: "점수 형식이 맞지 않습니다" }).waitFor();
ok("입력 검사: 빈 학과, 범위 밖 점수 거부");
await page.getByLabel("점수 1").fill("85");
await page.getByLabel("응시일 1").fill("2026-08-01");
await page.getByRole("button", { name: /판정 받기|다시 시도/ }).click();
await page.getByRole("alert").filter({ hasText: "기준일(2026-07-17) 이전" }).waitFor();
ok("미래 응시일 거부");
await page.getByLabel("응시일 1").fill("2026-03-01");
await page.getByLabel(/판정 결과 메일과/).check();
await page.getByRole("button", { name: /판정 받기|다시 시도/ }).click();
await page.waitForURL(/\/result\/[A-Za-z0-9_-]{32}$/);
ok("제출 → 결과 주소(32자 토큰)로 이동");

// 4) 결과 화면
await page.getByRole("heading", { name: "판정 결과" }).waitFor();
const summary = await page.getByTestId("summary").innerText();
assert.match(summary.replace(/\s+/g, " "), /가능 1곳.*조건부 1곳.*불가 2곳/);
const cards = page.getByTestId("result-card");
assert.equal(await cards.count(), 4);
const card = (n) => cards.filter({ hasText: n });
assert.match(await card("(가상) 가나대학").innerText(), /조건부[\s\S]*전공매칭 권장[\s\S]*영역별 최소 점수/);
assert.match(await card("(가상) 다라대학").innerText(), /불가[\s\S]*최소 학점은 3\.30\(4\.5 만점\)이고, 입력한 학점은 3\.20입니다/);
assert.match(await card("(가상) 머버대학").innerText(), /가능[\s\S]*원문 확인 필요/);
assert.match(await card("(가상) 서어대학").innerText(), /불가/);
ok("대학별 판정: 가나 조건부 / 다라 불가(학점) / 머버 가능+원문 확인 필요 / 서어 불가");
const body = await page.locator("main").innerText();
assert.equal((body.match(/AI 판정은 참고용입니다/g) || []).length >= 2, true, "고정 문구 위·아래");
assert.ok(body.includes("학점 기준이 맞는 대학"));
assert.ok(body.includes("(가상) 자차대학 (가상국C, 일본어"), "대안에 희망 국가 밖 대학도 포함");
assert.ok(body.includes("2027학년도 2학기 정규학기 해외파견 선발"));
assert.ok(body.includes("스마트학생지원시스템(onestop.pusan.ac.kr)"));
assert.ok(!body.includes("virtual.student@example.com"), "결과 화면에 메일 주소 없음");
const html = await page.content();
assert.ok(!html.includes("virtual.student@example.com"), "HTML에도 메일 주소 없음");
ok("결과 화면: 고정 문구 위·아래, 대안, 다음 모집, 지원 안내, 메일 주소 미표시");
await card("(가상) 다라대학").getByText("자세히").click();
await card("(가상) 다라대학").getByText("학점 0.10점 부족").waitFor();
await page.screenshot({ path: process.env.SHOT_DIR + "/4_result.png", fullPage: true });

// 5) 저장 내용
const d = await dump();
assert.equal(d.Students.length, 1);
const st = d.Students[0].fields;
assert.equal(st.department, "가상경영학과"); assert.equal(st.gpa, 3.2); assert.equal(st.notify_consent, true);
assert.equal(st.verdict_summary, "가능 1 / 조건부 1 / 불가 2");
assert.equal(d.Results.length, 4);
assert.ok(d.Results.every((r) => r.fields.student[0] === d.Students[0].id && r.fields.result_id.startsWith(st.submission_id + "-")));
const dara = d.Results.find((r) => r.fields.reasons.includes("3.30"));
assert.equal(dara.fields.verdict, "불가"); assert.equal(dara.fields.rule2_gpa, "불가");
ok("Airtable: 학생 1행, 판정결과 4행(학생·대학 연결, 규칙별 값)");

// 6) 없는 토큰 / 잘못된 토큰
await page.goto(`${APP}/result/${"x".repeat(32)}`);
await page.getByText("결과를 찾을 수 없습니다").waitFor();
await page.goto(`${APP}/result/abc`);
await page.getByText("결과를 찾을 수 없습니다").waitFor();
ok("없는 결과 주소 → 찾을 수 없음");

// 7) API 직접 호출: 공개 안 한 국가 거부
let r = await fetch(`${APP}/api/submit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ department: "가상", semesters: 6, gpa: 3, academicProbation: false, scores: [], countries: ["가상국B"], email: "a@example.com", notifyConsent: false }) });
assert.equal(r.status, 400); assert.match((await r.json()).error, /공개된 대학이 없는 국가/);
r = await fetch(`${APP}/api/submit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ department: "가상", semesters: 6, gpa: 5, academicProbation: false, scores: [], countries: ["가상국A"], email: "a@example.com", notifyConsent: false }) });
assert.equal(r.status, 400);
ok("API: 공개 안 한 국가·범위 밖 학점 거부");

await browser.close();
console.log("학생 e2e 모두 통과");
