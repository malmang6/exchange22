// 시험용 가짜 Airtable·Gemini 서버 (실제 서비스에 접속하지 않고 흐름만 확인).
// AIRTABLE_API_URL=http://127.0.0.1:4101  GEMINI_API_URL=http://127.0.0.1:4102 로 앱을 띄워 쓴다.
// GET http://127.0.0.1:4101/__dump 로 저장된 내용을 볼 수 있다.
import http from "node:http";

const store = { Universities: [], Students: [], Results: [] };
let seq = 0;
const newId = () => "rec" + String(++seq).padStart(14, "0");
export const calls = { airtable: 0, gemini: 0 };
let geminiMode = "good";
const explainRequests = [];
const mails = [];
let mailMode = "good";

const readBody = (req) => new Promise((ok) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => ok(b ? JSON.parse(b) : null)); });
const send = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };

function airtable(req, res) {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/__dump") return send(res, 200, store);
  if (url.pathname === "/__mode") { geminiMode = url.searchParams.get("gemini") ?? geminiMode; mailMode = url.searchParams.get("mail") ?? mailMode; return send(res, 200, { geminiMode, mailMode }); }
  if (url.pathname === "/__mails") return send(res, 200, { mails, explainRequests });
  if (url.pathname === "/__reset") { for (const k of Object.keys(store)) store[k] = []; seq = 0; mails.length = 0; explainRequests.length = 0; geminiMode = "good"; mailMode = "good"; return send(res, 200, {}); }
  calls.airtable++;
  if (req.headers.authorization !== "Bearer test-airtable-token") return send(res, 401, { error: { type: "AUTHENTICATION_REQUIRED" } });
  const m = url.pathname.match(/^\/v0\/(app[^/]+)\/([^/]+)(?:\/([^/]+))?$/);
  if (!m) return send(res, 404, { error: { type: "NOT_FOUND" } });
  const table = store[decodeURIComponent(m[2])];
  if (!table) return send(res, 404, { error: { type: "TABLE_NOT_FOUND" } });
  return readBody(req).then((body) => {
    if (req.method === "GET" && m[3]) {
      const r = table.find((x) => x.id === m[3]);
      return r ? send(res, 200, r) : send(res, 404, { error: { type: "NOT_FOUND" } });
    }
    if (req.method === "GET") {
      let rows = table;
      const f = url.searchParams.get("filterByFormula");
      if (f) rows = rows.filter((r) => evalFormula(f, r));
      const off = Number(url.searchParams.get("offset") || 0);
      const page = rows.slice(off, off + 100);
      const fields = url.searchParams.getAll("fields[]");
      const out = page.map((r) => ({ ...r, fields: fields.length ? Object.fromEntries(Object.entries(r.fields).filter(([k]) => fields.includes(k))) : r.fields }));
      return send(res, 200, { records: out, ...(off + 100 < rows.length ? { offset: String(off + 100) } : {}) });
    }
    if (req.method === "POST") {
      if (body.records.length > 10) return send(res, 422, { error: { type: "INVALID_RECORDS", message: "too many" } });
      let made;
      try { made = body.records.map((r) => {
        // Airtable처럼 빈 값/undefined는 저장하지 않음
        const fields = Object.fromEntries(Object.entries(r.fields).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== false));
        for (const [k, v] of Object.entries(fields)) {
          if (Array.isArray(v) && !v.every((id) => Object.values(store).flat().some((x) => x.id === id))) throw new Error("bad link " + k);
        }
        const rec = { id: newId(), createdTime: new Date().toISOString(), fields };
        table.push(rec);
        return rec;
      }); } catch (e) { return send(res, 422, { error: { type: "INVALID_VALUE_FOR_COLUMN", message: e.message } }); }
      return send(res, 200, { records: made });
    }
    if (req.method === "PATCH") {
      if (body.records.length > 10) return send(res, 422, { error: { type: "INVALID_RECORDS", message: "too many" } });
      const out = [];
      for (const r of body.records) {
        const rec = table.find((x) => x.id === r.id);
        if (!rec) return send(res, 404, { error: { type: "NOT_FOUND" } });
        for (const [k, v] of Object.entries(r.fields)) {
          if (v === null || v === "" || v === false) delete rec.fields[k];
          else rec.fields[k] = v;
        }
        out.push(rec);
      }
      return send(res, 200, { records: out });
    }
    send(res, 405, {});
  });
}

