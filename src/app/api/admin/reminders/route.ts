import { NextResponse } from "next/server";
import { z } from "zod";

import { errorResponse, requireAdmin } from "@/server/admin";
import { now } from "@/server/env";
import { runReminders } from "@/server/reminders";

export const runtime = "nodejs";
export const maxDuration = 60;

// 관리자 시험용: Cron과 같은 작업을 지금 1회 실행. 기준일(asOf)을 주면 그 날 09:00(KST)로 계산한다.
export async function POST(req: Request) {
  const denied = requireAdmin(req);
  if (denied) return denied;
  const body = z.object({ asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).safeParse(await req.json().catch(() => ({})));
  if (!body.success) return NextResponse.json({ error: "기준일 형식은 YYYY-MM-DD 입니다." }, { status: 400 });
  try {
    const asOf = body.data.asOf ? new Date(`${body.data.asOf}T09:00:00+09:00`) : now();
    return NextResponse.json(await runReminders(asOf));
  } catch (e) {
    return errorResponse(e);
  }
}
