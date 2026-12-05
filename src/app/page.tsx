import { Building2, Globe2, Lock } from "lucide-react";

import { Disclaimer } from "@/components/disclaimer";
import { BrandBar, Hero, SiteFooter } from "@/components/site-header";
import { PRIVACY_NOTICE } from "@/lib/constants";
import { isSimulated, now } from "@/server/env";
import { listPublishedCountries } from "@/server/universities";

import { StudentForm } from "./student-form";

export const dynamic = "force-dynamic";

// ① 내 정보 입력. 국가 목록은 서버가 Airtable에서 읽어 넘긴다(공개된 대학만).
export default async function Home() {
  let countries: { country: string; count: number }[] = [];
  let loadError = "";
  try {
    countries = await listPublishedCountries();
  } catch (e) {
    console.error("countries load failed", e instanceof Error ? e.message : e);
    loadError = "대학 목록을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.";
  }
  const nowDate = now();
  const uniCount = countries.reduce((a, c) => a + c.count, 0);

  return (
    <>
      <BrandBar />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-6 sm:py-8">
        <Hero nowIso={nowDate.toISOString()} simulated={isSimulated()} title="나는 어느 대학에 지원할 수 있을까?">
          <p className="max-w-xl text-white/85">
            학점·이수 학기·어학 성적과 희망 국가를 입력하면, 대학별로 <strong className="text-white">가능 · 조건부 · 불가</strong>와 이유,
            부족한 점, 대안을 알려 드려요.
          </p>
          {uniCount > 0 && (
            <div className="flex flex-wrap gap-4 text-sm text-white/85">
              <span className="flex items-center gap-1.5">
                <Globe2 className="size-4" /> {countries.length}개 국가
              </span>
              <span className="flex items-center gap-1.5">
                <Building2 className="size-4" /> 검수·공개된 {uniCount}개 대학
              </span>
            </div>
          )}
        </Hero>

        <Disclaimer />

        {loadError ? (
          <p role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">
            {loadError}
          </p>
        ) : countries.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card px-6 py-10 text-center">
            <p className="font-semibold">준비 중이에요</p>
            <p className="mt-1 text-sm text-muted-foreground">
              아직 공개된 대학이 없습니다. 관리자가 대학 기준을 검수·공개하면 이용할 수 있습니다.
            </p>
          </div>
        ) : (
          <StudentForm countries={countries} today={new Date(nowDate.getTime() + 9 * 3600_000).toISOString().slice(0, 10)} />
        )}

        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <Lock className="mt-0.5 size-3.5 shrink-0" /> {PRIVACY_NOTICE}
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
