"use client";

import { BellRing, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { adminFetch } from "./api";

type Student = {
  token: string;
  submittedAt: string;
  department: string;
  verdictSummary: string;
  aiStatus: string;
  email: string;
  notify: boolean;
  resultMailAt: string | null;
  d7At: string | null;
  d1At: string | null;
  mailError: string;
};

type Report = {
  asOf: string;
  daysLeft: number;
  kind: "d7" | "d1" | null;
  reminders: { sent: number; failed: number; skippedForTime: number };
  resultMails: { sent: number; failed: number; skippedForTime: number };
  note: string;
};

const t = (iso: string | null) => (iso ? new Date(iso).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");

export function StudentsTab({ onAuthError }: { onAuthError: (e: unknown) => void }) {
  const [list, setList] = useState<Student[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [asOf, setAsOf] = useState("");
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<Report | null>(null);

  const refresh = async () => {
    setLoading(true);
    setError("");
    try {
      setList((await adminFetch<{ students: Student[] }>("/api/admin/students")).students);
    } catch (e) {
      onAuthError(e);
      setError(e instanceof Error ? e.message : "불러오기 실패");
    } finally {
      setLoading(false);
    }
  };

  const run = async () => {
    setRunning(true);
    setError("");
    setReport(null);
    try {
      setReport(await adminFetch<Report>("/api/admin/reminders", { method: "POST", body: JSON.stringify(asOf ? { asOf } : {}) }));
    } catch (e) {
      onAuthError(e);
      setError(e instanceof Error ? e.message : "실행 실패");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellRing className="size-4" /> 마감 리마인더 지금 실행 (시험용)
          </CardTitle>
          <CardDescription>
            매일 오전 9시 자동 실행(Vercel Cron)과 같은 작업입니다. 기준일을 비우면 서버 기준 시각으로, 날짜를 넣으면 그날 09:00으로 계산합니다. 이미 보낸
            학생과 메일 오류가 있는 학생에게는 보내지 않습니다.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input type="date" className="w-auto" aria-label="기준일" value={asOf} onChange={(e) => setAsOf(e.target.value)} />
            <Button variant="outline" size="sm" onClick={() => setAsOf("2026-07-19")}>
              D-7 (7/19)
            </Button>
            <Button variant="outline" size="sm" onClick={() => setAsOf("2026-07-25")}>
              D-1 (7/25)
            </Button>
            <Button onClick={run} disabled={running}>
              {running ? <Loader2 className="animate-spin" /> : <BellRing />} 실행
            </Button>
          </div>
          {report && (
            <div className="rounded-xl bg-muted p-3 text-sm" data-testid="reminder-report">
              <p className="font-medium">{report.note}</p>
              <p>
                리마인더 보냄 {report.reminders.sent} · 실패 {report.reminders.failed}
                {report.reminders.skippedForTime > 0 && ` · 시간 부족으로 남음 ${report.reminders.skippedForTime}`}
              </p>
              <p>
                결과 메일 보완 보냄 {report.resultMails.sent} · 실패 {report.resultMails.failed}
                {report.resultMails.skippedForTime > 0 && ` · 시간 부족으로 남음 ${report.resultMails.skippedForTime}`}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>학생 목록</CardTitle>
          <CardDescription>[새로고침]을 누를 때만 불러옵니다. 메일 주소는 가려서 보여 줍니다.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button variant="outline" className="w-fit" onClick={refresh} disabled={loading}>
            <RefreshCw className={loading ? "animate-spin" : ""} /> 새로고침
          </Button>
          {error && <p className="text-sm text-destructive">{error}</p>}
          {list === null ? (
            <p className="text-sm text-muted-foreground">[새로고침]을 눌러 학생 목록을 불러오세요.</p>
          ) : list.length === 0 ? (
            <p className="text-sm text-muted-foreground">제출한 학생이 없습니다.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm" data-testid="students-table">
                <thead className="text-xs text-muted-foreground">
                  <tr className="border-b">
                    {["제출", "학과", "판정 요약", "AI 설명", "메일", "결과 메일", "D-7", "D-1", "메일 오류", ""].map((h) => (
                      <th key={h} className="px-2 py-2 font-medium whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.map((s) => (
                    <tr key={s.token} className="border-b align-top">
                      <td className="px-2 py-2 whitespace-nowrap">{t(s.submittedAt)}</td>
                      <td className="px-2 py-2">{s.department}</td>
                      <td className="px-2 py-2 whitespace-nowrap">{s.verdictSummary}</td>
                      <td className="px-2 py-2">{s.aiStatus || "—"}</td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        {s.email} {!s.notify && <span className="text-xs text-muted-foreground">(미동의)</span>}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">{t(s.resultMailAt)}</td>
                      <td className="px-2 py-2 whitespace-nowrap">{t(s.d7At)}</td>
                      <td className="px-2 py-2 whitespace-nowrap">{t(s.d1At)}</td>
                      <td className="max-w-56 px-2 py-2 text-xs text-destructive">{s.mailError}</td>
                      <td className="px-2 py-2">
                        <a href={`/result/${s.token}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                          결과 <ExternalLink className="size-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
