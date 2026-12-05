// 어학시험 목록과 값 정규화 (docs/2단계_기준확정.md §4). 화면·서버·판정 규칙이 함께 쓴다.

export const TEST_CODES = [
  "TOEFL_IBT",
  "TOEFL_IBT_NEW",
  "TOEFL_ITP",
  "TOEFL_MBS",
  "TOEFL_HOME",
  "IELTS",
  "IELTS_OSR",
  "TOEIC",
  "JLPT",
  "HSK",
  "DELF",
  "ZD",
  "TESTDAF",
  "ONDAF",
  "DELE",
  "CILS",
  "OTHER",
] as const;

export type TestCode = (typeof TEST_CODES)[number];

export const TEST_LABELS: Record<TestCode, string> = {
  TOEFL_IBT: "TOEFL iBT (120점 체계)",
  TOEFL_IBT_NEW: "TOEFL iBT 신규 체계 (1–6점)",
  TOEFL_ITP: "TOEFL ITP (기관토플)",
  TOEFL_MBS: "TOEFL iBT My Best Score",
  TOEFL_HOME: "TOEFL iBT Home Edition",
  IELTS: "IELTS Academic",
  IELTS_OSR: "IELTS One Skill Retake",
  TOEIC: "TOEIC Listening & Reading",
  JLPT: "JLPT",
  HSK: "HSK",
  DELF: "DELF / DALF",
  ZD: "Goethe-Zertifikat (ZD)",
  TESTDAF: "TestDaF",
  ONDAF: "onDaF",
  DELE: "DELE",
  CILS: "CILS",
  OTHER: "기타",
};

/** 대학 기준에 해당 코드가 명시된 경우에만 인정하는 시험 */
export const EXPLICIT_ONLY: ReadonlySet<TestCode> = new Set(["TOEFL_ITP", "TOEFL_MBS", "TOEFL_HOME", "IELTS_OSR", "TOEFL_IBT_NEW"]);

/** 2024-11 응시일 조건을 면제하는 프랑스어·독일어 시험 */
export const DATE_EXEMPT: ReadonlySet<TestCode> = new Set(["DELF", "ZD", "TESTDAF", "ONDAF"]);

const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"];
const JLPT = ["N5", "N4", "N3", "N2", "N1"];
const TDN = ["TDN3", "TDN4", "TDN5"];

const RANGES: Partial<Record<TestCode, [number, number]>> = {
  TOEFL_IBT: [0, 120],
  TOEFL_MBS: [0, 120],
  TOEFL_HOME: [0, 120],
  TOEFL_IBT_NEW: [1, 6],
  TOEFL_ITP: [310, 677],
  IELTS: [0, 9],
  IELTS_OSR: [0, 9],
  TOEIC: [10, 990],
  ONDAF: [0, 200],
};

/**
 * 시험 값을 비교 가능한 숫자(순위)로 바꾼다. 바꿀 수 없으면 null.
 * 등급형(JLPT·HSK·CEFR·TDN)은 순서만 쓰고, 다른 시험과는 비교하지 않는다(환산 없음).
 */
export function rankScore(test: TestCode, value: string): number | null {
  const s = value.trim().toUpperCase().replace(/\s+/g, "");
  if (!s) return null;
  switch (test) {
    case "JLPT": {
      const m = s.match(/^(?:JLPT)?(N[1-5])$/);
      return m ? JLPT.indexOf(m[1]) : null;
    }
    case "HSK": {
      const m = s.match(/^(?:NEW)?(?:HSK)?(?:LEVEL)?([1-6])급?$/);
      return m ? Number(m[1]) : null;
    }
    case "DELF":
    case "ZD":
    case "DELE":
    case "CILS": {
      const m = s.match(/(A1|A2|B1|B2|C1|C2)/);
      return m ? CEFR.indexOf(m[1]) : null;
    }
    case "TESTDAF": {
      const m = s.replace("DAF", "").match(/^(?:TDN)?([3-5])$/);
      return m ? TDN.indexOf(`TDN${m[1]}`) : null;
    }
    case "OTHER":
      return null;
    default: {
      if (!/^\d+(\.\d+)?$/.test(s)) return null;
      const x = Number(s);
      const r = RANGES[test];
      return r && x >= r[0] && x <= r[1] ? x : null;
    }
  }
}

/** 대학 기준 값으로 쓸 수 있는지(OTHER는 비교하지 않으므로 원문만 있으면 허용) */
export function isValidCriterion(test: TestCode, min: string): boolean {
  return test === "OTHER" ? min.trim().length > 0 : rankScore(test, min) !== null;
}

export type LanguageCriterion = { test: TestCode; min: string; raw: string };

/** 학생 입력 칸 안내 (화면용) */
export const SCORE_HINTS: Partial<Record<TestCode, string>> = {
  TOEFL_IBT: "정수 0–120",
  TOEFL_MBS: "정수 0–120",
  TOEFL_HOME: "정수 0–120",
  TOEFL_IBT_NEW: "1.0–6.0, 0.5 단위",
  TOEFL_ITP: "정수 310–677",
  IELTS: "0–9.0, 0.5 단위",
  IELTS_OSR: "0–9.0, 0.5 단위",
  TOEIC: "정수 10–990",
  ONDAF: "정수 0–200",
  OTHER: "시험 이름과 점수 (자동 비교하지 않음)",
};

/** 등급형 시험의 선택지 (화면 드롭다운) */
export const GRADE_OPTIONS: Partial<Record<TestCode, string[]>> = {
  JLPT: ["N1", "N2", "N3", "N4", "N5"],
  HSK: ["6", "5", "4", "3", "2", "1"],
  DELF: ["C2", "C1", "B2", "B1", "A2", "A1"],
  ZD: ["C2", "C1", "B2", "B1", "A2", "A1"],
  DELE: ["C2", "C1", "B2", "B1", "A2", "A1"],
  CILS: ["C2", "C1", "B2", "B1", "A2", "A1"],
  TESTDAF: ["TDN5", "TDN4", "TDN3"],
};

const INT_TESTS: ReadonlySet<TestCode> = new Set(["TOEFL_IBT", "TOEFL_MBS", "TOEFL_HOME", "TOEFL_ITP", "TOEIC", "ONDAF"]);
const HALF_TESTS: ReadonlySet<TestCode> = new Set(["TOEFL_IBT_NEW", "IELTS", "IELTS_OSR"]);

/** 학생이 입력한 점수 검사. 맞으면 null, 틀리면 이유 문장. */
export function scoreInputError(test: TestCode, value: string): string | null {
  const v = value.trim();
  if (!v) return "점수를 입력하세요.";
  if (test === "OTHER") return v.length <= 50 ? null : "50자 이내로 입력하세요.";
  if (rankScore(test, v) === null) return `${TEST_LABELS[test]} 점수 형식이 맞지 않습니다${SCORE_HINTS[test] ? ` (${SCORE_HINTS[test]})` : ""}.`;
  if (INT_TESTS.has(test) && !/^\d+$/.test(v)) return "정수로 입력하세요.";
  if (HALF_TESTS.has(test) && !Number.isInteger(Number(v) * 2)) return "0.5 단위로 입력하세요.";
  return null;
}
