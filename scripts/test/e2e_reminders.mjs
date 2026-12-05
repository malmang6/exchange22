// 리마인더·결과 메일 보완·학생 목록 시험 (가짜 서버, 가상 학생).
// 앞서 e2e_student.mjs 처럼 mock_servers.mjs 와 앱을 띄운다. CRON_SECRET=test-cron-secret
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const APP = process.env.APP || "http://127.0.0.1:3100";
const MOCK = "http://127.0.0.1:4101";
const H = { "x-admin-token": "test-admin-token", "Content-Type": "application/json" };
const ok = (m) => console.log("✔", m);
const dump = async () => (await fetch(`${MOCK}/__dump`)).json();
const mails = async () => (await (await fetch(`${MOCK}/__mails`)).json()).mails;
const run = async (asOf) => {
  const r = await fetch(`${APP}/api/admin/reminders`, { method: "POST", headers: H, body: JSON.stringify(asOf ? { asOf } : {}) });
  assert.equal(r.status, 200);
  return r.json();
};

await fetch(`${MOCK}/__reset`);
// 대학 1곳 공개
const fd = new FormData();
fd.append("file", new Blob([readFileSync("test-data/가상_교환지리스트.xlsx")]), "v.xlsx");
await fetch(`${APP}/api/admin/upload`, { method: "POST", headers: { "x-admin-token": "test-admin-token" }, body: fd });
const { universities } = await (await fetch(`${APP}/api/admin/universities`, { headers: H })).json();
const u = universities.find((x) => x.name === "(가상) 머버대학");
await fetch(`${APP}/api/admin/universities/${u.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ action: "save", final: { minGpa: null, minSemesters: null, language: [], sectionCondition: false, majorMatch: null, memo: "" } }) });
await fetch(`${APP}/api/admin/universities/${u.id}`, { method: "PATCH", headers: H, body: JSON.stringify({ action: "publish", published: true }) });

// 가상 학생 3명: 동의 / 미동의 / 동의했지만 결과 메일 실패(mail_error)
const submit = (email, notifyConsent) =>
  fetch(`${APP}/api/submit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ department: "가상학과", semesters: 6, gpa: 3.5, academicProbation: false, scores: [], countries: ["가상국H"], email, notifyConsent }) }).then((r) => r.json());
await submit("yes@example.com", true);
await submit("no@example.com", false);
await fetch(`${MOCK}/__mode?mail=error`);
await submit("err@example.com", true);
await fetch(`${MOCK}/__mode?mail=good`);
assert.equal((await mails()).length, 1);
ok("가상 학생 3명 (동의·미동의·메일오류), 결과 메일 1통");

// Cron 엔드포인트 인증
let r = await fetch(`${APP}/api/cron/reminders`);
assert.equal(r.status, 401);
r = await fetch(`${APP}/api/cron/reminders`, { headers: { Authorization: "Bearer wrong" } });
assert.equal(r.status, 401);
r = await fetch(`${APP}/api/cron/reminders`, { headers: { Authorization: "Bearer test-cron-secret" } });
assert.equal(r.status, 200);
const rep0 = await r.json();
assert.equal(rep0.daysLeft, 9); assert.equal(rep0.kind, null); assert.equal(rep0.reminders.sent, 0);
ok("Cron: 비밀값 없으면 401, 맞으면 실행. 기준일(1/23)은 D-9라 리마인더 없음");

// D-7
let rep = await run("2027-01-25");
assert.equal(rep.kind, "d7"); assert.equal(rep.reminders.sent, 1);
let box = await mails();
const d7 = box.at(-1);
assert.deepEqual(d7.to, ["yes@example.com"]); assert.match(d7.subject, /마감 7일 전/);
for (const t of ["스마트학생지원시스템", "AI 판정은 참고용입니다", "소속 단과대학 행정실", "/result/", "지원 가능한 대학 ("]) assert.ok(d7.text.includes(t), t);
assert.ok(d7.html.includes("지원 가능한 대학 ("), "리마인더에도 가능 대학 칸");
assert.ok(/>D-7</.test(d7.html), "머리 칸 D-day가 리마인더 기준일과 같음");
rep = await run("2027-01-25");
assert.equal(rep.reminders.sent, 0); assert.equal((await mails()).length, box.length);
ok("D-7: 동의·오류 없는 학생 1명만, 같은 날 다시 실행해도 중복 없음");

