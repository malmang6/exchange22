#!/usr/bin/env node
// prompts/*.md 의 "## 시스템 지시문" 코드 블록을 src/server/prompts.generated.ts 로 옮긴다.
// AI 지시문의 원본은 md 파일이다. 빌드 전에 자동 실행된다(npm prebuild).
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pick = (file) => {
  const md = readFileSync(resolve(ROOT, "prompts", file), "utf8");
  const m = md.match(/## 시스템 지시문\s*```text\n([\s\S]*?)\n```/);
  if (!m) throw new Error(`${file}: "## 시스템 지시문" 아래 \`\`\`text 블록이 없습니다`);
  return m[1];
};
const out = `// 자동 생성 파일 — 직접 고치지 말고 prompts/*.md 를 고친 뒤 node scripts/sync_prompts.mjs
export const PARSE_SYSTEM_PROMPT = ${JSON.stringify(pick("01_명단정리.md"))};
export const EXPLAIN_SYSTEM_PROMPT = ${JSON.stringify(pick("02_판정설명.md"))};
`;
writeFileSync(resolve(ROOT, "src/server/prompts.generated.ts"), out);
console.log("prompts synced");
