import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { env, now } from "@/server/env";
import { runReminders } from "@/server/reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Vercel Cron이 매일 KST 09:00에 부른다. Authorization: Bearer ${CRON_SECRET} 이 맞을 때만 동작.
export async function GET(req: Request) {
  const given = Buffer.from(req.headers.get("authorization") ?? "");
  let expected: Buffer;
  try {
    expected = Buffer.from(`Bearer ${env.cronSecret()}`);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    const report = await runReminders(now());
    console.log("reminders", JSON.stringify(report));
    return NextResponse.json(report);
  } catch (e) {
    console.error("reminders failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "리마인더 실행 실패" }, { status: 500 });
  }
}
