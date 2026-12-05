"use client";

import { AlertTriangle, Copy, Plus, Save, Sparkles, X } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import type { AdminUniversity, CriteriaValues } from "@/lib/admin-types";
import { isValidCriterion, TEST_CODES, TEST_LABELS, type TestCode } from "@/lib/language";

import { adminFetch } from "./api";

export type Stage = "pending" | "failed" | "toReview" | "reviewed" | "published";

export function stageOf(u: AdminUniversity): Stage {
  if (u.published) return "published";
  if (u.final) return "reviewed";
  if (u.parseStatus === "실패") return "failed";
  if (u.parseStatus === "대기") return "pending";
  return "toReview";
}

const STAGE_BADGE: Record<Stage, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "AI 정리 대기", variant: "outline" },
  failed: { label: "AI 정리 실패", variant: "destructive" },
  toReview: { label: "검수 필요", variant: "secondary" },
  reviewed: { label: "확정 · 미공개", variant: "secondary" },
  published: { label: "공개", variant: "default" },
};

const MAJOR_LABEL = (m: string | null) => (m === null ? "언급 없음" : m);

/** 원문에서 GPA·학기·어학 기준을 하나도 찾지 못한 경우: 원문을 직접 확인해야 한다 */
const isEmptyCriteria = (v: CriteriaValues) => v.minGpa === null && v.minSemesters === null && v.language.length === 0;

type Form = {
  minGpa: string;
  minSemesters: string;
  language: { test: TestCode; min: string; raw: string }[];
  sectionCondition: boolean;
  majorMatch: string;
  memo: string;
};

const toForm = (v: CriteriaValues | null): Form => ({
  minGpa: v?.minGpa != null ? String(v.minGpa) : "",
  minSemesters: v?.minSemesters != null ? String(v.minSemesters) : "",
  language: v?.language.map((l) => ({ ...l })) ?? [],
  sectionCondition: v?.sectionCondition ?? false,
  majorMatch: v?.majorMatch ?? "",
  memo: v?.memo ?? "",
});

/** 화면 입력 → 서버로 보낼 값. 틀린 곳이 있으면 오류 문장을 돌려준다. */
function fromForm(f: Form): { value?: CriteriaValues; error?: string } {
  const gpa = f.minGpa.trim() === "" ? null : Number(f.minGpa);
  if (gpa !== null && !(gpa > 0 && gpa <= 4.5)) return { error: "최소 학점은 0 초과 4.5 이하로 입력하세요." };
  const sem = f.minSemesters.trim() === "" ? null : Number(f.minSemesters);
  if (sem !== null && !(Number.isInteger(sem) && sem >= 1 && sem <= 12)) return { error: "최소 이수 학기는 1~12 정수로 입력하세요." };
  const tests = f.language.map((l) => l.test);
  if (new Set(tests).size !== tests.length) return { error: "같은 시험이 두 번 있습니다." };
  const bad = f.language.find((l) => !isValidCriterion(l.test, l.min));
  if (bad) return { error: `${TEST_LABELS[bad.test]} 최소 점수 '${bad.min}'을 해석할 수 없습니다.` };
  return {
    value: {
      minGpa: gpa,
      minSemesters: sem,
      language: f.language.map((l) => ({ test: l.test, min: l.min.trim(), raw: l.raw.trim() })),
      sectionCondition: f.sectionCondition,
      majorMatch: f.majorMatch === "" ? null : f.majorMatch,
      memo: f.memo.trim(),
    },
  };
}

const same = (a: Form, b: Form) => JSON.stringify(a) === JSON.stringify(b);

