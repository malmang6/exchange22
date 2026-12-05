import "server-only";

import nodemailer from "nodemailer";

import {
  APPLY_NOTICE,
  deadlineNoticeLines,
  splitSentences,
  DEADLINES,
  DISCLAIMER,
  DOCUMENT_NOTICE,
  kstLabel,
  NEXT_RECRUITMENT,
  RECRUITMENT_NAME,
  simulationNotice,
} from "@/lib/constants";
import type { Verdict } from "@/lib/judge";
import { env, isSimulated, now } from "./env";

// 메일 발송. GMAIL_USER·GMAIL_APP_PASSWORD가 있으면 Gmail(SMTP), 없으면 Resend.
// 실패해도 자동으로 다시 보내지 않는다. 같은 메일 두 번 발송은 Airtable의 발송 시각 칸으로 막는다
// (Resend는 멱등 키로 한 번 더 막는다).

export class MailError extends Error {}

type Mail = { to: string; subject: string; html: string; text: string; idempotencyKey: string };

export const mailProvider = () => (env.gmailUser() && env.gmailAppPassword() ? "gmail" : "resend");

export async function sendMail(m: Mail): Promise<string> {
  return mailProvider() === "gmail" ? sendGmail(m) : sendResend(m);
}

async function sendGmail(m: Mail): Promise<string> {
  const user = env.gmailUser();
  const transport = nodemailer.createTransport({
    host: env.smtpHost(),
    port: env.smtpPort(),
    secure: env.smtpSecure(),
    auth: { user, pass: env.gmailAppPassword() },
    // 응답이 없으면 8초 안에 끊는다(재시도 없음)
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 8_000,
  });
  try {
    const info = await transport.sendMail({
      from: { name: env.mailFromName(), address: user },
      to: m.to,
      subject: m.subject,
      html: m.html,
      text: m.text,
      // 같은 메일을 메일함에서 알아볼 수 있게 (발송 막기는 Airtable 발송 시각으로 함)
      headers: { "X-Entity-Ref-ID": m.idempotencyKey },
    });
    return info.messageId ?? "";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/Invalid login|535|Username and Password not accepted/i.test(msg)) {
      throw new MailError("Gmail 로그인 실패: GMAIL_USER와 앱 비밀번호(16자리)를 확인하세요.");
    }
    throw new MailError(`Gmail 발송 실패: ${msg.slice(0, 200)}`);
  } finally {
    transport.close();
  }
}

