import { Info } from "lucide-react";

import { SiteHeader } from "@/components/site-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { DISCLAIMER, PRIVACY_NOTICE, SOURCE_NOTICE } from "@/lib/constants";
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

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-4 py-8">
      <SiteHeader nowIso={nowDate.toISOString()} simulated={isSimulated()} />
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold">교환학생 지원 가능 판정</h1>
        <p className="text-muted-foreground">
          내 정보를 입력하면 희망 국가의 대학별로 <strong>가능 · 조건부 · 불가</strong>와 이유, 부족한 점, 대안을 알려 드립니다. 국제처 공식
          자료 기준이며, 관리자가 검수해 공개한 대학만 판정합니다.
        </p>
      </div>

      <Alert>
        <Info />
        <AlertTitle>안내</AlertTitle>
        <AlertDescription>
          <p>{DISCLAIMER}</p>
          <p>{PRIVACY_NOTICE}</p>
        </AlertDescription>
      </Alert>

      {loadError ? (
        <Alert variant="destructive">
          <AlertTitle>오류</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      ) : countries.length === 0 ? (
        <Alert>
          <AlertTitle>준비 중</AlertTitle>
          <AlertDescription>아직 공개된 대학이 없습니다. 관리자가 대학 기준을 검수·공개하면 이용할 수 있습니다.</AlertDescription>
        </Alert>
      ) : (
        <StudentForm countries={countries} today={new Date(nowDate.getTime() + 9 * 3600_000).toISOString().slice(0, 10)} />
      )}

      <p className="text-xs text-muted-foreground">{SOURCE_NOTICE}</p>
    </main>
  );
}
