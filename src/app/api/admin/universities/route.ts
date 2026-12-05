import { NextResponse } from "next/server";

import { errorResponse, requireAdmin } from "@/server/admin";
import { listUniversities, toAdminUniversity } from "@/server/universities";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 관리자 대학 목록. 화면의 [새로고침] 버튼을 눌렀을 때만 부른다.
export async function GET(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  try {
    const records = await listUniversities();
    return NextResponse.json({ universities: records.map(toAdminUniversity) });
  } catch (e) {
    return errorResponse(e);
  }
}
