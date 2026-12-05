import { NextResponse } from "next/server";
import { z } from "zod";

import { errorResponse, requireAdmin } from "@/server/admin";
import { getRecord, updateRecords } from "@/server/airtable";
import { finalValuesSchema, toLanguageJson } from "@/server/parse";
import { toAdminUniversity, UNI_TABLE, type UniFields } from "@/server/universities";

export const runtime = "nodejs";

const bodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), final: finalValuesSchema }),
  z.object({ action: z.literal("publish"), published: z.boolean() }),
]);

// 확정값 저장 / 공개·비공개. AI 값(ai_*)은 여기서 바꾸지 않는다.
export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!/^rec[A-Za-z0-9]{14}$/.test(id)) return NextResponse.json({ error: "잘못된 행 번호" }, { status: 400 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    return NextResponse.json({ error: `입력 오류 — ${msg}` }, { status: 400 });
  }
  try {
    const body = parsed.data;
    let fields: Partial<UniFields>;
    if (body.action === "save") {
      const f = body.final;
      fields = {
        final_min_gpa: f.minGpa,
        final_min_semesters: f.minSemesters,
        final_language: toLanguageJson(f.language.map((l) => ({ test: l.test, min: l.min.trim(), raw: l.raw.trim() }))),
        final_section_condition: f.sectionCondition,
        final_major_match: f.majorMatch,
        final_memo: f.memo,
        reviewed_at: new Date().toISOString(),
      };
    } else {
      if (body.published) {
        const cur = await getRecord<UniFields>(UNI_TABLE, id);
        if (!cur.fields.reviewed_at) {
          return NextResponse.json({ error: "확정값을 먼저 저장해야 공개할 수 있습니다." }, { status: 400 });
        }
      }
      fields = { published: body.published };
    }
    const [updated] = await updateRecords<UniFields>(UNI_TABLE, [{ id, fields }]);
    return NextResponse.json({ university: toAdminUniversity(updated) });
  } catch (e) {
    return errorResponse(e);
  }
}
