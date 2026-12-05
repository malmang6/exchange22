import "server-only";

import ExcelJS from "exceljs";

// 교환지 엑셀 읽기 (docs/작업기획서.md §2.3).
// 국제처 실제 엑셀(시트 '27-1학기(정규 1차)', 4행 열 제목, 5행 합계)과 표준 6열 엑셀을 모두 받는다.

export type UniversityRow = {
  name: string;
  nameEn: string;
  programType: "교환" | "교비" | null;
  country: string;
  language: string;
  quota: number;
  criteriaRaw: string;
  majorMatchRaw: string;
  detailsRaw: string;
};

export type ExcelResult = {
  sheetName: string;
  headerRow: number;
  rows: UniversityRow[];
  quotaSum: number;
  skipped: { row: number; reason: string }[];
};

/** 열 제목 대응표: 공백·줄바꿈을 지운 제목으로 비교한다 */
const COLUMNS = {
  seq: { aliases: ["연번", "번호"], required: false },
  programType: { aliases: ["구분"], required: false },
  name: { aliases: ["대학명(국문)", "대학명"], required: true },
  nameEn: { aliases: ["대학명(영문)"], required: false },
  country: { aliases: ["파견국", "국가"], required: true },
  language: { aliases: ["언어"], required: true },
  quota: { aliases: ["정규1차TO", "선발인원", "TO"], required: true },
  criteria: { aliases: ["자격기준(원문)", "자격기준"], required: true, prefix: true },
  majorMatch: { aliases: ["전공매칭"], required: false },
  details: { aliases: ["세부사항"], required: false },
} as const;

type ColKey = keyof typeof COLUMNS;

const squash = (s: string) => s.replace(/\s+/g, "");
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v && Array.isArray(v.richText)) return v.richText.map((r) => r.text).join("");
    if ("text" in v && typeof v.text === "string") return v.text;
    if ("result" in v && v.result !== undefined && v.result !== null) return cellText(v.result as ExcelJS.CellValue);
  }
  return "";
}

function matchHeader(header: string): ColKey | null {
  const h = squash(header);
  for (const [key, col] of Object.entries(COLUMNS) as [ColKey, (typeof COLUMNS)[ColKey]][]) {
    for (const a of col.aliases) {
      if (h === a || ("prefix" in col && col.prefix && h.startsWith(a))) return key;
    }
  }
  return null;
}

function findHeader(ws: ExcelJS.Worksheet): { row: number; cols: Partial<Record<ColKey, number>> } | null {
  const last = Math.min(ws.rowCount, 15);
  for (let r = 1; r <= last; r++) {
    const cols: Partial<Record<ColKey, number>> = {};
    ws.getRow(r).eachCell({ includeEmpty: false }, (cell, c) => {
      const key = matchHeader(cellText(cell.value));
      if (key && cols[key] === undefined) cols[key] = c;
    });
    if (cols.name !== undefined && cols.criteria !== undefined) return { row: r, cols };
  }
  return null;
}

export class ExcelFormatError extends Error {}

export async function readUniversityExcel(buf: ArrayBuffer): Promise<ExcelResult> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf);
  } catch {
    throw new ExcelFormatError("엑셀(.xlsx) 파일을 읽을 수 없습니다.");
  }
  // 열 제목이 맞는 첫 시트를 쓴다 (실제 엑셀은 1번 시트가 '지원 전 유의사항')
  let found: { ws: ExcelJS.Worksheet; row: number; cols: Partial<Record<ColKey, number>> } | null = null;
  for (const ws of wb.worksheets) {
    const h = findHeader(ws);
    if (h) {
      found = { ws, ...h };
      break;
    }
  }
  if (!found) throw new ExcelFormatError("'대학명'과 '자격기준' 열 제목이 있는 시트를 찾지 못했습니다.");

  const missing = (Object.entries(COLUMNS) as [ColKey, (typeof COLUMNS)[ColKey]][])
    .filter(([k, c]) => c.required && found.cols[k] === undefined)
    .map(([, c]) => c.aliases[0]);
  if (missing.length) throw new ExcelFormatError(`필수 열이 없습니다: ${missing.join(", ")}`);

  const { ws, row: headerRow, cols } = found;
  const get = (r: ExcelJS.Row, k: ColKey) => (cols[k] === undefined ? "" : cellText(r.getCell(cols[k]!).value));
  const rows: UniversityRow[] = [];
  const skipped: ExcelResult["skipped"] = [];

  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const name = oneLine(get(row, "name"));
    const seq = oneLine(get(row, "seq"));
    if (!name && !oneLine(get(row, "criteria"))) continue; // 빈 줄
    if (cols.seq !== undefined && !/^\d+$/.test(seq)) {
      skipped.push({ row: r, reason: `연번이 숫자가 아님(합계 행 등): '${seq || name}'` });
      continue;
    }
    if (!name) {
      skipped.push({ row: r, reason: "대학명 없음" });
      continue;
    }
    const quotaText = oneLine(get(row, "quota")).replace(/명$/, "");
    const quota = Number(quotaText);
    if (!Number.isInteger(quota) || quota < 0) {
      skipped.push({ row: r, reason: `선발인원이 정수가 아님: '${quotaText}'` });
      continue;
    }
    const pt = oneLine(get(row, "programType"));
    rows.push({
      name,
      nameEn: oneLine(get(row, "nameEn")),
      programType: pt === "교환" || pt === "교비" ? pt : null,
      country: oneLine(get(row, "country")),
      language: oneLine(get(row, "language")),
      quota,
      criteriaRaw: get(row, "criteria").replace(/\r\n?/g, "\n").trim(),
      majorMatchRaw: oneLine(get(row, "majorMatch")),
      detailsRaw: get(row, "details").replace(/\r\n?/g, "\n").trim(),
    });
  }
  return { sheetName: ws.name, headerRow, rows, quotaSum: rows.reduce((a, b) => a + b.quota, 0), skipped };
}
