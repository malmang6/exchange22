import { AlertTriangle, ArrowLeft, Check, ChevronDown, CircleSlash, ExternalLink, Lightbulb, ListChecks, Minus, Sparkles, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Disclaimer } from "@/components/disclaimer";
import { BrandBar, Hero, SiteFooter } from "@/components/site-header";
import { splitSentences, APPLY_NOTICE, CLOSED_NOTICE, COMMON_NOTES, DEADLINES, DOCUMENT_NOTICE, kstLabel, NEXT_RECRUITMENT } from "@/lib/constants";
import type { Verdict } from "@/lib/judge";
import { cn } from "@/lib/utils";
import { isSimulated, now } from "@/server/env";
import { loadStudentResult, type ResultRow } from "@/server/students";

import { RetryExplain } from "./retry-explain";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "판정 결과 · 교환학생 지원 가능 판정",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const V: Record<Verdict, { pill: string; tile: string; bar: string; desc: string }> = {
  가능: { pill: "bg-ok text-white", tile: "bg-ok-soft text-ok", bar: "before:bg-ok", desc: "확인한 기준을 모두 충족" },
  조건부: { pill: "bg-warn text-black", tile: "bg-warn-soft text-[oklch(0.5_0.12_70)] dark:text-warn", bar: "before:bg-warn", desc: "보완하거나 확인이 필요" },
  불가: { pill: "bg-bad text-white", tile: "bg-bad-soft text-bad", bar: "before:bg-bad", desc: "이번 모집에서는 어려움" },
};

const RULE_LABELS: [keyof ResultRow["rules"], string][] = [
  ["rule1_probation", "학사경고"],
  ["rule2_gpa", "학점"],
  ["rule3_semesters", "이수 학기"],
  ["rule4_language", "어학"],
  ["rule5_major", "전공매칭"],
];

function RuleChip({ label, value }: { label: string; value: string }) {
  const style =
    value === "통과"
      ? { c: "bg-ok-soft text-ok", I: Check }
      : value === "불가"
        ? { c: "bg-bad-soft text-bad", I: X }
        : value === "조건부"
          ? { c: "bg-warn-soft text-[oklch(0.5_0.12_70)] dark:text-warn", I: AlertTriangle }
          : { c: "bg-muted text-muted-foreground", I: Minus };
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", style.c)}>
      <style.I className="size-3" />
      {label} {value === "해당없음" ? "기준 없음" : value}
    </span>
  );
}

