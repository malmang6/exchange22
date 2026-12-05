"use client";

import { Upload } from "lucide-react";
import { useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { adminFetch } from "./api";

type UploadResult = {
  sheetName: string;
  headerRow: number;
  read: number;
  quotaSum: number;
  created: number;
  duplicates: string[];
  skipped: { row: number; reason: string }[];
};

export function UploadTab({ onAuthError, onUploaded }: { onAuthError: (e: unknown) => void; onUploaded: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<UploadResult | null>(null);

  const upload = async () => {
    if (!file) return;
    setBusy(true);
    setError("");
    setResult(null);
    const fd = new FormData();
    fd.append("file", file);
    try {
      setResult(await adminFetch<UploadResult>("/api/admin/upload", { method: "POST", body: fd }));
    } catch (e) {
      onAuthError(e);
      setError(e instanceof Error ? e.message : "업로드 실패");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>교환지 엑셀 업로드</CardTitle>
        <CardDescription>
          국제처 교환지 리스트(.xlsx)를 그대로 올리면 됩니다. &lsquo;대학명&rsquo;과 &lsquo;자격기준&rsquo; 열 제목이 있는 시트를 찾아 읽고, 이미 있는
          대학(대학명 + 파견국)은 건너뜁니다. 올린 대학은 &lsquo;대기&rsquo; 상태로 저장되고 아직 공개되지 않습니다.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="max-w-sm"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Button onClick={upload} disabled={!file || busy}>
            <Upload /> {busy ? "올리는 중…" : "올리기"}
          </Button>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertTitle>업로드 실패</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {result && (
          <Alert>
            <AlertTitle>업로드 완료</AlertTitle>
            <AlertDescription>
              <ul className="list-disc space-y-1 pl-4">
                <li>
                  시트 &lsquo;{result.sheetName}&rsquo; {result.headerRow}행을 열 제목으로 읽음
                </li>
                <li>
                  읽은 대학 {result.read}개 (선발인원 합계 {result.quotaSum}명) → 새로 저장 {result.created}개
                </li>
                {result.duplicates.length > 0 && (
                  <li>
                    이미 있어서 건너뜀 {result.duplicates.length}개: {result.duplicates.slice(0, 5).join(", ")}
                    {result.duplicates.length > 5 && " 외"}
                  </li>
                )}
                {result.skipped.map((s) => (
                  <li key={s.row}>
                    {s.row}행 제외: {s.reason}
                  </li>
                ))}
              </ul>
              {result.created > 0 && (
                <Button size="sm" className="mt-3" onClick={onUploaded}>
                  AI 정리 · 검수로 이동
                </Button>
              )}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
