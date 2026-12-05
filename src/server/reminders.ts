import "server-only";

import { DEADLINES, daysUntil } from "@/lib/constants";
import { listRecords, updateRecords } from "./airtable";
import { reminderMail, sendMail } from "./mail";
import { deliverResultMail, loadStudentResult, toMailRows, STUDENT_TABLE, type StudentFields } from "./students";

// 매일 1회(Vercel Cron, KST 09:00): D-7·D-1 리마인더 + 시도조차 못 한 결과 메일 보완.
// 대상은 "발송일시 칸이 비어 있고 메일오류가 없는 동의 학생"을 매번 찾아 고른다 → 두 번 보내지 않는다.
// 실패하면 mail_error에 적고, 그 학생에게는 다시 보내지 않는다(자동 재시도 없음).

const TIME_BUDGET_MS = 45_000; // 함수 60초 제한 안에서 끝내기
const RESULT_MAIL_GRACE_MS = 10 * 60_000; // 제출 후 10분이 지난 경우만 보완

export type ReminderReport = {
  asOf: string;
  daysLeft: number;
  kind: "d7" | "d1" | null;
  reminders: { sent: number; failed: number; skippedForTime: number };
  resultMails: { sent: number; failed: number; skippedForTime: number };
  note: string;
};

export async function runReminders(asOf: Date): Promise<ReminderReport> {
  const started = Date.now();
  const timeLeft = () => Date.now() - started < TIME_BUDGET_MS;
  const daysLeft = daysUntil(DEADLINES.online, asOf);
  const closed = asOf.getTime() > Date.parse(DEADLINES.online);
  const kind = closed ? null : daysLeft === 7 ? "d7" : daysLeft === 1 ? "d1" : null;
  const report: ReminderReport = {
    asOf: asOf.toISOString(),
    daysLeft,
    kind,
    reminders: { sent: 0, failed: 0, skippedForTime: 0 },
    resultMails: { sent: 0, failed: 0, skippedForTime: 0 },
    note: closed ? "1차 온라인 지원이 마감되어 리마인더를 보내지 않습니다." : kind ? `D-${daysLeft} 리마인더 대상입니다.` : `오늘은 D-${daysLeft}라 리마인더 날이 아닙니다.`,
  };

  // 1) D-7 / D-1 리마인더
  if (kind) {
    const field = kind === "d7" ? "d7_sent_at" : "d1_sent_at";
    const targets = await listRecords<StudentFields>(STUDENT_TABLE, {
      filterByFormula: `AND({notify_consent}, NOT({${field}}), NOT({mail_error}))`,
      fields: ["submission_id", "email"],
    });
    for (const t of targets) {
      if (!timeLeft()) {
        report.reminders.skippedForTime++;
        continue;
      }
      const token = t.fields.submission_id ?? "";
      let fields: Partial<StudentFields>;
      try {
        // 가능 대학을 메일에 꼭 넣기 위해 결과를 읽는다(못 읽으면 보내지 않고 오류로 기록)
        const data = await loadStudentResult(token);
        if (!data) throw new Error("판정 결과를 찾을 수 없습니다");
        const m = reminderMail({ token, daysLeft, counts: data.counts, rows: toMailRows(data.rows), asOf });
        await sendMail({ to: t.fields.email ?? "", ...m, idempotencyKey: `${token}-${kind}` });
        fields = { [field]: new Date().toISOString() };
        report.reminders.sent++;
      } catch (e) {
        fields = { mail_error: `${kind.toUpperCase()} 리마인더: ${e instanceof Error ? e.message : String(e)}`.slice(0, 1000) };
        report.reminders.failed++;
      }
      await updateRecords<StudentFields>(STUDENT_TABLE, [{ id: t.id, fields }]);
    }
  }

  // 2) 보완: 제출 도중 끊겨 결과 메일을 시도조차 못 한 학생
  const missed = await listRecords<StudentFields>(STUDENT_TABLE, {
    filterByFormula: "AND({notify_consent}, NOT({result_mail_sent_at}), NOT({mail_error}))",
    fields: ["submission_id", "email", "submitted_at"],
  });
  for (const s of missed) {
    if (Date.now() - Date.parse(s.fields.submitted_at ?? "") < RESULT_MAIL_GRACE_MS) continue;
    if (!timeLeft()) {
      report.resultMails.skippedForTime++;
      continue;
    }
    const data = await loadStudentResult(s.fields.submission_id ?? "");
    if (!data) continue;
    await deliverResultMail({
      studentId: s.id,
      token: s.fields.submission_id ?? "",
      email: s.fields.email ?? "",
      counts: data.counts,
      aiSummary: data.aiStatus === "완료" ? data.aiSummary : null,
      rows: toMailRows(data.rows),
    });
    const after = await listRecords<StudentFields>(STUDENT_TABLE, { filterByFormula: `{submission_id}='${s.fields.submission_id}'`, fields: ["result_mail_sent_at"], maxRecords: 1 });
    if (after[0]?.fields.result_mail_sent_at) report.resultMails.sent++;
    else report.resultMails.failed++;
  }
  return report;
}
