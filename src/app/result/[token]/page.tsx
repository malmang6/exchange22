import { AlertTriangle, Info } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  APPLY_NOTICE,
  CLOSED_NOTICE,
  COMMON_NOTES,
  DEADLINES,
  DISCLAIMER,
  DOCUMENT_NOTICE,
  kstLabel,
  NEXT_RECRUITMENT,
  SOURCE_NOTICE,
} from "@/lib/constants";
import type { Verdict } from "@/lib/judge";
import { cn } from "@/lib/utils";
import { isSimulated, now } from "@/server/env";
import { loadStudentResult, type ResultRow } from "@/server/students";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "판정 결과 · 교환학생 지원 가능 판정",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const VERDICT_STYLE: Record<Verdict, string> = {
  가능: "bg-green-600 text-white",
  조건부: "bg-amber-400 text-black",
  불가: "bg-red-600 text-white",
};

const RULE_LABELS: [keyof ResultRow["rules"], string][] = [
  ["rule1_probation", "① 학사경고"],
  ["rule2_gpa", "② 학점"],
  ["rule3_semesters", "③ 이수 학기"],
  ["rule4_language", "④ 어학"],
  ["rule5_major", "⑤ 전공매칭"],
];

function DisclaimerBox({ className }: { className?: string }) {
  return (
    <Alert className={cn("border-amber-400 bg-amber-50 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100", className)}>
      <Info />
      <AlertTitle>안내</AlertTitle>
      <AlertDescription className="text-inherit">{DISCLAIMER}</AlertDescription>
    </Alert>
  );
}

export default async function ResultPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await loadStudentResult(token);
  if (!data) notFound();

  const nowDate = now();
  const closed = nowDate.getTime() > Date.parse(DEADLINES.online);
  const anyFail = data.counts.불가 > 0;
  const altLines = [...new Set(data.rows.flatMap((r) => r.alternatives.filter((l) => l.startsWith("- "))))];
  const gpaFail = data.rows.some((r) => r.rules.rule2_gpa === "불가");

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-6 px-4 py-8">
      <DisclaimerBox />
      <SiteHeader nowIso={nowDate.toISOString()} simulated={isSimulated()} />
      {closed && (
        <Alert variant="destructive">
          <AlertTitle>마감</AlertTitle>
          <AlertDescription>{CLOSED_NOTICE}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">판정 결과</h1>
        <p className="text-sm text-muted-foreground">
          희망 국가: {data.countries.join(", ")} · 판정 {data.rows.length}개 대학
          {data.submittedAt && ` · 제출 ${kstLabel(data.submittedAt, true)}`}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3" data-testid="summary">
        {(["가능", "조건부", "불가"] as Verdict[]).map((v) => (
          <Card key={v} className="gap-1 py-4 text-center">
            <CardContent className="px-2">
              <Badge className={VERDICT_STYLE[v]}>{v}</Badge>
              <p className="mt-2 text-2xl font-bold">{data.counts[v]}곳</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {data.aiStatus === "완료" && data.aiSummary && (
        <Card>
          <CardHeader>
            <CardTitle>AI 설명</CardTitle>
            <CardDescription>아래 판정 결과를 바탕으로 AI가 쓴 요약입니다. 판정은 규칙이 정했고 AI는 바꾸지 않았습니다.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="leading-relaxed">{data.aiSummary}</p>
            {data.aiSteps.length > 0 && (
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                {data.aiSteps.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            )}
            <DisclaimerBox />
          </CardContent>
        </Card>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">대학별 결과</h2>
        {data.rows.length === 0 && <p className="text-sm text-muted-foreground">판정한 대학이 없습니다.</p>}
        {data.rows.map((r, i) => (
          <ResultCard key={i} r={r} />
        ))}
      </section>

      {anyFail && (
        <Card>
          <CardHeader>
            <CardTitle>대안</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            {gpaFail && (
              <div>
                <p className="font-medium">학점 기준이 맞는 대학 (공개된 전체 대학 중)</p>
                {altLines.length ? (
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {altLines.map((l) => (
                      <li key={l}>{l.slice(2)}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">학점 기준이 맞는 공개 대학이 없습니다.</p>
                )}
              </div>
            )}
            <div>
              <p className="font-medium">다음 모집</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {NEXT_RECRUITMENT.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>지원 안내</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          <p className="font-medium">{APPLY_NOTICE}</p>
          <p>{DOCUMENT_NOTICE}</p>
          <p className="text-muted-foreground">
            1차 온라인 지원 마감 {kstLabel(DEADLINES.online, true)} · 서류 제출 마감 {kstLabel(DEADLINES.documents, true)}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>공통 유의사항</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {COMMON_NOTES.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <DisclaimerBox />
      <p className="text-xs text-muted-foreground">{SOURCE_NOTICE}</p>
      <Link href="/" className="text-sm underline">
        다시 입력하기
      </Link>
    </main>
  );
}

function ResultCard({ r }: { r: ResultRow }) {
  const u = r.university;
  const ruleReasons = r.reasons;
  return (
    <Card className="gap-2 py-4" data-testid="result-card">
      <CardContent className="flex flex-col gap-2 px-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={VERDICT_STYLE[r.verdict]}>{r.verdict}</Badge>
          <h3 className="font-semibold">{u?.name ?? "(삭제된 대학)"}</h3>
          {u && (
            <span className="text-sm text-muted-foreground">
              {u.country} · {u.language} · {u.programType || "구분 없음"} · 선발 {u.quota}명
            </span>
          )}
          {u?.memo && (
            <span className="flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400">
              <AlertTriangle className="size-3" /> 원문 확인 필요
            </span>
          )}
        </div>
        {ruleReasons.length > 0 ? (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {ruleReasons.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">입력한 정보로 확인한 자격기준을 모두 충족합니다.</p>
        )}
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">자세히 (규칙별 결과 · 부족한 점 · 원문)</summary>
          <div className="mt-2 flex flex-col gap-3">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
              {RULE_LABELS.map(([k, label]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{r.rules[k]}</dd>
                </div>
              ))}
              <dt className="text-muted-foreground">영역별 조건</dt>
              <dd>{r.sectionCondition ? "있음 (원문 확인)" : "없음"}</dd>
            </dl>
            {r.gaps.length > 0 && (
              <div>
                <p className="font-medium">부족한 점 · 안내</p>
                <ul className="list-disc space-y-1 pl-5">
                  {r.gaps.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <p className="font-medium">자격기준 원문</p>
              <pre className="mt-1 whitespace-pre-wrap rounded-md bg-muted p-2 font-sans text-xs">{r.criteriaRaw || "(비어 있음)"}</pre>
            </div>
            {u?.detailsRaw && (
              <div>
                <p className="font-medium">세부사항 원문</p>
                <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 font-sans text-xs">{u.detailsRaw}</pre>
              </div>
            )}
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
