import { NextResponse } from "next/server";

import { requireAdmin } from "@/server/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 관리자 토큰 확인만 한다(Airtable·Gemini 호출 없음).
export async function POST(req: Request) {
  return requireAdmin(req) ?? NextResponse.json({ ok: true });
}
