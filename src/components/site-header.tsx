import { CalendarClock, FileCheck2, GraduationCap, Plane } from "lucide-react";
import Link from "next/link";

import { SERVICE_NAME, deadlineNoticeLines, DEADLINES, daysUntil, kstLabel, RECRUITMENT_NAME, simulationNotice, SOURCE_NOTICE } from "@/lib/constants";

/** 상단 브랜드 줄 */
export function BrandBar() {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-2 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <GraduationCap className="size-4.5" />
          </span>
          <span>{SERVICE_NAME}</span>
        </Link>
        <span className="ml-auto rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">2027-1 정규 1차</span>
      </div>
    </header>
  );
}

/** 히어로: 모집명, 마감 D-day, 기준일 안내 (값은 서버에서 계산해 넘김) */
export function Hero({
  nowIso,
  simulated,
  title,
  children,
}: {
  nowIso: string;
  simulated: boolean;
  title: string;
  children?: React.ReactNode;
}) {
  const now = new Date(nowIso);
  const d = daysUntil(DEADLINES.online, now);
  const closed = now.getTime() > Date.parse(DEADLINES.online);
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--hero-from)] to-[var(--hero-to)] p-6 text-white shadow-lg sm:p-8">
      <Plane className="pointer-events-none absolute -right-6 -top-6 size-40 rotate-12 text-white/10" aria-hidden />
      <div className="relative flex flex-col gap-4">
        {simulated && (
          <p className="w-fit rounded-full bg-white/15 px-3 py-1 text-xs text-white/90 ring-1 ring-white/20">{simulationNotice(kstLabel(now))}</p>
        )}
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-white/75">{RECRUITMENT_NAME}</p>
          <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{title}</h1>
        </div>
        {children}
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 font-medium text-[var(--hero-from)] shadow-sm">
            <CalendarClock className="size-4" />
            온라인 지원 마감 {kstLabel(DEADLINES.online, true)}
            <span className={`rounded-md px-1.5 py-0.5 text-xs font-bold ${closed ? "bg-bad text-white" : "bg-[var(--hero-from)] text-white"}`}>
              {closed ? "마감" : d === 0 ? "D-DAY" : `D-${d}`}
            </span>
          </span>
          <span className="flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-white ring-1 ring-white/20">
            <FileCheck2 className="size-4" />
            서류 제출 마감 {kstLabel(DEADLINES.documents, true)}
          </span>
        </div>
        <ul className="flex flex-col gap-0.5 text-xs leading-relaxed text-white/75">
          {deadlineNoticeLines().map((l) => (
            <li key={l}>※ {l}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto max-w-3xl px-4 pb-10 pt-4 text-xs leading-relaxed text-muted-foreground">
      <p>{SOURCE_NOTICE}</p>
      <p className="mt-1">이 서비스는 국제처 공식 서비스가 아니며, 지원서를 대신 제출하지 않습니다.</p>
    </footer>
  );
}
