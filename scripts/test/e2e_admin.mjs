// 관리자 화면 전체 흐름 시험 (가짜 서버 + 가상 엑셀). 실제 개인정보·실제 키 없음.
// 앞서: node scripts/test/mock_servers.mjs & , 앱을 가짜 서버 주소로 띄운 뒤 실행.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"); // 미리 깔린 Playwright 사용
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const APP = process.env.APP || "http://127.0.0.1:3100";
const dump = async () => (await fetch("http://127.0.0.1:4101/__dump")).json();
await fetch("http://127.0.0.1:4101/__reset"); // 다른 시험이 남긴 데이터 지우기(실행 순서와 상관없이 통과)
const ok = (m) => console.log("✔", m);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
const apiCalls = [];
page.on("request", (r) => r.url().includes("/api/") && apiCalls.push(`${r.method()} ${new URL(r.url()).pathname}`));

// 1) 토큰 없이 API 호출 → 401
let r = await fetch(`${APP}/api/admin/universities`);
assert.equal(r.status, 401); ok("토큰 없는 API 호출 401");
r = await fetch(`${APP}/api/admin/universities`, { headers: { "x-admin-token": "wrong" } });
assert.equal(r.status, 401); ok("틀린 토큰 401");

// 2) 토큰 화면
await page.goto(`${APP}/admin`);
await page.getByLabel("관리자 토큰").fill("wrong-token");
await page.getByRole("button", { name: "들어가기" }).click();
await page.getByText("관리자 토큰이 맞지 않습니다.").waitFor();
ok("틀린 토큰 → 오류 문구");
await page.getByLabel("관리자 토큰").fill("test-admin-token");
await page.getByRole("button", { name: "들어가기" }).click();
await page.getByRole("heading", { name: "관리자" }).waitFor();
assert.ok(!apiCalls.includes("GET /api/admin/universities"), "들어가자마자 목록을 부르면 안 됨");
ok("맞는 토큰 → 관리자 화면, 목록 자동 호출 없음");

// 3) 업로드
// 한글 파일 경로는 Playwright가 못 읽는 경우가 있어 내용을 직접 넘긴다
await page.locator("input[type=file]").setInputFiles({
  name: "가상_교환지리스트.xlsx",
  mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  buffer: readFileSync("test-data/가상_교환지리스트.xlsx"),
});
await page.getByRole("button", { name: "올리기" }).click();
await page.getByText("업로드 완료").waitFor();
await page.getByText("읽은 대학 11개 (선발인원 합계 21명) → 새로 저장 11개").waitFor();
await page.getByText("17행 제외: 선발인원이 정수가 아님: '미정'").waitFor();
let d = await dump();
assert.equal(d.Universities.length, 11);
assert.ok(d.Universities.every((u) => u.fields.parse_status === "대기" && !u.fields.published));
ok("업로드 11행 저장(대기·미공개), 합계행·'미정'행 제외");
await page.screenshot({ path: (process.env.SHOT_DIR ?? "/tmp") + "/1_upload.png" });

// 같은 파일 다시 올리면 모두 중복
await page.getByRole("button", { name: "올리기" }).click();
await page.getByText("새로 저장 0개").waitFor();
await page.getByText(/이미 있어서 건너뜀 11개/).waitFor();
assert.equal((await dump()).Universities.length, 11); ok("재업로드 중복 건너뜀");

// 4) 검수 탭: 새로고침 전에는 목록 없음
await page.getByRole("tab", { name: "AI 정리 · 검수 · 공개" }).click();
await page.getByText("[새로고침]을 눌러 대학 목록을 불러오세요.").waitFor();
await page.getByRole("button", { name: "새로고침" }).click();
await page.getByRole("button", { name: "AI 정리 실행 (대기 11개)" }).waitFor();
assert.equal(await page.getByTestId("uni-card").count(), 11);
ok("새로고침으로 11개 표시");

// 5) AI 정리 (5 + 5 + 1 세 묶음)
const before = apiCalls.filter((c) => c === "POST /api/admin/parse").length;
await page.getByRole("button", { name: "AI 정리 실행 (대기 11개)" }).click();
await page.getByRole("button", { name: "AI 정리 실행 (대기 0개)" }).waitFor(); // 마지막 묶음까지 끝날 때까지
await page.getByText(/AI 정리 중…/).waitFor({ state: "detached" });
await page.getByRole("button", { name: "실패 1개 다시 정리" }).waitFor();
assert.equal(apiCalls.filter((c) => c === "POST /api/admin/parse").length - before, 3);
d = await dump();
const by = (n) => d.Universities.find((u) => u.fields.name === n).fields;
assert.equal(by("(가상) 사아대학").parse_status, "실패");
assert.match(by("(가상) 사아대학").parse_error, /TOEFL_MBS: 원문에 'my best' 없음/);
assert.equal(by("(가상) 사아대학").ai_language, undefined, "실패 행에는 AI 값을 저장하지 않음");
assert.equal(by("(가상) 다라대학").parse_status, "완료");
assert.equal(by("(가상) 다라대학").ai_min_gpa, 3.3);
assert.equal(by("(가상) 다라대학").ai_min_semesters, 4);
assert.equal(by("(가상) 다라대학").ai_major_match, "필수");
assert.ok(d.Universities.every((u) => u.fields.final_language === undefined && !u.fields.published), "AI가 확정값·공개를 건드리지 않음");
ok("AI 정리: 5개씩 3번, 10개 완료 + 지어낸 값 1개 실패(AI 값 미저장), 확정값·공개 그대로");