function Section({ icon: I, title, children, className }: { icon: typeof Check; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border bg-card p-5 shadow-sm sm:p-6", className)}>
      <h2 className="mb-3 flex items-center gap-2 font-semibold">
        <I className="size-4.5 text-primary" />
        {title}
      </h2>
      {children}
    </section>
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
    <>
      <BrandBar />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:py-8">
        <Disclaimer />
        <Hero nowIso={nowDate.toISOString()} simulated={isSimulated()} title="판정 결과">
          <p className="text-sm text-white/80">
            희망 국가 {data.countries.join(", ")} · {data.rows.length}개 대학 판정
            {data.submittedAt && ` · ${kstLabel(data.submittedAt, true)} 제출`}
          </p>
        </Hero>

        {closed && (
          <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
            {CLOSED_NOTICE}
          </p>
        )}

        <div className="grid grid-cols-3 gap-3" data-testid="summary">
          {(["가능", "조건부", "불가"] as Verdict[]).map((v) => (
            <div key={v} className={cn("flex flex-col items-center gap-0.5 rounded-2xl px-2 py-4 text-center", V[v].tile)}>
              <span className="text-sm font-semibold">{v}</span>
              <span className="text-3xl font-bold tabular-nums">{data.counts[v]}곳</span>
              <span className="hidden text-xs opacity-80 sm:block">{V[v].desc}</span>
            </div>
          ))}
        </div>

        {!(data.aiStatus === "완료" && data.aiSummary) && (
          <Section icon={Sparkles} title="AI 설명">
            <p className="mb-3 text-sm text-muted-foreground">설명을 불러오지 못했습니다. 판정 결과는 아래 표를 확인하세요.</p>
            <RetryExplain token={token} />
          </Section>
        )}
        {data.aiStatus === "완료" && data.aiSummary && (
          <Section icon={Sparkles} title="AI 설명">
            <div className="flex flex-col gap-1.5 leading-relaxed">
              {splitSentences(data.aiSummary).map((l, i) => (
                <p key={i}>{l}</p>
              ))}
            </div>
            {data.aiSteps.length > 0 && (
              <ol className="mt-4 flex flex-col gap-2">
                {data.aiSteps.map((s, i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">{i + 1}</span>
                    <span className="pt-0.5">{s}</span>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-3 text-xs text-muted-foreground">판정은 규칙이 정했고 AI는 판정을 바꾸지 않았습니다.</p>
            <Disclaimer compact className="mt-3" />
          </Section>
        )}

        <section className="flex flex-col gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <ListChecks className="size-5 text-primary" /> 대학별 결과
          </h2>
          {data.rows.length === 0 && <p className="text-sm text-muted-foreground">판정한 대학이 없습니다.</p>}
          {data.rows.map((r, i) => (
            <ResultCard key={i} r={r} />
          ))}
        </section>

        {anyFail && (
          <Section icon={Lightbulb} title="대안">
            <div className="flex flex-col gap-4 text-sm">
              {gpaFail && (
                <div>
                  <p className="mb-2 font-medium">학점 기준이 맞는 대학 (공개된 전체 대학 중)</p>
                  {altLines.length ? (
                    <ul className="flex flex-col gap-2">
                      {altLines.map((l) => (
                        <li key={l} className="rounded-xl bg-muted px-3 py-2">
                          {l.slice(2)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground">학점 기준이 맞는 공개 대학이 없습니다.</p>
                  )}
                </div>
              )}
              <div>
                <p className="mb-2 font-medium">다음 모집</p>
                <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                  {NEXT_RECRUITMENT.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </div>
            </div>
          </Section>
        )}

        <section className="rounded-2xl bg-secondary p-5 sm:p-6">
          <h2 className="mb-2 flex items-center gap-2 font-semibold text-secondary-foreground">
            <ExternalLink className="size-4.5" /> 지원은 직접 해야 해요
          </h2>
          <div className="flex flex-col gap-2 text-sm">
            <p className="font-medium">{APPLY_NOTICE}</p>
            <p>{DOCUMENT_NOTICE}</p>
            <p className="text-muted-foreground">
              1차 온라인 지원 마감 {kstLabel(DEADLINES.online, true)} · 서류 제출 마감 {kstLabel(DEADLINES.documents, true)}
            </p>
          </div>
        </section>

        <details className="group rounded-2xl border bg-card p-5 shadow-sm sm:p-6" open>
          <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold">
            <CircleSlash className="size-4.5 text-primary" /> 공통 유의사항
            <ChevronDown className="ml-auto size-4 transition group-open:rotate-180" />
          </summary>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed">
            {COMMON_NOTES.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ol>
        </details>

        <Disclaimer />
        <Link href="/" className="flex w-fit items-center gap-1 text-sm font-medium text-primary hover:underline">
          <ArrowLeft className="size-4" /> 다시 입력하기
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}

function ResultCard({ r }: { r: ResultRow }) {
  const u = r.university;
  return (
    <article
      data-testid="result-card"
      className={cn(
        "relative overflow-hidden rounded-2xl border bg-card p-5 pl-6 shadow-sm before:absolute before:inset-y-0 before:left-0 before:w-1.5",
        V[r.verdict].bar,
      )}
    >
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", V[r.verdict].pill)}>{r.verdict}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-6">{u?.name ?? "(삭제된 대학)"}</h3>
          {u && (
            <p className="text-sm text-muted-foreground">
              {u.country} · {u.language} · {u.programType || "구분 없음"} · 선발 {u.quota}명
              {u.nameEn && <span className="hidden sm:inline"> · {u.nameEn}</span>}
            </p>
          )}
        </div>
        {u?.memo && (
          <span className="flex items-center gap-1 rounded-full bg-warn-soft px-2 py-0.5 text-xs font-medium text-[oklch(0.5_0.12_70)] dark:text-warn">
            <AlertTriangle className="size-3" /> 원문 확인 필요
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {RULE_LABELS.map(([k, label]) => (
          <RuleChip key={k} label={label} value={r.rules[k]} />
        ))}
        {r.sectionCondition && <RuleChip label="영역별 조건" value="조건부" />}
      </div>

      {r.reasons.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
          {r.reasons.map((x, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-muted-foreground/50" />
              {x}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">입력한 정보로 확인한 자격기준을 모두 충족합니다.</p>
      )}

      <details className="group mt-3 text-sm">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1 font-medium text-primary">
          자세히 보기 <ChevronDown className="size-4 transition group-open:rotate-180" />
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          {r.gaps.length > 0 && (
            <div className="rounded-xl bg-muted p-3">
              <p className="mb-1 font-medium">부족한 점 · 안내</p>
              <ul className="list-disc space-y-1 pl-5">
                {r.gaps.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <p className="mb-1 font-medium">자격기준 원문</p>
            <pre className="whitespace-pre-wrap rounded-xl border bg-background p-3 font-sans text-xs leading-relaxed">{r.criteriaRaw || "(비어 있음)"}</pre>
          </div>
          {u?.detailsRaw && (
            <div>
              <p className="mb-1 font-medium">세부사항 원문</p>
              <pre className="max-h-60 overflow-auto whitespace-pre-wrap rounded-xl border bg-background p-3 font-sans text-xs leading-relaxed">{u.detailsRaw}</pre>
            </div>
          )}
        </div>
      </details>
    </article>
  );
}
