import "server-only";

// 서버 전용 환경변수. 화면 코드에서 불러오면 빌드가 실패한다(server-only).
function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`환경변수 ${name} 가 없습니다. .env.local 과 Vercel 두 곳을 확인하세요.`);
  return v;
}

export const env = {
  airtableToken: () => required("AIRTABLE_TOKEN"),
  airtableBaseId: () => required("AIRTABLE_BASE_ID"),
  geminiKey: () => required("GEMINI_API_KEY"),
  geminiModel: () => required("GEMINI_MODEL").replace(/^models\//, ""),
  adminToken: () => required("ADMIN_TOKEN"),
  cronSecret: () => required("CRON_SECRET"),
  mailKey: () => required("MAIL_API_KEY"),
  mailFrom: () => required("MAIL_FROM"),
  // Gmail로 보낼 때 (두 값이 모두 있으면 Gmail, 없으면 Resend)
  gmailUser: () => process.env.GMAIL_USER || "",
  gmailAppPassword: () => (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, ""),
  mailFromName: () => process.env.MAIL_FROM_NAME || "PNU 교환학생 준비 어드바이저",
  appBaseUrl: () => required("APP_BASE_URL").replace(/\/+$/, ""),
  // 시험용으로만 바꾼다(가짜 서버). 운영에서는 비워 둔다.
  airtableApiUrl: () => process.env.AIRTABLE_API_URL || "https://api.airtable.com",
  geminiApiUrl: () => process.env.GEMINI_API_URL || "https://generativelanguage.googleapis.com",
  mailApiUrl: () => process.env.MAIL_API_URL || "https://api.resend.com",
  smtpHost: () => process.env.SMTP_HOST || "smtp.gmail.com",
  smtpPort: () => Number(process.env.SMTP_PORT || 465),
  smtpSecure: () => process.env.SMTP_SECURE !== "false",
};

/** 서비스 기준 시각. SIMULATED_NOW가 있으면 그 값(모집 당시로 임의 설정), 없으면 실제 시각. */
export function now(): Date {
  const s = process.env.SIMULATED_NOW;
  if (s) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

/** 기준 시각이 임의로 설정되어 있는지 (화면 상단 안내 표시용) */
export const isSimulated = () => {
  const s = process.env.SIMULATED_NOW;
  return !!s && !Number.isNaN(new Date(s).getTime());
};