// 실패 다시 정리 → 여전히 실패(가짜 서버 동작), 자동 재시도 없음 확인
const n1 = apiCalls.filter((c) => c === "POST /api/admin/parse").length;
await page.getByRole("button", { name: "실패 1개 다시 정리" }).click();
await page.waitForTimeout(1500);
assert.equal(apiCalls.filter((c) => c === "POST /api/admin/parse").length - n1, 1); ok("실패 다시 정리는 누른 횟수만큼만 호출");

// 6) 원문 확인 필요 표시
const meobeo = page.getByTestId("uni-card").filter({ hasText: "(가상) 머버대학" });
await meobeo.getByText(/원문 확인 필요/).waitFor(); ok("기준 없는 행에 '원문 확인 필요' 표시");

// 7) 검수: 공개 버튼은 확정 전 비활성 → AI 값 복사 → 확정 저장 → 공개
const dara = page.getByTestId("uni-card").filter({ hasText: "(가상) 다라대학" });
assert.ok(await dara.getByRole("button", { name: "공개", exact: true }).isDisabled()); ok("확정 전 공개 불가");
await dara.getByRole("button", { name: "AI 값 복사" }).click();
await dara.getByText("(저장 안 됨)").waitFor();
assert.ok(await dara.getByRole("button", { name: "공개", exact: true }).isDisabled()); ok("저장 안 된 변경이 있으면 공개 불가");
// 잘못된 값은 저장 거부
await dara.getByLabel("최소 학점 (비우면 기준 없음)").fill("5.0");
await dara.getByRole("button", { name: "확정 저장" }).click();
await dara.getByText("최소 학점은 0 초과 4.5 이하로 입력하세요.").waitFor(); ok("잘못된 학점 저장 거부");
await dara.getByLabel("최소 학점 (비우면 기준 없음)").fill("3.3");
await dara.getByLabel("학생에게 보일 메모 (판정은 바꾸지 않음)").fill("경영대학 과목만 수강 가능");
await dara.getByRole("button", { name: "확정 저장" }).click();
await dara.getByText("확정값을 저장했습니다.").waitFor();
await dara.getByRole("button", { name: "공개", exact: true }).click();
await dara.getByText("공개했습니다. 이제 학생 판정에 쓰입니다.").waitFor();
d = await dump();
const f = by("(가상) 다라대학");
assert.equal(f.final_min_gpa, 3.3); assert.equal(f.final_min_semesters, 4); assert.equal(f.final_major_match, "필수");
assert.deepEqual(JSON.parse(f.final_language).map((l) => l.test), ["TOEFL_IBT", "IELTS"]);
assert.equal(f.final_memo, "경영대학 과목만 수강 가능"); assert.ok(f.reviewed_at); assert.equal(f.published, true);
assert.equal(f.ai_min_gpa, 3.3, "AI 값은 그대로");
ok("확정 저장 + 공개 → Airtable final_* / published 저장, ai_* 유지");

// 8) 기준 없는 대학을 빈 확정값으로 저장·공개 (관리자 결정)
await meobeo.getByRole("button", { name: "확정 저장" }).click();
await meobeo.getByText("확정값을 저장했습니다.").waitFor();
assert.ok(by("(가상) 다라대학")); ok("빈 확정값도 '확정'으로 저장 가능");

// 9) API로 확정 전 공개 시도 → 거부
const gana = (await dump()).Universities.find((u) => u.fields.name === "(가상) 가나대학");
r = await fetch(`${APP}/api/admin/universities/${gana.id}`, { method: "PATCH", headers: { "x-admin-token": "test-admin-token", "Content-Type": "application/json" }, body: JSON.stringify({ action: "publish", published: true }) });
assert.equal(r.status, 400); ok("API로도 확정 전 공개 거부");
r = await fetch(`${APP}/api/admin/universities/${gana.id}`, { method: "PATCH", headers: { "x-admin-token": "test-admin-token", "Content-Type": "application/json" }, body: JSON.stringify({ action: "save", final: { minGpa: 3, minSemesters: null, language: [{ test: "TOEFL_IBT", min: "abc", raw: "" }], sectionCondition: false, majorMatch: null, memo: "" } }) });
assert.equal(r.status, 400); ok("API로 해석 불가 점수 저장 거부");

// 10) 필터
await page.locator("select").first().selectOption("published");
assert.equal(await page.getByTestId("uni-card").count(), 1); ok("'공개' 필터 1개");
await page.locator("select").first().selectOption("all");
await page.screenshot({ path: (process.env.SHOT_DIR ?? "/tmp") + "/2_review.png", fullPage: false });
await dara.scrollIntoViewIfNeeded();
await dara.screenshot({ path: (process.env.SHOT_DIR ?? "/tmp") + "/3_card.png" });

// 11) 나가기 → 토큰 지워짐
await page.getByRole("button", { name: "나가기" }).click();
await page.getByLabel("관리자 토큰").waitFor();
assert.equal(await page.evaluate(() => sessionStorage.getItem("exchange22.adminToken")), null); ok("나가기 → 토큰 삭제");

await browser.close();
console.log("관리자 e2e 모두 통과");
