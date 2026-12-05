import { NextResponse } from "next/server";

import { errorResponse, requireAdmin } from "@/server/admin";
import { createRecords, listRecords } from "@/server/airtable";
import { ExcelFormatError, readUniversityExcel } from "@/server/excel";
import { UNI_TABLE, type UniFields } from "@/server/universities";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;
const key = (name: string, country: string) => `${name.replace(/\s+/g, "")}|${country.replace(/\s+/g, "")}`;

// 교환지 엑셀 → Universities 표. 이미 있는 대학(대학명+파견국)은 건너뛴다.
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "파일이 없습니다." }, { status: 400 });
    if (!file.name.toLowerCase().endsWith(".xlsx")) return NextResponse.json({ error: ".xlsx 파일만 올릴 수 있습니다." }, { status: 400 });
    if (file.size > MAX_BYTES) return NextResponse.json({ error: "파일이 5MB보다 큽니다." }, { status: 400 });

    let excel;
    try {
      excel = await readUniversityExcel(await file.arrayBuffer());
    } catch (e) {
      if (e instanceof ExcelFormatError) return NextResponse.json({ error: e.message }, { status: 400 });
      throw e;
    }
    if (!excel.rows.length) return NextResponse.json({ error: "읽은 대학 행이 없습니다." }, { status: 400 });

    const existing = await listRecords<UniFields>(UNI_TABLE, { fields: ["name", "country"] });
    const seen = new Set(existing.map((r) => key(r.fields.name ?? "", r.fields.country ?? "")));
    const batch = `${new Date().toISOString().slice(0, 19)}Z ${file.name}`.slice(0, 200);
    const duplicates: string[] = [];
    const toCreate: UniFields[] = [];
    for (const r of excel.rows) {
      const k = key(r.name, r.country);
      if (seen.has(k)) {
        duplicates.push(`${r.name} (${r.country})`);
        continue;
      }
      seen.add(k);
      toCreate.push({
        name: r.name,
        name_en: r.nameEn || undefined,
        program_type: r.programType ?? undefined,
        country: r.country,
        language: r.language,
        quota: r.quota,
        criteria_raw: r.criteriaRaw,
        major_match_raw: r.majorMatchRaw || undefined,
        details_raw: r.detailsRaw || undefined,
        upload_batch: batch,
        parse_status: "대기",
        published: false,
      });
    }
    const created = await createRecords<UniFields>(UNI_TABLE, toCreate);
    return NextResponse.json({
      sheetName: excel.sheetName,
      headerRow: excel.headerRow,
      read: excel.rows.length,
      quotaSum: excel.quotaSum,
      created: created.length,
      duplicates,
      skipped: excel.skipped,
    });
  } catch (e) {
    return errorResponse(e);
  }
}
