import { NextResponse } from "next/server";
import { z } from "zod";

import { buildExplainRequest, explainTimeout } from "@/server/explain";
import { now } from "@/server/env";
import { loadStudentResult, runExplanation, TOKEN_RE } from "@/server/students";

export const runtime = "nodejs";
export const maxDuration = 60;

// 결과 화면 [설명 다시 만들기] 버튼. 학생이 누를 때만 1회 호출(자동 재시도 없음). 이미 완료면 다시 만들지 않는다.
export async function POST(req: Request) {
  const startedAt = Date.now();
  const body = z.object({ token: z.string().regex(TOKEN_RE) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  try {
    const data = await loadStudentResult(body.data.token);
    if (!data) return NextResponse.json({ error: "결과를 찾을 수 없습니다." }, { status: 404 });
    if (data.aiStatus === "완료") return NextResponse.json({ ok: true });
    const alts = [...new Set(data.rows.flatMap((r) => r.alternatives.filter((l) => l.startsWith("- ")).map((l) => l.slice(2))))];
    const reqData = buildExplainRequest(
      data.rows.map((r) => ({ name: r.university?.name ?? "", country: r.university?.country ?? "", verdict: r.verdict, reasons: r.reasons })),
      alts,
      now(),
    );
    const r = await runExplanation(data.studentId, reqData, explainTimeout(startedAt));
    // 실패 이유(검사 항목·Gemini 오류 문구)는 키를 담지 않으므로 그대로 보여 준다
    if (!r.summary) return NextResponse.json({ error: `설명을 만들지 못했습니다 — ${r.error}` }, { status: 502 });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("explain route failed", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "설명을 만들지 못했습니다. 잠시 후 다시 눌러 주세요." }, { status: 500 });
  }
}