// 앱이 쓰는 몇 가지 수식만 흉내 낸다
function evalFormula(f, r) {
  let m;
  if ((m = f.match(/^OR\((.*)\)$/)) && f.includes("RECORD_ID()")) {
    const ids = [...f.matchAll(/RECORD_ID\(\)='(rec\w+)'/g)].map((x) => x[1]);
    return ids.includes(r.id);
  }
  if ((m = f.match(/^AND\((.*)\)$/))) {
    // AND({a}, NOT({b}), ...) 만 지원
    return m[1].split(/,\s*/).every((term) => {
      const n = term.match(/^NOT\(\{(\w+)\}\)$/);
      if (n) return !r.fields[n[1]];
      const p = term.match(/^\{(\w+)\}$/);
      if (p) return !!r.fields[p[1]];
      throw new Error("mock: 모르는 수식 조각 " + term);
    });
  }
  if ((m = f.match(/^\{(\w+)\}='([^']*)'$/))) return r.fields[m[1]] === m[2];
  if ((m = f.match(/^FIND\('([^']*)', \{(\w+)\}\)=1$/))) return (r.fields[m[2]] ?? "").startsWith(m[1]);
  throw new Error("mock: 모르는 수식 " + f);
}

// 아주 단순한 규칙으로 '정리'해 주는 가짜 Gemini. 사아대학은 일부러 원문에 없는 TOEFL_MBS를 넣어 행 실패를 만든다.
function fakeParse(row) {
  const t = row.criteriaText;
  const num = (re) => { const m = t.match(re); return m ? Number(m[1]) : null; };
  const lang = [];
  const add = (test, re) => { const m = t.match(re); if (m) lang.push({ test, min: m[1], raw: m[0] }); };
  add("TOEFL_IBT", /TOEFL iBT (\d{2,3})\b/);
  add("TOEFL_ITP", /TOEFL ITP (\d{3})/);
  add("IELTS", /IELTS (\d(?:\.\d)?)/);
  add("TOEIC", /TOEIC (\d{3})/);
  add("JLPT", /JLPT (N\d)/);
  add("HSK", /HSK (\d)급/);
  add("DELF", /DELF (B2|B1|C1)/);
  add("ZD", /Goethe-Zertifikat (B1|B2)/);
  add("TESTDAF", /TestDaF (TDN\d)/);
  add("DELE", /DELE (B1|B2)/);
  if (/My Best/i.test(t)) lang.push({ test: "TOEFL_MBS", min: "72", raw: "TOEFL My Best Score 인정" });
  if (t.includes("사아대학") || /One Skill/.test(t)) lang.push({ test: "TOEFL_MBS", min: "79", raw: "지어낸 값" });
  const major = /전공매칭 필수/.test(t) ? "필수" : /전공매칭 권장/.test(t) ? "권장" : /전공기준 : 제한 없음/.test(t) ? "제한없음" : null;
  return {
    rowId: row.rowId,
    minGpa: num(/(\d\.\d+) 이상/),
    minSemesters: num(/(\d+)학기 이수/),
    language: lang,
    sectionCondition: /각 영역|영역 \d/.test(t),
    majorMatch: major,
    reviewMemo: /홈페이지 참조/.test(t) ? "원문에 구체적인 기준이 없습니다." : "",
  };
}

function gemini(req, res) {
  calls.gemini++;
  if (req.headers["x-goog-api-key"] !== "test-gemini-key") return send(res, 403, { error: { message: "API key not valid" } });
  if (!req.url.includes("/models/gemini-3.8-flash:generateContent")) return send(res, 404, { error: { message: "model not found" } });
  return readBody(req).then((body) => {
    if (!body.generationConfig?.responseSchema || body.generationConfig.responseMimeType !== "application/json")
      return send(res, 400, { error: { message: "schema missing" } });
    const input = JSON.parse(body.contents[0].parts[0].text);
    const reply = (obj) => send(res, 200, { candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: "STOP" }] });
    if (input.counts) {
      // 판정 설명. geminiMode: good | bad(합격 가능성 언급) | error(500)
      explainRequests.push(input);
      if (geminiMode === "error") return send(res, 500, { error: { message: "mock 500" } });
      const c = input.counts;
      const total = c["가능"] + c["조건부"] + c["불가"];
      const summary = `희망 국가의 ${total}개 대학 중 가능 ${c["가능"]}곳, 조건부 ${c["조건부"]}곳, 불가 ${c["불가"]}곳으로 판정되었습니다. ` +
        (geminiMode === "bad" ? "가능 대학은 합격 가능성이 높습니다. " : "조건부 대학은 전공과 어학 영역별 점수를 확인해야 합니다. ") +
        `1차 온라인 지원은 ${input.schedule.onlineDeadline}에 마감됩니다.`;
      return reply({ summary, steps: ["조건부 대학의 전공과 개설 강의를 파견대학 홈페이지에서 확인하기", "스마트학생지원시스템에서 본인이 직접 온라인 지원하고, 서류를 소속 단과대학 행정실에 제출하기"] });
    }
    reply({ rows: input.rows.map(fakeParse) });
  });
}

// 가짜 Resend: 멱등 키가 같으면 새로 보내지 않는다
function mail(req, res) {
  if (req.headers.authorization !== "Bearer test-mail-key") return send(res, 401, { name: "validation_error", message: "API key is invalid" });
  return readBody(req).then((body) => {
    if (mailMode === "error") return send(res, 422, { name: "validation_error", message: "mock mail error" });
    const key = req.headers["idempotency-key"];
    const prev = mails.find((m) => m.key === key);
    if (prev) return send(res, 200, { id: prev.id });
    const m = { id: "mail_" + (mails.length + 1), key, ...body };
    mails.push(m);
    send(res, 200, { id: m.id });
  });
}

http.createServer(airtable).listen(4101, "127.0.0.1");
http.createServer(mail).listen(4103, "127.0.0.1");
http.createServer(gemini).listen(4102, "127.0.0.1");
console.log("mock airtable :4101, gemini :4102");
