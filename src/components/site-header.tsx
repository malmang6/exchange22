import { CalendarClock } from "lucide-react";

import { DEADLINES, daysUntil, kstLabel, RECRUITMENT_NAME, simulationNotice } from "@/lib/constants";

/** 모든 학생 화면 상단: 기준 시각 안내 + 모집명 + 마감 D-day (서버에서 계산한 값만 받음) */
export function SiteHeader({ nowIso, simulated }: { nowIso: string; simulated: boolean }) {
  const now = new Date(nowIso);
  const d = daysUntil(DEADLINES.online, now);
  const closed = now.getTime() > Date.parse(DEADLINES.online);
  return (
    <div className="flex flex-col gap-2">
      {simulated && (
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">{simulationNotice(kstLabel(now))}</p>
      )}
      <p className="text-sm text-muted-foreground">{RECRUITMENT_NAME}</p>
      <p className="flex flex-wrap items-center gap-2 text-sm">
        <CalendarClock className="size-4" />
        1차 온라인 지원 마감 <strong>{kstLabel(DEADLINES.online, true)}</strong>
        <span className={closed ? "text-destructive" : "font-semibold"}>
          {closed ? "(마감됨)" : d === 0 ? "(오늘 마감)" : `(D-${d})`}
        </span>
        · 서류 제출 마감 {kstLabel(DEADLINES.documents, true)}
      </p>
    </div>
  );
}
