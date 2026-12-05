import "server-only";

import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

import { env } from "./env";

/** 관리자 토큰 확인. 맞지 않으면 401 응답을 돌려준다. */
export function requireAdmin(req: Request): NextResponse | null {
  const given = req.headers.get("x-admin-token") ?? "";
  let expected: string;
  try {
    expected = env.adminToken();
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "관리자 토큰이 맞지 않습니다." }, { status: 401 });
  }
  return null;
}

/** 오류를 화면에 보여 줄 메시지로 바꾼다 (키 값은 메시지에 들어가지 않음) */
export function errorResponse(e: unknown, status = 500) {
  const message = e instanceof Error ? e.message : "알 수 없는 오류";
  return NextResponse.json({ error: message }, { status });
}
