// 관리자 화면 → 서버 API 호출. 실패해도 자동으로 다시 시도하지 않는다.
// 관리자 토큰은 이 브라우저 탭(sessionStorage)에만 두고, 요청 머리글로 보낸다.

const KEY = "exchange22.adminToken";

export const tokenStore = {
  get: () => {
    try {
      return sessionStorage.getItem(KEY) ?? "";
    } catch {
      return "";
    }
  },
  set: (t: string) => {
    try {
      sessionStorage.setItem(KEY, t);
    } catch {}
  },
  clear: () => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {}
  },
};

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("x-admin-token", tokenStore.get());
  if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers, cache: "no-store" });
  } catch {
    throw new ApiError("서버에 연결하지 못했습니다.", 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback =
      res.status === 504 ? "서버 처리 시간(60초)을 넘겨 중단되었습니다 (HTTP 504)" : `요청 실패 (HTTP ${res.status})`;
    throw new ApiError(data?.error || fallback, res.status);
  }
  return data as T;
}