async function sendResend(m: Mail): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${env.mailApiUrl()}/emails`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.mailKey()}`,
        "Content-Type": "application/json",
        "Idempotency-Key": m.idempotencyKey,
      },
      body: JSON.stringify({ from: env.mailFrom(), to: [m.to], subject: m.subject, html: m.html, text: m.text }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch (e) {
    throw new MailError(`메일 서비스에 연결하지 못했습니다: ${e instanceof Error ? e.message : e}`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new MailError(`메일 발송 실패 (${res.status}): ${data?.message || data?.name || "알 수 없음"}`);
  return data?.id ?? "";
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const md = (iso: string) => {
  const d = new Date(Date.parse(iso) + 9 * 3600_000);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
};

/** items: 굵은 머리줄 + 아래 설명 줄 (대학별 부족한 점처럼 항목이 여러 개일 때) */
type Item = { head: string; body: string[] };
type Block = { title?: string; lines: string[]; items?: Item[]; strong?: boolean };

/** 공통 틀: 맨 위 기준일 안내, 맨 아래 지원 안내 + 고정 안내 문구 */
function layout(heading: string, blocks: Block[], link: string) {
  const notes = [...(isSimulated() ? [simulationNotice(kstLabel(now()))] : []), ...deadlineNoticeLines()];
  const footer: Block[] = [
    { title: "지원 안내", lines: [...splitSentences(APPLY_NOTICE), DOCUMENT_NOTICE] },
    { lines: [DISCLAIMER], strong: true },
  ];
  const all = [...blocks, ...footer];
  const html = `<!doctype html><html lang="ko"><body style="margin:0;background:#f4f6fb;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#1b2236;word-break:keep-all">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="font-size:12px;line-height:1.6;color:#5b6478;margin:0 0 12px">${notes.map((l) => `<p style="margin:0">※ ${esc(l)}</p>`).join("")}</div>
<div style="background:#1f3f8f;color:#fff;border-radius:16px;padding:20px 22px">
<p style="margin:0;font-size:13px;opacity:.8">${esc(RECRUITMENT_NAME)}</p>
<h1 style="margin:6px 0 0;font-size:20px">${esc(heading)}</h1></div>
${all
  .map(
    (b) => `<div style="background:${b.strong ? "#fff6dc" : "#fff"};border-radius:14px;padding:16px 18px;margin-top:12px;font-size:14px;line-height:1.6">
${b.title ? `<p style="margin:0 0 6px;font-weight:700">${esc(b.title)}</p>` : ""}${(b.items ?? [])
      .map(
        (it, i) =>
          `<div style="${i ? "border-top:1px solid #e6e9f2;padding-top:10px;" : ""}margin-bottom:10px"><p style="margin:0 0 2px;font-weight:600">${esc(it.head)}</p>${it.body.map((l) => `<p style="margin:0;color:#3b4459">${esc(l)}</p>`).join("")}</div>`,
      )
      .join("")}${b.lines.map((l) => `<p style="margin:0 0 6px${b.strong ? ";font-weight:600" : ""}">${esc(l)}</p>`).join("")}</div>`,
  )
  .join("\n")}
<p style="text-align:center;margin:20px 0"><a href="${esc(link)}" style="display:inline-block;background:#1f3f8f;color:#fff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:700">결과 화면 열기</a></p>
<p style="font-size:12px;color:#5b6478">이 메일은 판정 결과 메일·마감 리마인더에 동의한 경우에만 보냅니다.</p>
</div></body></html>`;
  const text = [
    ...notes.map((l) => `※ ${l}`),
    "",
    `[${RECRUITMENT_NAME}] ${heading}`,
    "",
    ...all.flatMap((b) => [
      ...(b.title ? [`■ ${b.title}`] : []),
      ...(b.items ?? []).flatMap((it) => [`· ${it.head}`, ...it.body.map((l) => `  ${l}`)]),
      ...b.lines,
      "",
    ]),
    `결과 화면: ${link}`,
    "",
    "이 메일은 판정 결과 메일·마감 리마인더에 동의한 경우에만 보냅니다.",
  ]
    .filter((l, i) => l || i > 0)
    .join("\n");
  return { html, text };
}

const scheduleLines = () => [
  `1차 온라인 지원 마감: ${kstLabel(DEADLINES.online, true)} (스마트학생지원시스템)`,
  `1차 서류 제출 마감: ${kstLabel(DEADLINES.documents, true)} (소속 단과대학 행정실)`,
];

export function resultMail(p: {
  token: string;
  counts: Record<Verdict, number>;
  aiSummary: string | null;
  issues: { name: string; verdict: Verdict; reason: string }[];
}) {
  const link = `${env.appBaseUrl()}/result/${p.token}`;
  const c = p.counts;
  const blocks: Block[] = [
    { title: "판정 요약", lines: [`가능 ${c.가능}곳 · 조건부 ${c.조건부}곳 · 불가 ${c.불가}곳`] },
  ];
  if (p.aiSummary) blocks.push({ title: "AI 설명", lines: [...splitSentences(p.aiSummary), `※ ${DISCLAIMER}`] });
  if (p.issues.length) {
    blocks.push({
      title: "부족한 점 · 확인할 점",
      lines: p.issues.length > 6 ? [`외 ${p.issues.length - 6}곳은 결과 화면에서 확인하세요.`] : [],
      items: p.issues.slice(0, 6).map((i) => ({ head: `[${i.verdict}] ${i.name}`, body: splitSentences(i.reason) })),
    });
  }
  if (c.불가 > 0) blocks.push({ title: "다음 모집", lines: [...NEXT_RECRUITMENT] });
  blocks.push({ title: "일정", lines: scheduleLines() });
  return {
    subject: `[교환학생 판정] 결과 요약: 가능 ${c.가능}곳 · 1차 지원 마감 ${md(DEADLINES.online)}`,
    ...layout("판정 결과를 알려 드립니다", blocks, link),
  };
}

export function reminderMail(p: { token: string; daysLeft: number }) {
  const link = `${env.appBaseUrl()}/result/${p.token}`;
  return {
    subject: `[교환학생 판정] 1차 온라인 지원 마감 ${p.daysLeft}일 전입니다`,
    ...layout(`1차 온라인 지원 마감까지 ${p.daysLeft}일 남았습니다`, [{ title: "일정", lines: scheduleLines() }], link),
  };
}
