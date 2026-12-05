// 안내 문구·일정 상수. 문구를 바꿀 때는 docs/2단계_기준확정.md §2를 먼저 고친다.
/** 서비스 이름 (사이트 로고·탭 제목·메일에 공통) */
export const SERVICE_NAME = "PNU 교환학생 준비 어드바이저";

export const DISCLAIMER =
  "AI 판정은 참고용입니다. 최종 자격과 선발은 국제처 선발요강·운영지침과 파견대학의 결정을 따릅니다.";

export const APPLY_NOTICE =
  "실제 지원은 스마트학생지원시스템(onestop.pusan.ac.kr)에서 학생 본인이 직접 해야 합니다. 이 서비스는 지원서를 대신 제출하지 않습니다.";

export const DOCUMENT_NOTICE =
  "온라인 지원 후 서류는 기간 안에 소속 단과대학 행정실에 제출해야 하며, 서류가 하나라도 빠지면 불합격 처리됩니다.";

export const simulationNotice = (dateLabel: string) =>
  `테스트용 기준 시각으로 운영 중입니다. (기준일: ${dateLabel})`;

export const SOURCE_NOTICE =
  "판정 근거: 국제처 「2027학년도 1학기 정규학기 해외파견 프로그램 1차 선발 요강」, 교환지 리스트(정규 1차), 「전공매칭 안내」";

export const PRIVACY_NOTICE =
  "입력 정보는 판정과 알림 메일에만 쓰이며, 다른 학생에게 보이지 않습니다. 테스트 중에는 실제 개인정보 대신 가상 정보를 입력하세요.";

export const CONSENT_LABEL = "판정 결과 메일과 1차 온라인 지원 마감 리마인더(7일 전, 1일 전)를 받겠습니다.";

export const CLOSED_NOTICE = "2027-1 1차 온라인 지원이 마감되었습니다. 아래 다음 모집 안내를 확인하세요.";

export const COMMON_NOTES = [
  "교환·교비 프로그램을 합쳐 최대 3지망까지 지원할 수 있습니다. (요강 5.라)",
  "「PNU 해외파견 프로그램 운영지침」의 공통·특별 요건은 이 서비스가 판정하지 않으니 직접 확인하세요. (요강 3)",
  "어학 성적은 2024년 11월 이후 응시분만 인정됩니다(프랑스어·독일어 제외). 기관토플(ITP), TOEFL My Best Score, iBT Home Edition, IELTS One Skill Retake는 대학 기준에 따로 적힌 경우에만 인정됩니다. (요강 4, 교환지 리스트 유의사항)",
  "지원 마감일까지 자격기준을 충족해야 합니다. (교환지 리스트 유의사항)",
  "정규학기 파견 경력자는 후순위로 선발됩니다(코로나19 시기 2020-1~2023-1 참가자 예외). (요강 5.마)",
  "2027-1학기가 마지막 학기(8학기 차)라면 9학기 서약서를 내야 합니다. (요강 4)",
  "전공매칭의 최종 판단은 파견대학이 합니다. 부적합(수학 불허가) 통보는 보통 개강 1–2개월 전에 오며, 이후 국가·대학 조정이 불가합니다. (전공매칭 안내)",
  "자격기준을 충족해도 파견대학이 수용하지 않으면 파견이 불가할 수 있습니다. 지원 대학 홈페이지에서 교환학생 수강 가능 강좌와 지원 가능 학과를 꼭 확인하세요. (교환지 리스트 유의사항)",
  "외국 국적자는 본인 국적 소재지로 지원할 수 없습니다. (교환지 리스트 유의사항)",
] as const;

export const NEXT_RECRUITMENT = [
  "선발 후 여석과 예산에 따라 추가 선발이 진행될 수 있습니다. 단, 이미 합격한 학생은 추가 선발에 응시할 수 없습니다. (요강 6.나)",
  "2027학년도 2학기 정규학기 해외파견 선발에 지원할 수 있습니다. 일정은 국제처 공지를 확인하세요. (요강 6.다)",
] as const;

export const RECRUITMENT_NAME = "2027학년도 1학기 정규학기 해외파견 1차 선발";

/** 요강 p.1의 공식 일정 (참고용으로만 보관) */
export const OFFICIAL_DEADLINES = {
  onlineOpen: "2026-07-17T09:00:00+09:00",
  online: "2026-07-26T18:00:00+09:00",
  documents: "2026-07-27T18:00:00+09:00",
} as const;

/**
 * 서비스 운영용 마감 (결정 D6). 공식 마감은 이미 지났으므로 사이트를 실제 날짜로 돌릴 수 있도록
 * 임의로 2027. 2. 1.로 정했다. 대학 리스트·자격기준은 2027-1 정규 1차 공식 자료를 그대로 쓴다.
 * 2027-2 선발 안내가 나오면 관리자가 새 엑셀을 올리고 이 값을 새 일정으로 바꾼다.
 */
export const DEADLINES = {
  onlineOpen: OFFICIAL_DEADLINES.onlineOpen,
  online: "2027-02-01T18:00:00+09:00",
  documents: "2027-02-02T18:00:00+09:00",
} as const;

/** 임의 마감일 안내 (줄 단위로 표시) */
export const deadlineNoticeLines = () => [
  `마감일(${kstLabel(DEADLINES.online)})은 서비스 운영을 위해 임의로 정한 날짜입니다.`,
  `요강의 공식 마감: ${kstLabel(OFFICIAL_DEADLINES.online)}`,
  "대학 리스트·자격기준은 2027-1 정규 1차 공식 자료입니다.",
];

/** 문장 끝(다. 요.)에서 나눠 한 줄에 한 문장씩 보여 주기 위한 함수. 날짜의 마침표는 나누지 않는다. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[다요]\.)\s+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** 어학 성적 인정 시작일 (요강 4) */
export const SCORE_VALID_FROM = "2024-11-01";
/** TOEFL iBT 신규 체계 시작일 */
export const TOEFL_NEW_FROM = "2026-01-21";

/** KST 날짜 문자열 'YYYY-MM-DD' */
export function kstDate(d: Date): string {
  return new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}

/** 화면 표시용 'YYYY. M. D.' (KST) */
export function kstLabel(d: Date | string, withTime = false): string {
  const x = new Date(typeof d === "string" ? d : d.getTime());
  const k = new Date(x.getTime() + 9 * 3600_000);
  const base = `${k.getUTCFullYear()}. ${k.getUTCMonth() + 1}. ${k.getUTCDate()}.`;
  return withTime ? `${base} ${String(k.getUTCHours()).padStart(2, "0")}:${String(k.getUTCMinutes()).padStart(2, "0")}` : base;
}

/** 기준 시각에서 마감까지 남은 날짜 수 (KST 날짜 기준). 마감 지나면 음수. */
export function daysUntil(deadlineIso: string, now: Date): number {
  const a = Date.parse(`${kstDate(new Date(deadlineIso))}T00:00:00Z`);
  const b = Date.parse(`${kstDate(now)}T00:00:00Z`);
  return Math.round((a - b) / 86_400_000);
}
