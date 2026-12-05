"use client";

import { Plus, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { CONSENT_LABEL, SCORE_VALID_FROM } from "@/lib/constants";
import { DATE_EXEMPT, GRADE_OPTIONS, SCORE_HINTS, TEST_CODES, TEST_LABELS, type TestCode } from "@/lib/language";
import { MAX_SCORES, studentInputSchema } from "@/lib/student-input";

type ScoreRow = { test: TestCode; score: string; date: string };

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
      <Card>
        <CardHeader>
          <CardTitle>학업 정보</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="department">학과</Label>
            <Input id="department" maxLength={50} value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="예: 경영학과" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="semesters">이수 학기</Label>
              <Input id="semesters" inputMode="numeric" value={semesters} onChange={(e) => setSemesters(e.target.value)} placeholder="0–12" />
              <p className="text-xs text-muted-foreground">
                파견 시점(2027-1학기 시작 전)까지 이수를 마칠 학기 수. 예: 지금 3학년 1학기를 마쳤고 2학기를 다니는 중이면 6
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="gpa">전체 평점평균 (4.5 만점)</Label>
              <Input id="gpa" inputMode="decimal" value={gpa} onChange={(e) => setGpa(e.target.value)} placeholder="예: 3.45" />
            </div>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">파견 직전학기 학사경고 여부</legend>
            <div className="flex gap-4 text-sm">
              {[
                ["no", "없음"],
                ["yes", "있음"],
              ].map(([v, l]) => (
                <label key={v} className="flex items-center gap-2">
                  <input type="radio" name="probation" value={v} checked={probation === v} onChange={() => setProbation(v as "yes" | "no")} />
                  {l}
                </label>
              ))}
            </div>
          </fieldset>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>어학 성적</CardTitle>
          <CardDescription>최대 {MAX_SCORES}개. 없으면 비워 두세요(어학 기준이 있는 대학은 조건부로 나옵니다). 점수 환산은 하지 않습니다.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {scores.map((s, i) => {
            const expired = !DATE_EXEMPT.has(s.test) && s.date && s.date < SCORE_VALID_FROM;
            const grades = GRADE_OPTIONS[s.test];
            return (
              <div key={i} className="flex flex-col gap-1 rounded-md border p-3" data-testid="score-row">
                <div className="grid gap-2 sm:grid-cols-[1fr_8rem_10rem_auto]">
                  <NativeSelect aria-label={`어학 시험 ${i + 1}`} value={s.test} onChange={(e) => setScore(i, { test: e.target.value as TestCode, score: "" })}>
                    {TEST_CODES.map((c) => (
                      <option key={c} value={c}>
                        {TEST_LABELS[c]}
                      </option>
                    ))}
                  </NativeSelect>
                  {grades ? (
                    <NativeSelect aria-label={`점수 ${i + 1}`} value={s.score} onChange={(e) => setScore(i, { score: e.target.value })}>
                      <option value="">급수 선택</option>
                      {grades.map((g) => (
                        <option key={g} value={g}>
                          {s.test === "HSK" ? `${g}급` : g}
                        </option>
                      ))}
                    </NativeSelect>
                  ) : (
                    <Input aria-label={`점수 ${i + 1}`} value={s.score} placeholder="점수" onChange={(e) => setScore(i, { score: e.target.value })} />
                  )}
                  <Input aria-label={`응시일 ${i + 1}`} type="date" max={today} value={s.date} onChange={(e) => setScore(i, { date: e.target.value })} />
                  <Button type="button" variant="ghost" size="icon" aria-label="성적 삭제" onClick={() => setScores((x) => x.filter((_, j) => j !== i))}>
                    <X />
                  </Button>
                </div>
                {SCORE_HINTS[s.test] && <p className="text-xs text-muted-foreground">{SCORE_HINTS[s.test]}</p>}
                {expired && <p className="text-xs text-amber-700 dark:text-amber-400">2024년 11월 이전 응시분은 인정 기간이 지나 판정에 쓰이지 않습니다.</p>}
              </div>
            );
          })}
          {scores.length < MAX_SCORES && (
            <Button type="button" variant="outline" size="sm" className="w-fit" onClick={() => setScores((s) => [...s, { test: "TOEFL_IBT", score: "", date: "" }])}>
              <Plus /> 어학 성적 추가
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>희망 국가</CardTitle>
          <CardDescription>하나 이상 고르세요. 고른 국가의 공개된 대학을 모두 판정합니다.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {countries.map(({ country, count }) => (
            <label
              key={country}
              className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm ${picked.includes(country) ? "border-primary bg-primary/5" : ""}`}
            >
              <input type="checkbox" checked={picked.includes(country)} onChange={() => toggle(country)} />
              {country} <span className="text-xs text-muted-foreground">{count}개 대학</span>
            </label>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>알림</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="email">메일 주소</Label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="test@example.com" />
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            {CONSENT_LABEL} (선택)
          </label>
        </CardContent>
      </Card>

      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={busy}>
        <Send /> {busy ? "판정 중…" : error ? "다시 시도" : "판정 받기"}
      </Button>
    </form>
  );
}
