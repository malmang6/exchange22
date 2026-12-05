#!/usr/bin/env node
// Airtable 베이스에 표 3개(Universities, Students, Results)와 필드를 만든다.
//
//   node scripts/airtable_setup.mjs          # 없는 표·필드만 만들고, 끝나면 점검
//   node scripts/airtable_setup.mjs --check  # 아무것도 만들지 않고 점검만
//
// - 토큰과 베이스 ID는 저장소 루트의 .env.local 에서 읽는다(AIRTABLE_TOKEN, AIRTABLE_BASE_ID).
// - 이미 있는 표·필드는 건드리지 않는다. 여러 번 실행해도 같은 결과.
// - 실패하면 그 자리에서 멈춘다. 자동으로 다시 시도하지 않는다.
// - 필요한 토큰 권한: 만들 때 schema.bases:read + schema.bases:write, 점검만 할 때 schema.bases:read

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { TABLES, BACKLINK_NAME } from "./airtable_schema.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK_ONLY = process.argv.includes("--check");
const API = process.env.AIRTABLE_API_URL || "https://api.airtable.com"; // 시험용으로만 바꿈

function loadEnv() {
  const file = resolve(ROOT, ".env.local");
  const env = {};
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  const token = process.env.AIRTABLE_TOKEN || env.AIRTABLE_TOKEN;
  const baseId = process.env.AIRTABLE_BASE_ID || env.AIRTABLE_BASE_ID;
  if (!token || !baseId) {
    console.error("✖ .env.local 에 AIRTABLE_TOKEN 과 AIRTABLE_BASE_ID 를 먼저 채워 주세요. (docs/환경세팅안내.md §5-3)");
    process.exit(1);
  }
  if (!/^app[A-Za-z0-9]{14}$/.test(baseId)) {
    console.error(`✖ AIRTABLE_BASE_ID 형식이 이상합니다: "${baseId}" (app 으로 시작하는 17글자)`);
    process.exit(1);
  }
  return { token, baseId };
}

const { token, baseId } = loadEnv();

