"use client";

import { ArrowRight, Check, Loader2, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { CONSENT_LABEL, SCORE_VALID_FROM } from "@/lib/constants";
import { DATE_EXEMPT, GRADE_OPTIONS, SCORE_HINTS, TEST_CODES, TEST_LABELS, type TestCode } from "@/lib/language";
import { MAX_SCORES, studentInputSchema } from "@/lib/student-input";
import { cn } from "@/lib/utils";

type ScoreRow = { test: TestCode; score: string; date: string };

function Step({ no, title, desc, children }: { no: number; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{no}</span>
        <div>
          <h2 className="font-semibold leading-7">{title}</h2>
          {desc && <p className="text-sm text-muted-foreground">{desc}</p>}
        </div>
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

const Hint = ({ children }: { children: React.ReactNode }) => <p className="text-xs leading-relaxed text-muted-foreground">{children}</p>;

export function StudentForm({ countries, today }: { countries: { country: string; count: number }[]; today: string }) {
  const router = useRouter();
  const [department, setDepartment] = useState("");
  const [semesters, setSemesters] = useState("");
  const [gpa, setGpa] = useState("");
  const [probation, setProbation] = useState<"" | "yes" | "no">("");
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const setScore = (i: number, p: Partial<ScoreRow>) => setScores((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const toggle = (c: string) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const pickedCount = countries.filter((c) => picked.includes(c.country)).reduce((a, c) => a + c.count, 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const body = {
      department,
      semesters: semesters.trim() === "" ? NaN : Number(semesters),
      gpa: gpa.trim() === "" ? NaN : Number(gpa),
      academicProbation: probation === "" ? undefined : probation === "yes",
      scores: scores.map((s) => ({ ...s, score: s.score.trim() })),
      countries: picked,
      email,
      notifyConsent: consent,
    };
    const parsed = studentInputSchema.safeParse(body);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "입력을 확인하세요.");
    const future = scores.find((s) => s.date > today);
    if (future) return setError(`응시일(${future.date})은 기준일(${today}) 이전이어야 합니다.`);

    setBusy(true);
    try {
      const res = await fetch("/api/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(parsed.data) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) throw new Error(data.error || `요청 실패 (HTTP ${res.status})`);
      router.push(`/result/${data.token}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "제출하지 못했습니다.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Step no={1} title="학업 정보" desc="파견 시점(2027-1학기 시작 전) 기준으로 입력하세요.">
        <div className="flex flex-col gap-2">
          <Label htmlFor="department">학과</Label>
          <Input id="department" maxLength={50} value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="예: 경영학과" className="h-11" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="semesters">이수 학기</Label>
            <Input id="semesters" inputMode="numeric" value={semesters} onChange={(e) => setSemesters(e.target.value)} placeholder="0–12" className="h-11" />
            <Hint>파견 전까지 이수를 마칠 학기 수. 예: 3학년 1학기를 마치고 2학기 재학 중이면 6</Hint>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="gpa">전체 평점평균 (4.5 만점)</Label>
            <Input id="gpa" inputMode="decimal" value={gpa} onChange={(e) => setGpa(e.target.value)} placeholder="예: 3.45" className="h-11" />
            <Hint>소수 둘째 자리까지</Hint>
          </div>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">파견 직전학기 학사경고</legend>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
            {(
              [
                ["no", "없음"],
                ["yes", "있음"],
              ] as const
            ).map(([v, l]) => (
              <label
                key={v}
                className={cn(
                  "flex h-10 cursor-pointer items-center justify-center rounded-lg text-sm font-medium transition",
                  probation === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <input type="radio" name="probation" value={v} className="sr-only" checked={probation === v} onChange={() => setProbation(v)} />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
      </Step>

      <Step no={2} title="어학 성적" desc={`최대 ${MAX_SCORES}개 · 없으면 비워 두세요. 어학 기준이 있는 대학은 조건부로 나와요. 점수 환산은 하지 않습니다.`}>
        {scores.map((s, i) => {
          const expired = !DATE_EXEMPT.has(s.test) && s.date && s.date < SCORE_VALID_FROM;
          const grades = GRADE_OPTIONS[s.test];
          return (
            <div key={i} className="relative flex flex-col gap-3 rounded-xl border bg-muted/40 p-4" data-testid="score-row">
              <button
                type="button"
                aria-label="성적 삭제"
                onClick={() => setScores((x) => x.filter((_, j) => j !== i))}
                className="absolute right-2 top-2 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="size-4" />
              </button>
              <div className="flex flex-col gap-1.5 pr-8">
                <span className="text-xs font-medium text-muted-foreground">시험 {i + 1}</span>
                <NativeSelect aria-label={`어학 시험 ${i + 1}`} className="h-10 bg-card" value={s.test} onChange={(e) => setScore(i, { test: e.target.value as TestCode, score: "" })}>
                  {TEST_CODES.map((c) => (
                    <option key={c} value={c}>
                      {TEST_LABELS[c]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">{grades ? "급수" : "점수"}</span>
                  {grades ? (
                    <NativeSelect aria-label={`점수 ${i + 1}`} className="h-10 bg-card" value={s.score} onChange={(e) => setScore(i, { score: e.target.value })}>
                      <option value="">선택</option>
                      {grades.map((g) => (
                        <option key={g} value={g}>
                          {s.test === "HSK" ? `${g}급` : g}
                        </option>
                      ))}
                    </NativeSelect>
                  ) : (
                    <Input aria-label={`점수 ${i + 1}`} className="h-10 bg-card" value={s.score} placeholder={SCORE_HINTS[s.test] ?? "점수"} onChange={(e) => setScore(i, { score: e.target.value })} />
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-medium text-muted-foreground">응시일</span>
                  <Input aria-label={`응시일 ${i + 1}`} className="h-10 bg-card" type="date" max={today} value={s.date} onChange={(e) => setScore(i, { date: e.target.value })} />
                </div>
              </div>
              {expired && <p className="text-xs font-medium text-warn">2024년 11월 이전 응시분은 인정 기간이 지나 판정에 쓰이지 않아요.</p>}
            </div>
          );
        })}
        {scores.length < MAX_SCORES && (
          <button
            type="button"
            onClick={() => setScores((s) => [...s, { test: "TOEFL_IBT", score: "", date: "" }])}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm font-medium text-muted-foreground transition hover:border-primary hover:text-primary"
          >
            <Plus className="size-4" /> 어학 성적 추가
          </button>
        )}
      </Step>

      <Step no={3} title="희망 국가" desc="하나 이상 고르세요. 고른 국가의 공개된 대학을 모두 판정해요.">
        <div className="flex flex-wrap gap-2">
          {countries.map(({ country, count }) => {
            const on = picked.includes(country);
            return (
              <label
                key={country}
                className={cn(
                  "flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm transition",
                  on ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card hover:border-primary/50 hover:bg-accent",
                )}
              >
                <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(country)} />
                {on && <Check className="size-3.5" />}
                {country}
                <span className={cn("text-xs", on ? "text-primary-foreground/75" : "text-muted-foreground")}>{count}</span>
              </label>
            );
          })}
        </div>
        {picked.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {picked.length}개 국가 · <strong className="text-foreground">{pickedCount}개 대학</strong>을 판정합니다.
          </p>
        )}
      </Step>

      <Step no={4} title="알림 받기">
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">메일 주소</Label>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="test@example.com" className="h-11" />
        </div>
        <label className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm transition", consent ? "border-primary bg-accent" : "hover:bg-muted/50")}>
          <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            {CONSENT_LABEL} <span className="text-muted-foreground">(선택)</span>
          </span>
        </label>
      </Step>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t bg-background/90 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        {error && (
          <p role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" disabled={busy} className="h-12 rounded-xl text-base shadow-md">
          {busy ? <Loader2 className="animate-spin" /> : null}
          {busy ? "판정 중…" : error ? "다시 시도" : "판정 받기"}
          {!busy && <ArrowRight />}
        </Button>
      </div>
    </form>
  );
}