rep = await run("2027-01-26");
assert.equal(rep.kind, null); assert.equal(rep.reminders.sent, 0);
rep = await run("2027-01-31");
assert.equal(rep.kind, "d1"); assert.equal(rep.reminders.sent, 1); assert.match((await mails()).at(-1).subject, /마감 1일 전/);
rep = await run("2027-01-31");
assert.equal(rep.reminders.sent, 0);
rep = await run("2027-02-02");
assert.equal(rep.kind, null); assert.match(rep.note, /마감되어/);
ok("D-1 1통(중복 없음), 리마인더 날 아님·마감 후에는 보내지 않음");

const d = await dump();
const yes = d.Students.find((s) => s.fields.email === "yes@example.com").fields;
assert.ok(yes.d7_sent_at && yes.d1_sent_at);
const err = d.Students.find((s) => s.fields.email === "err@example.com").fields;
assert.ok(!err.d7_sent_at && err.mail_error);
ok("Airtable: d7_sent_at·d1_sent_at 기록, 메일오류 학생은 건너뜀");

// 보완: 결과 메일을 시도조차 못 한 학생(제출 20분 전, 발송 기록·오류 없음)
await fetch(`${MOCK}/v0/appTEST00000000000/Students`, {
  method: "POST",
  headers: { Authorization: "Bearer test-airtable-token", "Content-Type": "application/json" },
  body: JSON.stringify({ records: [{ fields: { submission_id: "M".repeat(32), submitted_at: new Date(Date.now() - 20 * 60_000).toISOString(), email: "missed@example.com", notify_consent: true, verdict_summary: "가능 0 / 조건부 0 / 불가 0" } }] }),
});
await fetch(`${MOCK}/v0/appTEST00000000000/Students`, {
  method: "POST",
  headers: { Authorization: "Bearer test-airtable-token", "Content-Type": "application/json" },
  body: JSON.stringify({ records: [{ fields: { submission_id: "N".repeat(32), submitted_at: new Date().toISOString(), email: "fresh@example.com", notify_consent: true } }] }),
});
rep = await run("2027-01-26");
assert.equal(rep.resultMails.sent, 1);
assert.deepEqual((await mails()).at(-1).to, ["missed@example.com"]);
rep = await run("2027-01-26");
assert.equal(rep.resultMails.sent, 0);
ok("보완: 10분 지난 미발송 학생에게 결과 메일 1통, 방금 제출한 학생은 기다림, 다시 실행해도 중복 없음");

// 관리자 학생 목록
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.goto(`${APP}/admin`);
await page.evaluate(() => sessionStorage.setItem("exchange22.adminToken", "test-admin-token"));
await page.reload();
await page.getByRole("tab", { name: "학생 목록" }).click();
await page.getByText("[새로고침]을 눌러 학생 목록을 불러오세요.").waitFor();
await page.getByRole("tabpanel").or(page.locator("div:not([hidden])")).getByRole("button", { name: "새로고침" }).last().click();
await page.getByTestId("students-table").waitFor();
const html = await page.content();
assert.ok(html.includes("ye***@example.com") && !html.includes("yes@example.com"), "메일 가림");
assert.ok(html.includes("D-7 리마인더") || html.includes("결과 메일: 메일 발송 실패"), "오류 표시");
await page.screenshot({ path: (process.env.SHOT_DIR ?? "/tmp") + "/5_students.png" });
await browser.close();
ok("관리자 학생 목록: 새로고침으로만, 메일 주소 가림, 발송 상태·오류 표시");
console.log("리마인더 e2e 모두 통과");