async function api(method, path, body) {
  const res = await fetch(`${API}/v0/meta/bases/${baseId}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || data?.error?.type || JSON.stringify(data);
    const hint =
      res.status === 401 ? " → 토큰 값이 맞는지 확인하세요." :
      res.status === 403 ? " → 토큰 권한(scope)에 schema.bases:read/write 가 있는지, Access 에 이 베이스가 있는지 확인하세요." :
      res.status === 404 ? " → AIRTABLE_BASE_ID 가 맞는지 확인하세요." :
      res.status === 429 ? " → 호출 한도 초과. 30초 뒤 직접 다시 실행하세요." : "";
    throw new Error(`${method} ${path} 실패 (${res.status}): ${msg}${hint}`);
  }
  return data;
}

const getTables = async () => (await api("GET", "/tables")).tables;

function toApiField(f, tableIds) {
  if (!f.link) return f;
  const linkedTableId = tableIds[f.link];
  if (!linkedTableId) throw new Error(`링크 대상 표 ${f.link} 가 없습니다.`);
  return { name: f.name, type: "multipleRecordLinks", options: { linkedTableId, prefersSingleRecordLink: true } };
}

async function create() {
  let tables = await getTables();
  const byName = () => Object.fromEntries(tables.map((t) => [t.name, t]));

  // 1) 표 만들기 (링크 칸이 있는 Results는 나머지 두 표 다음에)
  for (const spec of TABLES) {
    if (byName()[spec.name]) {
      console.log(`· 표 ${spec.name}: 이미 있음`);
      continue;
    }
    const ids = Object.fromEntries(tables.map((t) => [t.name, t.id]));
    const t = await api("POST", "/tables", {
      name: spec.name,
      description: spec.description,
      fields: spec.fields.map((f) => toApiField(f, ids)),
    });
    console.log(`✔ 표 ${spec.name}: 만듦 (필드 ${t.fields.length}개)`);
    tables = await getTables();
  }

  // 2) 이미 있던 표에 빠진 필드 추가 (첫 번째 칸은 표를 만들 때만 정해지므로 제외)
  for (const spec of TABLES) {
    const t = byName()[spec.name];
    const have = new Set(t.fields.map((f) => f.name));
    const ids = Object.fromEntries(tables.map((x) => [x.name, x.id]));
    for (const f of spec.fields.slice(1)) {
      if (have.has(f.name)) continue;
      await api("POST", `/tables/${t.id}/fields`, toApiField(f, ids));
      console.log(`✔ ${spec.name}.${f.name}: 추가`);
    }
  }
  tables = await getTables();

  // 3) 링크의 반대쪽 칸(Universities·Students 에 자동 생성) 이름을 results 로 바꾸기
  const results = byName()["Results"];
  for (const target of ["Universities", "Students"]) {
    const t = byName()[target];
    const back = t.fields.filter((f) => f.type === "multipleRecordLinks" && f.options?.linkedTableId === results.id);
    for (const f of back) {
      if (f.name === BACKLINK_NAME) continue;
      if (t.fields.some((x) => x.name === BACKLINK_NAME)) {
        console.log(`! ${target}: '${f.name}' 링크 칸이 더 있습니다. 화면에서 지워 주세요.`);
        continue;
      }
      await api("PATCH", `/tables/${t.id}/fields/${f.id}`, { name: BACKLINK_NAME });
      console.log(`✔ ${target}.${f.name} → ${BACKLINK_NAME} 이름 변경`);
    }
  }
}

function expectedType(f) {
  return f.link ? "multipleRecordLinks" : f.type;
}

async function check() {
  const tables = await getTables();
  const byName = Object.fromEntries(tables.map((t) => [t.name, t]));
  let problems = 0;
  const bad = (msg) => {
    problems++;
    console.log(`✖ ${msg}`);
  };

  for (const spec of TABLES) {
    const t = byName[spec.name];
    if (!t) {
      bad(`표 ${spec.name} 없음`);
      continue;
    }
    const fields = Object.fromEntries(t.fields.map((f) => [f.name, f]));
    if (t.fields[0]?.name !== spec.fields[0].name)
      bad(`${spec.name}: 첫 번째 칸이 '${t.fields[0]?.name}' (기대: '${spec.fields[0].name}')`);
    for (const f of spec.fields) {
      const got = fields[f.name];
      if (!got) {
        bad(`${spec.name}.${f.name} 없음`);
        continue;
      }
      if (got.type !== expectedType(f)) bad(`${spec.name}.${f.name} 형식 ${got.type} (기대: ${expectedType(f)})`);
      if (f.type === "singleSelect") {
        const want = f.options.choices.map((c) => c.name).join(",");
        const have = (got.options?.choices || []).map((c) => c.name).join(",");
        if (want !== have) bad(`${spec.name}.${f.name} 선택지 [${have}] (기대: [${want}])`);
      }
      if (f.link && got.options?.prefersSingleRecordLink === false)
        bad(`${spec.name}.${f.name}: "Allow linking to multiple records"가 켜져 있음 → Edit field에서 끄세요`);
      if (f.type === "number" && got.options?.precision !== f.options.precision)
        bad(`${spec.name}.${f.name} 소수 자릿수 ${got.options?.precision} (기대: ${f.options.precision})`);
    }
    const expectedNames = new Set([...spec.fields.map((f) => f.name), ...(spec.name === "Results" ? [] : [BACKLINK_NAME])]);
    const extra = t.fields.map((f) => f.name).filter((n) => !expectedNames.has(n));
    if (extra.length) console.log(`! ${spec.name}: 기획서에 없는 칸 ${extra.join(", ")} (지워도 됩니다)`);
    if (spec.name !== "Results" && !fields[BACKLINK_NAME]) bad(`${spec.name}.${BACKLINK_NAME} (Results 링크) 없음`);
    console.log(`· ${spec.name}: 필드 ${t.fields.length}개`);
  }
  const others = tables.map((t) => t.name).filter((n) => !TABLES.some((s) => s.name === n));
  if (others.length) console.log(`! 기획서에 없는 표: ${others.join(", ")} → Airtable 화면에서 지워 주세요 (API로는 표를 지울 수 없음)`);

  console.log(problems ? `\n점검 결과: 문제 ${problems}건` : "\n점검 결과: 기획서와 일치합니다 ✔");
  return problems;
}

try {
  if (!CHECK_ONLY) await create();
  const problems = await check();
  process.exit(problems ? 1 : 0);
} catch (e) {
  console.error(`✖ ${e.message}`);
  process.exit(1);
}
