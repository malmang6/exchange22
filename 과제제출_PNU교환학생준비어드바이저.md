# PNU 교환학생 준비 어드바이저

부산대 학부생이 학점·이수 학기·학사경고·어학 성적·희망 국가를 입력하면, 국제처 공식 자료 3종(2027-1 정규 1차 선발요강, 교환지 리스트 129개 대학·404명, 전공매칭 안내)을 근거로 코드의 고정 규칙 5개가 대학별 **가능 / 조건부 / 불가**와 그 이유·부족한 점·대안을 판정하고, Gemini가 판정을 바꾸지 않는 범위에서 결과를 쉬운 말로 설명하며, 동의한 학생에게 결과 요약과 마감 D-7·D-1 리마인더 메일을 보내는 웹 서비스입니다.
관리자는 국제처 엑셀을 올려 AI가 자격기준 원문을 칸별로 정리한 값을 검수·확정·공개하고, Next.js 15·React 19·Tailwind CSS 4·shadcn/ui 화면과 서버 전용 API(Airtable 저장, Gemini 정해진 JSON 응답·검사, Gmail 발송, Vercel Cron)를 GitHub→Vercel 자동 배포로 운영하며, API 키 서버 전용 보관·자동 재시도 금지·학생 정보 비노출·가상 데이터 테스트(가짜 API 서버 기반 화면 테스트 포함)를 지켜 설계부터 실배포·실제 데이터 전환까지 완료했습니다.

![썸네일](https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/thumbnail.png)

| 입력 화면 | 입력 화면 (희망 국가·알림) |
| --- | --- |
| ![입력 화면](https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/1_%EC%9E%85%EB%A0%A5%ED%99%94%EB%A9%B4_%EC%83%81%EB%8B%A8.png) | ![희망 국가와 알림 동의](https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/2_%EC%9E%85%EB%A0%A5%ED%99%94%EB%A9%B4_%ED%9D%AC%EB%A7%9D%EA%B5%AD%EA%B0%80_%EC%95%8C%EB%A6%BC.png) |

| 판정 결과 (요약·AI 설명) | 판정 결과 (대학별 상세) |
| --- | --- |
| ![판정 결과 요약](https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/3_%EA%B2%B0%EA%B3%BC%ED%99%94%EB%A9%B4_%EC%9A%94%EC%95%BD_AI%EC%84%A4%EB%AA%85.png) | ![대학별 상세](https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/4_%EA%B2%B0%EA%B3%BC%ED%99%94%EB%A9%B4_%EB%8C%80%ED%95%99%EB%B3%84_%EC%83%81%EC%84%B8.png) |

| 결과 요약 메일 |
| --- |
| ![결과 메일](https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/5_%EA%B2%B0%EA%B3%BC%EB%A9%94%EC%9D%BC.png) |

> AI 판정은 참고용입니다. 최종 자격과 선발은 국제처 선발요강·운영지침과 파견대학의 결정을 따릅니다.

## 링크

- 서비스: https://exchange22.vercel.app/
- 소스 코드: https://github.com/malmang6/exchange22
- 작업 기획서: https://github.com/malmang6/exchange22/blob/claude/exchange-student-eligibility-agu7ue/docs/%EC%9E%91%EC%97%85%EA%B8%B0%ED%9A%8D%EC%84%9C.md

## 주요 기능

| 화면 | 사용자 | 기능 |
| --- | --- | --- |
| ① 입력 (`/`) | 학생 | 학과·이수 학기·학점·학사경고·어학 성적(최대 3개)·희망 국가·메일·알림 동의 입력 |
| ② 결과 (`/result/[token]`) | 학생 | 가능·조건부·불가 수, 대학별 규칙 통과 여부·이유·부족한 점·대안·자격기준 원문, AI 설명, 지원 안내 |
| ③ 관리자 (`/admin`) | 관리자(토큰) | 교환지 엑셀 업로드 → AI 정리 → 원문 대조 검수·확정 → 공개, 학생 목록(메일 가림), 리마인더 실행 |

- **판정은 코드, 설명은 AI**: 학사경고·학점·이수 학기·어학 기준·전공매칭 5개 규칙을 코드로 판정하고, AI는 판정을 바꾸지 않습니다. 선발 점수(어학 환산 등)는 계산하지 않습니다.
- **AI 값과 확정값 분리**: AI 정리값과 관리자 확정값을 다른 칸에 저장하고, 확정·공개한 대학만 판정에 씁니다. AI 응답은 정해진 JSON 형식과 서버 검사를 통과해야 저장됩니다.
- **메일**: 동의한 학생에게만 결과 요약 메일과 마감 7일 전·1일 전 리마인더를 보내고(Vercel Cron, 매일 09:00 KST), 보낸 시각을 기록해 중복 발송을 막습니다. 메일에는 지원 가능한 대학 목록이 항상 들어갑니다.
- **안전 원칙**: API 키는 서버 환경변수에만 두고, 학생 메일·입력 정보는 다른 학생이 보는 화면에 나오지 않으며, 호출이 실패해도 자동으로 다시 시도하지 않습니다.

## 기술 구성

Next.js 15 (App Router) · React 19 · Tailwind CSS 4 · shadcn/ui · Airtable · Gemini API · Gmail(SMTP) · Vercel (GitHub 자동 배포, Cron)

## 운영 메모

대학 리스트·자격기준은 2027-1 정규 1차 공식 자료이며, 마감일(2027. 2. 1.)은 서비스 운영을 위해 임의로 정한 날짜입니다(요강의 공식 마감: 2026. 7. 26.). 2027-2 선발 안내가 나오면 관리자가 새 엑셀을 업로드해 교체할 수 있습니다.
