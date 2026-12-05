# PNU 교환학생 준비 어드바이저

부산대 학부생이 학점·이수 학기·학사경고·어학 성적·희망 국가를 입력하면, 국제처 공식 자료 3종(2027-1 정규 1차 선발요강, 교환지 리스트 129개 대학·404명, 전공매칭 안내)을 근거로 코드의 고정 규칙 5개가 대학별 **가능 / 조건부 / 불가**와 그 이유·부족한 점·대안을 판정하고, Gemini가 판정을 바꾸지 않는 범위에서 결과를 쉬운 말로 설명하며, 동의한 학생에게 결과 요약과 마감 D-7·D-1 리마인더 메일을 보내는 웹 서비스입니다.
관리자는 국제처 엑셀을 올려 AI가 자격기준 원문을 칸별로 정리한 값을 검수·확정·공개하고, Next.js 15·React 19·Tailwind CSS 4·shadcn/ui 화면과 서버 전용 API(Airtable 저장, Gemini 정해진 JSON 응답·검사, Gmail 발송, Vercel Cron)를 GitHub→Vercel 자동 배포로 운영하며, API 키 서버 전용 보관·자동 재시도 금지·학생 정보 비노출·가상 데이터 테스트(가짜 API 서버 기반 화면 테스트 포함)를 지켜 설계부터 실배포·실제 데이터 전환까지 완료했습니다.

<p>
<img src="docs/screenshots/1_입력화면_상단.png" alt="입력 화면: 모집·마감 안내와 학업 정보" width="49%">
<img src="docs/screenshots/2_입력화면_희망국가_알림.png" alt="입력 화면: 희망 국가 선택과 알림 동의" width="49%">
</p>
<p>
<img src="docs/screenshots/3_결과화면_요약_AI설명.png" alt="판정 결과: 가능·조건부·불가 요약과 AI 설명" width="49%">
<img src="docs/screenshots/4_결과화면_대학별_상세.png" alt="판정 결과: 대학별 규칙 통과 여부·부족한 점·자격기준 원문" width="49%">
</p>
<p>
<img src="docs/screenshots/5_결과메일.png" alt="결과 요약 메일" width="70%">
</p>

> AI 판정은 참고용입니다. 최종 자격과 선발은 국제처 선발요강·운영지침과 파견대학의 결정을 따릅니다.

- 배포 주소: https://exchange22.vercel.app/
- 기획서: [`docs/작업기획서.md`](docs/작업기획서.md) · 환경 세팅: [`docs/환경세팅안내.md`](docs/환경세팅안내.md)

## 화면 (3개)

| 경로 | 사용자 | 하는 일 |
| --- | --- | --- |
| `/` | 학생 | 학점·이수 학기·학사경고·어학 성적·희망 국가 입력 |
| `/result/[token]` | 학생 | 대학별 판정과 이유, 부족한 점, 대안, AI 설명 |
| `/admin` | 관리자 (토큰 필요) | 엑셀 업로드 → AI 정리 → 검수·확정 → 공개, 학생 목록, 리마인더 실행 |

## 동작 원칙

- **판정은 코드의 고정 규칙 5개**(`src/lib/judge.ts`)가 합니다. AI는 판정을 정하거나 바꾸지 않습니다.
- AI(Gemini)는 두 곳에만 씁니다: 교환지 자격기준 문장 정리, 판정 결과 설명. 정해진 JSON 형식과 서버 검사를 통과한 응답만 저장합니다.
- 학생 판정에는 관리자가 **확정 저장하고 공개한 대학**만 쓰입니다. AI 정리값과 관리자 확정값은 따로 저장합니다.
- Airtable·Gemini·메일 호출과 모든 키는 **서버 쪽**에만 있습니다. 화면 코드에는 키가 없습니다.
- 호출이 실패해도 자동으로 다시 시도하지 않습니다. 화면에 이유를 보여 주고, 다시 시도는 사람이 버튼으로 합니다.
- 선발 점수(어학 환산 등)는 계산하지 않습니다.
- 메일: 동의한 학생에게만 결과 요약, 1차 온라인 지원 마감 D-7·D-1 리마인더(Vercel Cron, 매일 09:00 KST). 보낸 시각을 기록해 같은 메일을 두 번 보내지 않습니다. 실제 지원은 스마트학생지원시스템에서 학생 본인이 직접 합니다.
- 학생 메일과 입력 정보는 다른 학생이 볼 수 있는 화면에 나오지 않습니다(관리자 목록도 메일을 가림).

## 운영용 마감일 (결정 D6)

대학 리스트·자격기준은 2027-1 정규 1차 공식 자료 그대로이고, 마감일만 운영을 위해 **2027. 2. 1. 18:00(온라인), 2. 2. 18:00(서류)**으로 임의 설정했습니다(`src/lib/constants.ts`의 `DEADLINES`).
2027-2 선발 안내가 나오면 관리자가 새 교환지 엑셀을 올려 교체하고, `DEADLINES`와 `RECRUITMENT_NAME`을 새 일정으로 바꿉니다.

## 기술 구성

Next.js 15 (App Router) · React 19 · Tailwind CSS 4 · shadcn/ui · Airtable · Gemini · Gmail(SMTP, 결정 D7; Resend 대체 가능) · Vercel (GitHub 자동 배포, Cron)

## 내 컴퓨터에서 실행

```bash
npm install
cp .env.example .env.local   # 값 채우기 (docs/작업기획서.md §10)
npm run dev                  # http://localhost:3000
```

## 테스트 (가상 데이터 · 가짜 API 서버)

실제 개인정보 대신 가상 학생·가상 대학만 씁니다. 실제 Airtable·Gemini·메일 대신 `scripts/test/mock_servers.mjs`가 응답합니다.

```bash
npx tsx scripts/test/judge.test.ts                                   # 판정 규칙 20개 사례
node --conditions=react-server --import tsx scripts/test/explain.test.ts  # AI 설명 검사
node --conditions=react-server --import tsx scripts/test/smtp.test.ts     # Gmail 발송 (가짜 SMTP)

# 화면 테스트: 가짜 서버용 환경변수를 넣고 빌드·실행한 뒤
#   AIRTABLE_API_URL=http://127.0.0.1:4101 GEMINI_API_URL=http://127.0.0.1:4102 MAIL_API_URL=http://127.0.0.1:4103
#   SIMULATED_NOW=2027-01-23T09:00:00+09:00 (+ 테스트용 키·토큰 값)
npm run build && npx next start -p 3100 -H 127.0.0.1 &
node scripts/test/mock_servers.mjs &
node scripts/test/e2e_admin.mjs
node scripts/test/e2e_student.mjs
node scripts/test/e2e_reminders.mjs
```

## 폴더

- `src/app` 화면과 API (`api/admin/*`, `api/submit`, `api/explain`, `api/cron/reminders`)
- `src/lib` 화면·서버 공통 (판정 규칙, 어학 시험, 문구·일정 상수)
- `src/server` 서버 전용 (Airtable, Gemini, 메일, 엑셀 읽기, 리마인더)
- `prompts` AI 지시문 (`node scripts/sync_prompts.mjs`로 코드에 반영)
- `source` 국제처 공식 자료 · `test-data` 가상 엑셀 · `docs` 기획서·분석·스크린샷
