import "server-only";

import nodemailer from "nodemailer";

import {
  APPLY_NOTICE,
  deadlineNoticeLines,
  splitSentences,
  DEADLINES,
  DISCLAIMER,
  DOCUMENT_NOTICE,
  daysUntil,
  kstLabel,
  NEXT_RECRUITMENT,
  RECRUITMENT_NAME,
  SERVICE_NAME,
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

// ───────────── 메일 디자인 ─────────────
// 메일 프로그램(Gmail 등)은 flex·외부 CSS를 지원하지 않으므로 표(table)와 인라인 스타일만 쓴다.

/** 메일에 넣는 대학 한 줄 */
export type MailUni = { name: string; country: string; language: string; programType: string; quota: number; verdict: Verdict; reasons: string[] };

const C = {
  bg: "#f2f4fa",
  card: "#ffffff",
  ink: "#1b2236",
  sub: "#5b6478",
  line: "#e6e9f2",
  navy: "#1f3f8f",
  navy2: "#3557b7",
  가능: { fg: "#157a3c", bg: "#e4f6ea", bar: "#22a157" },
  조건부: { fg: "#8a5a00", bg: "#fff3d6", bar: "#e0a106" },
  불가: { fg: "#b42318", bg: "#fde8e7", bar: "#d9382b" },
} as const;
const FONT = "'Pretendard','Apple SD Gothic Neo','Malgun Gothic','맑은 고딕',sans-serif";

const card = (inner: string, opts: { bg?: string; pad?: string } = {}) =>
  `<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${opts.bg ?? C.card};border-radius:16px;border-collapse:separate"><tr><td style="padding:${opts.pad ?? "18px 20px"};font-size:14px;line-height:1.65;color:${C.ink}">${inner}</td></tr></table></td></tr>`;

const sectionTitle = (t: string, color: string = C.ink) => `<p style="margin:0 0 10px;font-size:15px;font-weight:700;color:${color}">${esc(t)}</p>`;

const badge = (v: Verdict) =>
  `<span style="display:inline-block;padding:2px 9px;border-radius:999px;background:${C[v].bg};color:${C[v].fg};font-size:12px;font-weight:700">${v}</span>`;

const uniMeta = (u: MailUni) => [u.country, u.language, u.programType, u.quota ? `선발 ${u.quota}명` : ""].filter(Boolean).join(" · ");

/** 대학 한 곳: 왼쪽 색 막대 + 이름 + 정보 + (이유) */
function uniRow(u: MailUni, withReasons: boolean) {
  const reasons = withReasons ? u.reasons.slice(0, 2).flatMap(splitSentences) : [];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 8px;border-collapse:separate"><tr>
<td width="4" style="background:${C[u.verdict].bar};border-radius:4px"></td>
<td style="padding:8px 12px;background:#fafbfe;border-radius:0 10px 10px 0">
<p style="margin:0;font-weight:700;font-size:14px">${badge(u.verdict)}&nbsp; ${esc(u.name)}</p>
<p style="margin:2px 0 0;font-size:12px;color:${C.sub}">${esc(uniMeta(u))}</p>
${reasons.map((l) => `<p style="margin:4px 0 0;font-size:13px;color:#3b4459">${esc(l)}</p>`).join("")}
</td></tr></table>`;
}

/** 가능 대학 목록 — 결과·리마인더 메일 모두 반드시 넣는다 */
function possibleSection(rows: MailUni[]) {
  const ok = rows.filter((r) => r.verdict === "가능");
  const body = ok.length
    ? ok.map((u) => uniRow(u, false)).join("")
    : `<p style="margin:0;color:${C.sub}">이번 판정에서 바로 지원 가능한 대학은 없습니다.<br>아래 조건부 대학의 부족한 점을 보완하거나 다음 모집을 확인하세요.</p>`;
  return card(sectionTitle(`✅ 지원 가능한 대학 (${ok.length}곳)`, C.가능.fg) + body);
}

function verdictSection(rows: MailUni[], v: "조건부" | "불가", title: string, max = 6) {
  const list = rows.filter((r) => r.verdict === v);
  if (!list.length) return "";
  const more = list.length > max ? `<p style="margin:4px 0 0;font-size:12px;color:${C.sub}">외 ${list.length - max}곳은 결과 화면에서 확인하세요.</p>` : "";
  return card(sectionTitle(`${title} (${list.length}곳)`, C[v].fg) + list.slice(0, max).map((u) => uniRow(u, true)).join("") + more);
}

function countTiles(c: Record<Verdict, number>) {
  const tile = (v: Verdict) =>
    `<td width="33%" style="padding:0 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C[v].bg};border-radius:14px;border-collapse:separate"><tr><td align="center" style="padding:14px 6px">
<p style="margin:0;font-size:13px;font-weight:600;color:${C[v].fg}">${v}</p>
<p style="margin:2px 0 0;font-size:26px;font-weight:800;color:${C[v].fg}">${c[v]}곳</p></td></tr></table></td>`;
  return `<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 -4px"><tr>${tile("가능")}${tile("조건부")}${tile("불가")}</tr></table></td></tr>`;
}

function scheduleCard() {
  const row = (label: string, iso: string, where: string) =>
    `<tr><td style="padding:6px 0;font-size:13px;color:${C.sub};width:110px;vertical-align:top">${label}</td><td style="padding:6px 0;font-size:14px;font-weight:700">${kstLabel(iso, true)}<br><span style="font-weight:400;font-size:12px;color:${C.sub}">${where}</span></td></tr>`;
  return card(
    sectionTitle("🗓 일정") +
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${row("1차 온라인 지원", DEADLINES.online, "스마트학생지원시스템(onestop.pusan.ac.kr)")}${row("1차 서류 제출", DEADLINES.documents, "소속 단과대학 행정실")}</table>`,
  );
}

/** 공통 틀 */
function layout(p: { heading: string; preheader: string; body: string; link: string; asOf?: Date }) {
  const notes = [...(isSimulated() ? [simulationNotice(kstLabel(now()))] : []), ...deadlineNoticeLines()];
  const today = p.asOf ?? now();
  const d = daysUntil(DEADLINES.online, today);
  const closed = today.getTime() > Date.parse(DEADLINES.online);
  const dday = closed ? "마감" : d === 0 ? "D-DAY" : `D-${d}`;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(p.heading)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};font-family:${FONT};color:${C.ink};word-break:keep-all">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(p.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;font-family:${FONT}">
<tr><td style="padding:0 0 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.navy}" style="background:${C.navy};background-image:linear-gradient(135deg,${C.navy},${C.navy2});border-radius:20px;border-collapse:separate"><tr><td style="padding:24px 24px 22px;color:#ffffff">
<p style="margin:0;font-size:13px;font-weight:700;color:#cfd9ff">✈️ ${esc(SERVICE_NAME)}</p>
<p style="margin:10px 0 0;font-size:12px;color:#cfd9ff">${esc(RECRUITMENT_NAME)}</p>
<h1 style="margin:4px 0 14px;font-size:22px;line-height:1.35;color:#ffffff">${esc(p.heading)}</h1>
<span style="display:inline-block;background:#ffffff;color:${C.navy};border-radius:10px;padding:7px 12px;font-size:13px;font-weight:700">온라인 지원 마감 ${kstLabel(DEADLINES.online, true)} &nbsp;<span style="background:${closed ? C.불가.bar : C.navy};color:#fff;border-radius:6px;padding:1px 7px">${dday}</span></span>
</td></tr></table></td></tr>
${p.body}
${scheduleCard()}
${card(sectionTitle("📌 지원은 직접 해야 해요") + [...splitSentences(APPLY_NOTICE), DOCUMENT_NOTICE].map((l) => `<p style="margin:0 0 6px">${esc(l)}</p>`).join(""))}
${card(`<p style="margin:0;font-weight:700;color:#7a5200">⚠️ ${esc(DISCLAIMER)}</p>`, { bg: "#fff6dc" })}
<tr><td align="center" style="padding:8px 0 20px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="${C.navy}" style="border-radius:12px"><a href="${esc(p.link)}" style="display:inline-block;padding:14px 28px;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px">결과 화면에서 자세히 보기 →</a></td></tr></table></td></tr>
<tr><td style="font-size:12px;line-height:1.6;color:${C.sub};padding:0 6px">
${notes.map((l) => `<p style="margin:0">※ ${esc(l)}</p>`).join("")}
<p style="margin:8px 0 0">이 메일은 판정 결과 메일·마감 리마인더에 동의한 경우에만 보냅니다. 이 서비스는 국제처 공식 서비스가 아닙니다.</p>
</td></tr>
</table></td></tr></table></body></html>`;
}

/** 글자만 보이는 메일 프로그램용 */
function textVersion(heading: string, sections: string[][], link: string) {
  const notes = [...(isSimulated() ? [simulationNotice(kstLabel(now()))] : []), ...deadlineNoticeLines()];
  return [
    `[${RECRUITMENT_NAME}] ${heading}`,
    "",
    ...sections.flatMap((s) => [...s, ""]),
    "■ 일정",
    `1차 온라인 지원 마감: ${kstLabel(DEADLINES.online, true)} (스마트학생지원시스템)`,
    `1차 서류 제출 마감: ${kstLabel(DEADLINES.documents, true)} (소속 단과대학 행정실)`,
    "",
    "■ 지원 안내",
    ...splitSentences(APPLY_NOTICE),
    DOCUMENT_NOTICE,
    "",
    DISCLAIMER,
    "",
    `결과 화면: ${link}`,
    "",
    ...notes.map((l) => `※ ${l}`),
    "이 메일은 판정 결과 메일·마감 리마인더에 동의한 경우에만 보냅니다.",
  ].join("\n");
}

const textUni = (u: MailUni, withReasons: boolean) => [`· ${u.name} (${uniMeta(u)})`, ...(withReasons ? u.reasons.slice(0, 2).flatMap(splitSentences).map((l) => `   ${l}`) : [])];
const textPossible = (rows: MailUni[]) => {
  const ok = rows.filter((r) => r.verdict === "가능");
  return [`■ 지원 가능한 대학 (${ok.length}곳)`, ...(ok.length ? ok.flatMap((u) => textUni(u, false)) : ["이번 판정에서 바로 지원 가능한 대학은 없습니다."])];
};

export function resultMail(p: { token: string; counts: Record<Verdict, number>; aiSummary: string | null; rows: MailUni[] }) {
  const link = `${env.appBaseUrl()}/result/${p.token}`;
  const c = p.counts;
  const countLine = `가능 ${c.가능}곳 · 조건부 ${c.조건부}곳 · 불가 ${c.불가}곳`;
  const okNames = p.rows.filter((r) => r.verdict === "가능").map((r) => r.name);

  const ai = p.aiSummary
    ? card(
        sectionTitle("✨ AI 설명") +
          splitSentences(p.aiSummary).map((l) => `<p style="margin:0 0 6px">${esc(l)}</p>`).join("") +
          `<p style="margin:8px 0 0;font-size:12px;color:${C.sub}">※ ${esc(DISCLAIMER)}</p>`,
        { bg: "#eef2ff" },
      )
    : "";
  const next = c.불가 > 0 ? card(sectionTitle("🔁 다음 모집") + NEXT_RECRUITMENT.map((l) => `<p style="margin:0 0 6px">${esc(l)}</p>`).join("")) : "";

  const body = [
    countTiles(c),
    possibleSection(p.rows),
    ai,
    verdictSection(p.rows, "조건부", "🟡 조건부 · 보완하면 지원 가능"),
    verdictSection(p.rows, "불가", "⛔ 불가"),
    next,
  ].join("\n");

  const text = textVersion(
    "판정 결과를 알려 드립니다",
    [
      [`■ 판정 요약: ${countLine}`],
      textPossible(p.rows),
      ...(p.aiSummary ? [["■ AI 설명", ...splitSentences(p.aiSummary)]] : []),
      ...(["조건부", "불가"] as const)
        .map((v) => p.rows.filter((r) => r.verdict === v))
        .filter((l) => l.length)
        .map((l) => [`■ ${l[0].verdict} (${l.length}곳)`, ...l.slice(0, 6).flatMap((u) => textUni(u, true))]),
      ...(c.불가 > 0 ? [["■ 다음 모집", ...NEXT_RECRUITMENT]] : []),
    ],
    link,
  );
  return {
    subject: `[${SERVICE_NAME}] 결과 요약: 가능 ${c.가능}곳 · 1차 지원 마감 ${md(DEADLINES.online)}`,
    html: layout({
      heading: "판정 결과를 알려 드립니다",
      preheader: okNames.length ? `지원 가능: ${okNames.join(", ")}` : countLine,
      body,
      link,
    }),
    text,
  };
}

export function reminderMail(p: { token: string; daysLeft: number; counts: Record<Verdict, number>; rows: MailUni[]; asOf?: Date }) {
  const link = `${env.appBaseUrl()}/result/${p.token}`;
  const heading = `1차 온라인 지원 마감까지 ${p.daysLeft}일 남았습니다`;
  const okNames = p.rows.filter((r) => r.verdict === "가능").map((r) => r.name);
  const cond = p.rows.filter((r) => r.verdict === "조건부");
  const condCard = cond.length
    ? card(
        sectionTitle(`🟡 보완하면 지원 가능 (${cond.length}곳)`, C.조건부.fg) +
          `<p style="margin:0;color:#3b4459">${cond.map((u) => esc(u.name)).join(" · ")}</p><p style="margin:6px 0 0;font-size:12px;color:${C.sub}">부족한 점은 결과 화면에서 확인하세요.</p>`,
      )
    : "";
  return {
    subject: `[${SERVICE_NAME}] 1차 온라인 지원 마감 ${p.daysLeft}일 전입니다`,
    html: layout({
      heading,
      preheader: okNames.length ? `지원 가능: ${okNames.join(", ")} · 마감 ${kstLabel(DEADLINES.online, true)}` : `마감 ${kstLabel(DEADLINES.online, true)}`,
      body: [countTiles(p.counts), possibleSection(p.rows), condCard].join("\n"),
      link,
      asOf: p.asOf,
    }),
    text: textVersion(heading, [textPossible(p.rows), ...(cond.length ? [[`■ 보완하면 지원 가능 (${cond.length}곳)`, cond.map((u) => u.name).join(" · ")]] : [])], link),
  };
}
