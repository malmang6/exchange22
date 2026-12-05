import type { LanguageCriterion } from "./language";

// 서버 → 관리자 화면으로 보내는 대학 한 행 (화면·서버가 함께 쓰는 형태만, 키 없음)

export type CriteriaValues = {
  minGpa: number | null;
  minSemesters: number | null;
  language: LanguageCriterion[];
  sectionCondition: boolean;
  majorMatch: string | null;
  memo: string;
};

/** 관리자 화면에 내려보내는 형태 */
export type AdminUniversity = {
  id: string;
  name: string;
  nameEn: string;
  programType: string;
  country: string;
  language: string;
  quota: number;
  criteriaRaw: string;
  detailsRaw: string;
  parseStatus: string;
  parseError: string;
  ai: CriteriaValues;
  final: CriteriaValues | null;
  reviewedAt: string | null;
  published: boolean;
};

