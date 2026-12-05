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
await page.getByText("테스트용 기준 시각으로 운영 중입니다. (기준일: 2027. 1. 23.)").waitFor();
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
await page.getByLabel("응시일 1").fill("2027-03-01");
await page.getByRole("button", { name: /판정 받기|다시 시도/ }).click();
await page.getByRole("alert").filter({ hasText: "기준일(2027-01-23) 이전" }).waitFor();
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
await page.screenshot({ path: (process.env.SHOT_DIR ?? "/tmp") + "/4_result.png", fullPage: true });

// 5) 저장 내용
const d = await dump();
assert.equal(d.Students.length, 1);  // (뒤 단계에서 가상 학생을 더 만든다)
const st = d.Students[0].fields;
assert.equal(st.department, "가상경영학과"); assert.equal(st.gpa, 3.2); assert.equal(st.notify_consent, true);
assert.equal(st.verdict_summary, "가능 1 / 조건부 1 / 불가 2");
assert.equal(d.Results.length, 4);
assert.ok(d.Results.every((r) => r.fields.student[0] === d.Students[0].id && r.fields.result_id.startsWith(st.submission_id + "-")));
const dara = d.Results.find((r) => r.fields.reasons.includes("3.30"));
assert.equal(dara.fields.verdict, "불가"); assert.equal(dara.fields.rule2_gpa, "불가");
ok("Airtable: 학생 1행, 판정결과 4행(학생·대학 연결, 규칙별 값)");

// 5-1) AI 설명과 결과 메일
const ai = page.locator("section", { has: page.getByRole("heading", { name: "AI 설명" }) });
await ai.getByText("가능 1곳, 조건부 1곳, 불가 2곳").waitFor();
assert.match(await ai.innerText(), /AI 판정은 참고용입니다/, "AI 설명 바로 아래 고정 문구");
const st1 = (await dump()).Students[0].fields;
assert.equal(st1.ai_status, "완료"); assert.ok(JSON.parse(st1.ai_steps).length >= 2); assert.ok(st1.result_mail_sent_at); assert.equal(st1.mail_error, undefined);
let box = await (await fetch(`${MOCK}/__mails`)).json();
assert.equal(box.mails.length, 1);
const mail = box.mails[0];
assert.deepEqual(mail.to, ["virtual.student@example.com"]);
assert.match(mail.subject, /결과 요약: 가능 1곳 · 1차 지원 마감 2\/1/);
assert.ok(mail.text.includes("가능 1곳 · 조건부 1곳 · 불가 2곳"), "글자 메일에 판정 수");
const okUni = (await dump()).Universities.find((u) => u.id === d.Results.find((r) => r.fields.verdict === "가능").fields.university[0]).fields.name;
for (const t of ["지원 가능한 대학 (1곳)", okUni, `지원 가능: ${okUni}`])
  assert.ok(mail.html.includes(t), `메일 HTML에 '${t}'`);
assert.ok(mail.text.includes("지원 가능한 대학 (1곳)") && mail.text.includes(okUni), "글자 메일에 가능 대학");
for (const t of ["스마트학생지원시스템(onestop.pusan.ac.kr)", "AI 판정은 참고용입니다", "소속 단과대학 행정실", `https://exchange22.vercel.app/result/${st1.submission_id}`, "기준일: 2027. 1. 23.", "임의로 정한 날짜", "2027학년도 2학기"])
  assert.ok(mail.text.includes(t) && mail.html.includes(t.replace("&", "&amp;")), `메일에 '${t}'`);
assert.equal(mail.key, `${st1.submission_id}-result`);
const sentReq = JSON.stringify(box.explainRequests[0]);
assert.ok(!sentReq.includes("virtual.student") && !sentReq.includes("가상경영학과"), "AI에 메일·학과를 보내지 않음");
ok("AI 설명 표시 + 고정 문구, 결과 메일 1통(요약·링크·지원 안내·고정 문구), AI 요청에 개인정보 없음");

// 5-2) AI 설명 검사 실패 → 저장 안 함, 동의 안 하면 메일 없음, [설명 다시 만들기]
await fetch(`${MOCK}/__mode?gemini=bad`);
const submitApi = (extra) => fetch(`${APP}/api/submit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ department: "가상학과", semesters: 6, gpa: 3.6, academicProbation: false, scores: [{ test: "IELTS", score: "7.0", date: "2026-02-01" }], countries: ["가상국A"], email: "virtual2@example.com", notifyConsent: false, ...extra }) }).then((r) => r.json());
const t2 = (await submitApi({})).token;
assert.ok(t2);
const st2 = (await dump()).Students.find((x) => x.fields.submission_id === t2).fields;
assert.equal(st2.ai_status, "실패"); assert.equal(st2.ai_summary, undefined, "검사 실패한 설명은 저장하지 않음");
assert.equal(st2.result_mail_sent_at, undefined); assert.equal((await (await fetch(`${MOCK}/__mails`)).json()).mails.length, 1, "동의 안 하면 메일 없음");
await page.goto(`${APP}/result/${t2}`);
await page.getByText("설명을 불러오지 못했습니다.").waitFor();
const geminiCalls = (await (await fetch(`${MOCK}/__mails`)).json()).explainRequests.length;
await page.waitForTimeout(1500);
assert.equal((await (await fetch(`${MOCK}/__mails`)).json()).explainRequests.length, geminiCalls, "화면이 스스로 다시 부르지 않음");
await fetch(`${MOCK}/__mode?gemini=good`);
await page.getByRole("button", { name: "설명 다시 만들기" }).click();
await page.getByText("가능 0곳, 조건부 2곳, 불가 0곳").waitFor();
ok("AI 설명 검사 실패 → 미저장·실패 안내, 동의 없으면 메일 없음, [설명 다시 만들기]로 생성");

// 5-3) 메일 실패 → 오류 기록, 다시 보내지 않음
await fetch(`${MOCK}/__mode?mail=error`);
const t3 = (await submitApi({ notifyConsent: true, email: "virtual3@example.com" })).token;
const st3 = (await dump()).Students.find((x) => x.fields.submission_id === t3).fields;
assert.match(st3.mail_error, /결과 메일: 메일 발송 실패 \(422\)/); assert.equal(st3.result_mail_sent_at, undefined);
await fetch(`${MOCK}/__mode?mail=good&gemini=error`);
const t4 = (await submitApi({ notifyConsent: true, email: "virtual4@example.com" })).token;
const st4 = (await dump()).Students.find((x) => x.fields.submission_id === t4).fields;
assert.equal(st4.ai_status, "실패"); assert.ok(st4.result_mail_sent_at, "AI가 실패해도 결과 메일은 보냄");
const m4 = (await (await fetch(`${MOCK}/__mails`)).json()).mails.at(-1);
assert.ok(!m4.text.includes("AI 설명"), "AI 설명 없이 규칙 결과만"); assert.ok(m4.text.includes("지원 가능한 대학 (") && /■ (조건부|불가) \(/.test(m4.text), "가능 대학 칸 + 규칙 결과");
await fetch(`${MOCK}/__mode?gemini=good`);
ok("메일 실패 → mail_error 기록(재발송 없음), Gemini 오류여도 제출·메일은 성공");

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
