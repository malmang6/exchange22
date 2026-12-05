"use client";

import { RefreshCw, Sparkles, Square } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { AdminUniversity } from "@/lib/admin-types";
import { DISCLAIMER } from "@/lib/constants";

import { adminFetch } from "./api";
import { UniversityCard, stageOf, type Stage } from "./university-card";

const BATCH = 5; // 서버 /api/admin/parse 의 MAX_ROWS와 같게

const FILTERS: { id: "all" | Stage; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "pending", label: "AI 정리 대기" },
  { id: "failed", label: "AI 정리 실패" },
  { id: "toReview", label: "검수 필요(확정값 없음)" },
  { id: "reviewed", label: "확정 · 미공개" },
  { id: "published", label: "공개" },
];

export function ReviewTab({ onAuthError }: { onAuthError: (e: unknown) => void }) {
  const [list, setList] = useState<AdminUniversity[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | Stage>("all");
  const [query, setQuery] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const stopRef = useRef(false);

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await adminFetch<{ universities: AdminUniversity[] }>("/api/admin/universities");
      setList(data.universities);
    } catch (e) {
      onAuthError(e);
      setError(e instanceof Error ? e.message : "불러오기 실패");
    } finally {
      setLoading(false);
    }
  };

  const replace = (items: AdminUniversity[]) =>
    setList((cur) => cur && cur.map((u) => items.find((x) => x.id === u.id) ?? u));

  /** 선택한 행을 5개씩 차례로 정리한다. 실패하면 그 자리에서 멈춘다(자동 재시도 없음). */
  const runParse = async (ids: string[]) => {
    if (!ids.length) return;
    stopRef.current = false;
    setError("");
    setProgress({ done: 0, total: ids.length });
    try {
      for (let i = 0; i < ids.length; i += BATCH) {
        if (stopRef.current) break;
        const chunk = ids.slice(i, i + BATCH);
        const data = await adminFetch<{ universities: AdminUniversity[] }>("/api/admin/parse", {
          method: "POST",
          body: JSON.stringify({ ids: chunk }),
        });
        replace(data.universities);
        setProgress({ done: Math.min(i + BATCH, ids.length), total: ids.length });
      }
    } catch (e) {
      onAuthError(e);
      setError(`AI 정리 중 멈춤: ${e instanceof Error ? e.message : "오류"} — 원인을 확인한 뒤 버튼을 다시 눌러 주세요.`);
    } finally {
      setProgress(null);
    }
  };

  const counts = useMemo(() => {
    const c: Record<Stage, number> = { pending: 0, failed: 0, toReview: 0, reviewed: 0, published: 0 };
    list?.forEach((u) => c[stageOf(u)]++);
    return c;
  }, [list]);

  const shown = useMemo(() => {
    if (!list) return [];
    const q = query.trim().toLowerCase();
    return list.filter(
      (u) =>
        (filter === "all" || stageOf(u) === filter) &&
        (!q || `${u.name} ${u.nameEn} ${u.country}`.toLowerCase().includes(q)),
    );
  }, [list, filter, query]);

  const pendingIds = list?.filter((u) => u.parseStatus === "대기").map((u) => u.id) ?? [];
  const failedIds = list?.filter((u) => u.parseStatus === "실패").map((u) => u.id) ?? [];
  const busy = loading || progress !== null;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>AI 정리 · 검수 · 공개</CardTitle>
          <CardDescription>
            목록은 [새로고침]을 누를 때만 불러옵니다. AI 정리값은 참고용이며, 학생 판정에는 관리자가 저장한 확정값과 &lsquo;공개&rsquo;한
            대학만 쓰입니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={refresh} disabled={busy}>
              <RefreshCw className={loading ? "animate-spin" : ""} /> 새로고침
            </Button>
            <Button onClick={() => runParse(pendingIds)} disabled={busy || !pendingIds.length}>
              <Sparkles /> AI 정리 실행 (대기 {pendingIds.length}개)
            </Button>
            <Button variant="secondary" onClick={() => runParse(failedIds)} disabled={busy || !failedIds.length}>
              실패 {failedIds.length}개 다시 정리
            </Button>
            {progress && (
              <>
                <span className="text-sm text-muted-foreground">
                  AI 정리 중… {progress.done}/{progress.total}
                </span>
                <Button variant="ghost" size="sm" onClick={() => (stopRef.current = true)}>
                  <Square /> 이번 묶음 후 멈춤
                </Button>
              </>
            )}
          </div>

          {list && (
            <div className="flex flex-wrap items-center gap-2">
              <NativeSelect className="w-auto" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
                {FILTERS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label} ({f.id === "all" ? list.length : counts[f.id]})
                  </option>
                ))}
              </NativeSelect>
              <Input className="max-w-xs" placeholder="대학명 · 국가 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
              <span className="text-sm text-muted-foreground">
                공개 {counts.published}개 · 선발인원 합계(공개){" "}
                {list.filter((u) => u.published).reduce((a, u) => a + u.quota, 0)}명
              </span>
            </div>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertTitle>오류</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <p className="text-xs text-muted-foreground">{DISCLAIMER}</p>
        </CardContent>
      </Card>

      {list === null ? (
        <p className="text-sm text-muted-foreground">[새로고침]을 눌러 대학 목록을 불러오세요.</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">해당하는 대학이 없습니다.</p>
      ) : (
        shown.map((u) => (
          <UniversityCard
            key={u.id}
            u={u}
            disabled={busy}
            onChange={(nu) => replace([nu])}
            onParse={() => runParse([u.id])}
            onAuthError={onAuthError}
          />
        ))
      )}
    </div>
  );
}
