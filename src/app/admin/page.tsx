"use client";

import { KeyRound, LogOut } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

import { adminFetch, ApiError, tokenStore } from "./api";
import { ReviewTab } from "./review-tab";
import { UploadTab } from "./upload-tab";

const TABS = [
  { id: "upload", label: "엑셀 업로드" },
  { id: "review", label: "AI 정리 · 검수 · 공개" },
  { id: "students", label: "학생 목록" },
] as const;
type TabId = (typeof TABS)[number]["id"];

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<TabId>("upload");

  useEffect(() => {
    setAuthed(tokenStore.get() ? true : false);
  }, []);

  const logout = () => {
    tokenStore.clear();
    setAuthed(false);
  };
  /** 401을 받으면 토큰을 지우고 입력 화면으로 돌아간다 */
  const onAuthError = (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) logout();
  };

  if (authed === null) return null;
  if (!authed) return <TokenGate onOk={() => setAuthed(true)} />;

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">관리자</h1>
          <p className="text-sm text-muted-foreground">교환지 엑셀 업로드 → AI 정리 → 검수 후 확정값 저장 → 공개. 공개된 대학만 학생 판정에 쓰입니다.</p>
        </div>
        <Button variant="outline" size="sm" onClick={logout}>
          <LogOut /> 나가기
        </Button>
      </header>

      <nav className="flex gap-1 border-b" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-medium",
              tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* 탭을 옮겨도 불러온 목록이 사라지지 않도록 숨김 처리만 한다 */}
      <div hidden={tab !== "upload"}>
        <UploadTab onAuthError={onAuthError} onUploaded={() => setTab("review")} />
      </div>
      <div hidden={tab !== "review"}>
        <ReviewTab onAuthError={onAuthError} />
      </div>
      <div hidden={tab !== "students"}>
        <Card>
          <CardHeader>
            <CardTitle>학생 목록</CardTitle>
            <CardDescription>학생 입력·판정 기능을 만든 뒤 이곳에서 제출 목록과 메일 발송 상태를 확인합니다.</CardDescription>
          </CardHeader>
        </Card>
      </div>
    </main>
  );
}

function TokenGate({ onOk }: { onOk: () => void }) {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    tokenStore.set(token.trim());
    try {
      await adminFetch("/api/admin/ping", { method: "POST" });
      onOk();
    } catch (err) {
      tokenStore.clear();
      setError(err instanceof Error ? err.message : "확인 실패");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="size-5" /> 관리자 확인
          </CardTitle>
          <CardDescription>관리자 토큰을 입력하세요. 이 탭을 닫으면 다시 입력해야 합니다.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-3">
            <Label htmlFor="token">관리자 토큰</Label>
            <Input id="token" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} />
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={!token.trim() || busy}>
              {busy ? "확인 중…" : "들어가기"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
