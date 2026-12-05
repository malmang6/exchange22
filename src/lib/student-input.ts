// 학생 입력 형식 검사 (화면과 서버가 같은 규칙을 쓴다)
import { z } from "zod";

import { scoreInputError, TEST_CODES } from "./language";

export const MAX_SCORES = 3;

export const scoreSchema = z
  .object({
    test: z.enum(TEST_CODES),
    score: z.string().trim().min(1, "점수를 입력하세요.").max(50),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "응시일을 입력하세요."),
  })
  .superRefine((s, ctx) => {
    const e = scoreInputError(s.test, s.score);
    if (e) ctx.addIssue({ code: "custom", path: ["score"], message: e });
    if (Number.isNaN(Date.parse(`${s.date}T00:00:00Z`))) ctx.addIssue({ code: "custom", path: ["date"], message: "응시일이 올바르지 않습니다." });
  });

export const studentInputSchema = z
  .object({
    department: z.string().trim().min(1, "학과를 입력하세요.").max(50, "학과는 50자 이내로 입력하세요."),
    semesters: z.number({ error: "이수 학기를 입력하세요." }).int("이수 학기는 정수로 입력하세요.").min(0).max(12, "이수 학기는 0–12 사이입니다."),
    gpa: z
      .number({ error: "학점을 입력하세요." })
      .min(0, "학점은 0.00–4.50 사이입니다.")
      .max(4.5, "학점은 0.00–4.50 사이입니다.")
      .refine((x) => Math.abs(x * 100 - Math.round(x * 100)) < 1e-6, "학점은 소수 둘째 자리까지 입력하세요."),
    academicProbation: z.boolean({ error: "학사경고 여부를 선택하세요." }),
    scores: z.array(scoreSchema).max(MAX_SCORES, `어학 성적은 ${MAX_SCORES}개까지 입력할 수 있습니다.`),
    countries: z.array(z.string().trim().min(1).max(40)).min(1, "희망 국가를 하나 이상 고르세요.").max(40),
    email: z.string().trim().max(254).email("메일 주소 형식이 맞지 않습니다."),
    notifyConsent: z.boolean(),
  })
  .strict();

export type StudentForm = z.infer<typeof studentInputSchema>;