export function UniversityCard({
  u,
  disabled,
  onChange,
  onParse,
  onAuthError,
}: {
  u: AdminUniversity;
  disabled: boolean;
  onChange: (u: AdminUniversity) => void;
  onParse: () => void;
  onAuthError: (e: unknown) => void;
}) {
  const saved = toForm(u.final);
  const [form, setForm] = useState<Form>(saved);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = !same(form, saved);
  const stage = stageOf(u);
  const aiDone = u.parseStatus === "완료";

  const patch = async (body: unknown, okText: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const data = await adminFetch<{ university: AdminUniversity }>(`/api/admin/universities/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      onChange(data.university);
      setForm(toForm(data.university.final));
      setMsg({ ok: true, text: okText });
    } catch (e) {
      onAuthError(e);
      setMsg({ ok: false, text: e instanceof Error ? e.message : "저장 실패" });
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    const r = fromForm(form);
    if (r.error) return setMsg({ ok: false, text: r.error });
    void patch({ action: "save", final: r.value }, "확정값을 저장했습니다.");
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setLang = (i: number, patchL: Partial<Form["language"][number]>) =>
    setForm((f) => ({ ...f, language: f.language.map((l, j) => (j === i ? { ...l, ...patchL } : l)) }));

  const off = disabled || busy;

  return (
    <Card className="gap-3 py-4" data-testid="uni-card">
      <CardContent className="flex flex-col gap-3 px-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={STAGE_BADGE[stage].variant}>{STAGE_BADGE[stage].label}</Badge>
          <h3 className="font-semibold">{u.name}</h3>
          <span className="text-sm text-muted-foreground">
            {u.country} · {u.language} · {u.programType || "구분 없음"} · {u.quota}명
          </span>
          {u.nameEn && <span className="text-xs text-muted-foreground">{u.nameEn}</span>}
        </div>

        <div className="grid gap-3 lg:grid-cols-3">
          {/* 원문 */}
          <section className="flex flex-col gap-1">
            <h4 className="text-xs font-semibold text-muted-foreground">자격기준 원문</h4>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 font-sans text-xs">{u.criteriaRaw || "(비어 있음)"}</pre>
            {u.detailsRaw && (
              <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground">세부사항 보기</summary>
                <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-2 font-sans">{u.detailsRaw}</pre>
              </details>
            )}
          </section>

          {/* AI 정리값 (읽기 전용) */}
          <section className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-muted-foreground">AI 정리값 (참고용)</h4>
              <Button variant="ghost" size="sm" onClick={onParse} disabled={off}>
                <Sparkles /> {u.parseStatus === "대기" ? "이 대학만 정리" : "다시 정리"}
              </Button>
            </div>
            {u.parseStatus === "실패" && <p className="rounded-md bg-destructive/10 p-2 text-xs text-destructive">실패: {u.parseError}</p>}
            {u.parseStatus === "대기" && <p className="text-xs text-muted-foreground">아직 AI 정리를 하지 않았습니다.</p>}
            {aiDone && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-md border p-2 text-xs">
                <dt className="text-muted-foreground">최소 학점</dt>
                <dd>{u.ai.minGpa ?? "기준 없음"}</dd>
                <dt className="text-muted-foreground">최소 이수 학기</dt>
                <dd>{u.ai.minSemesters ?? "기준 없음"}</dd>
                <dt className="text-muted-foreground">어학</dt>
                <dd>
                  {u.ai.language.length === 0
                    ? "기준 없음"
                    : u.ai.language.map((l) => (
                        <div key={l.test}>
                          {TEST_LABELS[l.test]} ≥ {l.min}
                        </div>
                      ))}
                </dd>
                <dt className="text-muted-foreground">영역별 조건</dt>
                <dd>{u.ai.sectionCondition ? "있음" : "없음"}</dd>
                <dt className="text-muted-foreground">전공매칭</dt>
                <dd>{MAJOR_LABEL(u.ai.majorMatch)}</dd>
                {u.ai.memo && (
                  <>
                    <dt className="text-muted-foreground">AI 메모</dt>
                    <dd className="whitespace-pre-wrap">{u.ai.memo}</dd>
                  </>
                )}
              </dl>
            )}
            {aiDone && isEmptyCriteria(u.ai) && (
              <p className="flex items-start gap-1 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle className="mt-0.5 size-3 shrink-0" /> 원문 확인 필요: AI가 학점·학기·어학 기준을 하나도 찾지 못했습니다.
              </p>
            )}
          </section>

          {/* 관리자 확정값 */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-muted-foreground">관리자 확정값 {dirty && <span className="text-amber-600">(저장 안 됨)</span>}</h4>
              <Button variant="ghost" size="sm" disabled={off || !aiDone} onClick={() => setForm(toForm(u.ai))}>
                <Copy /> AI 값 복사
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs">
                최소 학점 (비우면 기준 없음)
                <Input inputMode="decimal" value={form.minGpa} onChange={(e) => set("minGpa", e.target.value)} disabled={off} />
              </label>
              <label className="flex flex-col gap-1 text-xs">
                최소 이수 학기
                <Input inputMode="numeric" value={form.minSemesters} onChange={(e) => set("minSemesters", e.target.value)} disabled={off} />
              </label>
            </div>
            <div className="flex flex-col gap-1 text-xs">
              어학 기준 (여러 개면 그중 하나만 충족하면 됨)
              {form.language.map((l, i) => (
                <div key={i} className="grid grid-cols-[1fr_5rem_auto] gap-1">
                  <NativeSelect value={l.test} onChange={(e) => setLang(i, { test: e.target.value as TestCode })} disabled={off}>
                    {TEST_CODES.map((c) => (
                      <option key={c} value={c}>
                        {TEST_LABELS[c]}
                      </option>
                    ))}
                  </NativeSelect>
                  <Input
                    value={l.min}
                    placeholder="최소"
                    aria-invalid={!!l.min && !isValidCriterion(l.test, l.min)}
                    onChange={(e) => setLang(i, { min: e.target.value })}
                    disabled={off}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="어학 기준 삭제"
                    onClick={() => set("language", form.language.filter((_, j) => j !== i))}
                    disabled={off}
                  >
                    <X />
                  </Button>
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                className="w-fit"
                disabled={off}
                onClick={() => set("language", [...form.language, { test: "TOEFL_IBT", min: "", raw: "" }])}
              >
                <Plus /> 어학 기준 추가
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={form.sectionCondition} onChange={(e) => set("sectionCondition", e.target.checked)} disabled={off} />
                영역별 최소 점수 있음
              </label>
              <label className="flex flex-col gap-1 text-xs">
                전공매칭
                <NativeSelect value={form.majorMatch} onChange={(e) => set("majorMatch", e.target.value)} disabled={off}>
                  <option value="">언급 없음</option>
                  <option value="필수">필수</option>
                  <option value="권장">권장</option>
                  <option value="제한없음">제한없음</option>
                </NativeSelect>
              </label>
            </div>
            <label className="flex flex-col gap-1 text-xs">
              학생에게 보일 메모 (판정은 바꾸지 않음)
              <Textarea rows={2} value={form.memo} onChange={(e) => set("memo", e.target.value)} disabled={off} />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" onClick={save} disabled={off || (!dirty && !!u.final)}>
                <Save /> 확정 저장
              </Button>
              {u.published ? (
                <Button size="sm" variant="outline" disabled={off} onClick={() => patch({ action: "publish", published: false }, "공개를 취소했습니다.")}>
                  공개 취소
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={off || !u.final || dirty}
                  title={!u.final ? "확정값을 먼저 저장하세요" : dirty ? "바꾼 값을 먼저 저장하세요" : ""}
                  onClick={() => patch({ action: "publish", published: true }, "공개했습니다. 이제 학생 판정에 쓰입니다.")}
                >
                  공개
                </Button>
              )}
              {u.reviewedAt && <span className="text-xs text-muted-foreground">확정 {new Date(u.reviewedAt).toLocaleString("ko-KR")}</span>}
            </div>
            {msg && <p className={msg.ok ? "text-xs text-green-700 dark:text-green-400" : "text-xs text-destructive"}>{msg.text}</p>}
          </section>
        </div>
      </CardContent>
    </Card>
  );
}
