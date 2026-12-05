import { NextResponse } from "next/server";

import { studentInputSchema } from "@/lib/student-input";
import { errorResponse } from "@/server/admin";
import { InputError, submitStudent } from "@/server/students";

export const runtime = "nodejs";
export const maxDuration = 60;

// 학생 제출. 입력 검사 → 저장 → 판정 → 결과 저장 → 결과 주소(토큰) 돌려줌.
export async function POST(req: Request) {
  const parsed = studentInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json({ error: first?.message ?? "입력 형식이 맞지 않습니다." }, { status: 400 });
  }
  try {
    const { token } = await submitStudent(parsed.data);
    return NextResponse.json({ token });
  } catch (e) {
    if (e instanceof InputError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("submit failed", e instanceof Error ? e.message : e);
    return errorResponse(new Error("저장 중 오류가 났습니다. 잠시 후 [다시 시도]를 눌러 주세요."));
  }
}
