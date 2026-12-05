import { NextResponse } from "next/server";

import { errorResponse, requireAdmin } from "@/server/admin";
import { listRecords } from "@/server/airtable";
import { STUDENT_TABLE, type StudentFields } from "@/server/students";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 메일 주소 가리기: ab***@example.com */
const mask = (e: string) => {
  const [id, domain] = e.split("@");
  return domain ? `${id.slice(0, 2)}***@${domain}` : "***";
};

// 관리자 학생 목록. [새로고침]을 누를 때만 부른다. 메일은 가려서, 학점·어학 등 입력값은 보내지 않는다.
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const recs = await listRecords<StudentFields>(STUDENT_TABLE, {
      fields: ["submission_id", "submitted_at", "department", "verdict_summary", "ai_status", "email", "notify_consent", "result_mail_sent_at", "d7_sent_at", "d1_sent_at", "mail_error"],
    });
    const students = recs
      .map((r) => ({
        token: r.fields.submission_id ?? "",
        submittedAt: r.fields.submitted_at ?? "",
        department: r.fields.department ?? "",
        verdictSummary: r.fields.verdict_summary ?? "",
        aiStatus: r.fields.ai_status ?? "",
        email: r.fields.email ? mask(r.fields.email) : "",
        notify: !!r.fields.notify_consent,
        resultMailAt: r.fields.result_mail_sent_at ?? null,
        d7At: r.fields.d7_sent_at ?? null,
        d1At: r.fields.d1_sent_at ?? null,
        mailError: r.fields.mail_error ?? "",
      }))
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    return NextResponse.json({ students });
  } catch (e) {
    return errorResponse(e);
  }
}
