# PNU 교환학생 준비 어드바이저

**PNU 교환학생 준비 어드바이저**는 부산대 학부생이 학점·이수 학기·어학 성적·희망 국가를 넣으면, 국제처 공식 자료(2027-1 선발요강, 교환지 리스트 129개 대학, 전공매칭 안내)를 근거로 대학별 **가능 / 조건부 / 불가**와 그 이유·부족한 점·대안을 알려 주는 해외파견 준비 도우미입니다.

판정은 코드의 고정 규칙 5개가 하고 AI(Gemini)는 결과를 쉬운 말로 설명하는 일만 맡으며, 관리자 검수·공개 흐름과 결과·마감 리마인더 메일까지 갖춰 실제 부산대 리스트로 배포·운영하고 있습니다.

![PNU 교환학생 준비 어드바이저](https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/thumbnail.png)

**🔗 [서비스 바로가기](https://exchange22.vercel.app/)** · [소스 코드](https://github.com/malmang6/exchange22) · [작업 기획서](https://github.com/malmang6/exchange22/blob/claude/exchange-student-eligibility-agu7ue/docs/%EC%9E%91%EC%97%85%EA%B8%B0%ED%9A%8D%EC%84%9C.md)

> ⚠️ AI 판정은 참고용입니다. 최종 자격과 선발은 국제처 선발요강·운영지침과 파견대학의 결정을 따릅니다.

---

## 📌 한눈에 보기

| | |
| --- | --- |
| **누가** | 해외파견(교환학생)을 준비하는 부산대 학부생, 그리고 국제처 자료를 관리하는 관리자 |
| **무엇을** | 희망 국가의 파견대학마다 지원 가능 여부와 이유, 부족한 점, 대안을 알려 줌 |
| **근거** | 국제처 공식 자료 3종만 사용 (2027-1 정규 1차 선발요강 · 교환지 리스트 129개 대학·404명 · 전공매칭 안내) |
| **판정** | 코드의 고정 규칙 5개 (AI는 판정을 정하거나 바꾸지 않음) |
| **AI 역할** | ① 자격기준 원문을 칸별로 정리 (관리자가 검수) ② 판정 결과를 3–4문장으로 설명 |
| **알림** | 동의한 학생에게 결과 요약 메일 + 마감 7일 전·1일 전 리마인더 |

---

## 🖥️ 화면

| ① 입력 화면 | ① 입력 화면 (희망 국가·알림) |
| :---: | :---: |
| <img src="https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/1_%EC%9E%85%EB%A0%A5%ED%99%94%EB%A9%B4_%EC%83%81%EB%8B%A8.png" width="400"> | <img src="https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/2_%EC%9E%85%EB%A0%A5%ED%99%94%EB%A9%B4_%ED%9D%AC%EB%A7%9D%EA%B5%AD%EA%B0%80_%EC%95%8C%EB%A6%BC.png" width="400"> |
| 모집·마감 안내, 학업 정보·어학 성적 입력 | 공개된 대학이 있는 국가 선택, 알림 동의 |

| ② 판정 결과 | ② 판정 결과 (대학별 상세) |
| :---: | :---: |
| <img src="https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/3_%EA%B2%B0%EA%B3%BC%ED%99%94%EB%A9%B4_%EC%9A%94%EC%95%BD_AI%EC%84%A4%EB%AA%85.png" width="400"> | <img src="https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/4_%EA%B2%B0%EA%B3%BC%ED%99%94%EB%A9%B4_%EB%8C%80%ED%95%99%EB%B3%84_%EC%83%81%EC%84%B8.png" width="400"> |
| 가능·조건부·불가 요약과 AI 설명 | 규칙별 통과 여부, 부족한 점, 자격기준 원문 |

| 📧 결과 요약 메일 | ⏰ 마감 리마인더 메일 (D-7) |
| :---: | :---: |
| <img src="https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/7_%EA%B2%B0%EA%B3%BC%EB%A9%94%EC%9D%BC_%EC%A0%84%EC%B2%B4.png" width="400"> | <img src="https://raw.githubusercontent.com/malmang6/exchange22/claude/exchange-student-eligibility-agu7ue/docs/screenshots/6_%EB%A6%AC%EB%A7%88%EC%9D%B8%EB%8D%94%EB%A9%94%EC%9D%BC.png" width="400"> |
| 판정 직후 발송, 지원 가능한 대학 목록을 항상 포함 | 마감 7일 전·1일 전 09:00 자동 발송, 가능·보완 대상 대학 안내 |

**③ 관리자 화면** (`/admin`, 관리자 토큰 필요): 교환지 엑셀 업로드 → AI 정리 → 원문과 대조해 검수·확정 → 공개, 학생 목록(메일 가림), 리마인더 실행

---

## ⚖️ 판정 규칙 5개

| 규칙 | 기준 | 못 맞추면 |
| --- | --- | --- |
| ①&nbsp;학사경고 | 직전학기 학사경고 없음 | **불가** |
| ②&nbsp;학점 | 대학이 요구한 학점 이상 | **불가** + 학점이 맞는 다른 대학 안내 |
| ③&nbsp;이수&nbsp;학기 | 파견 시점 기준 요구 학기 이상 | **불가** |
| ④&nbsp;어학 | 대학이 제시한 시험 중 하나라도 기준 이상 (2024. 11. 이후 응시, 프랑스어·독일어 제외) | **조건부** + 재응시 안내 |
| ⑤&nbsp;전공매칭 | 필수·권장 대학 | **조건부** + "최종 판단은 파견대학" |

불가가 하나라도 있으면 **불가**, 조건부가 하나라도 있으면 **조건부**, 모두 통과하면 **가능**입니다.
영역별 최소 점수처럼 규칙으로 다루기 어려운 조건은 조건부로 두고 원문을 함께 보여 줍니다. 선발 점수(어학 환산 등)는 계산하지 않습니다.

---

## 🔄 동작 흐름

| 단계 | 누가 | 하는 일 |
| :---: | --- | --- |
| 1 | 관리자 | 국제처 교환지 엑셀 업로드 → AI가 자격기준 원문을 칸별로 정리 |
| 2 | 관리자 | 원문과 대조해 확정값 저장 → 공개 |
| 3 | 학생 | 정보 입력 → 공개된 대학의 확정값으로 규칙 5개 판정 |
| 4 | AI | 판정 결과를 3–4문장과 준비 순서로 설명 (판정은 바꾸지 않음) |
| 5 | 서버 | (동의한 학생) 결과 요약 메일 발송 |
| 6 | Cron | 매일 09:00 확인 → 마감 D-7·D-1에 리마인더 발송 |

---

## 🛡️ 지킨 원칙

- 🔑 **키는 서버에만**: Airtable·Gemini·메일 호출과 모든 키는 서버 환경변수에만 둡니다. 화면 코드에는 키가 없습니다.
- 🤖 **AI는 참고용**: AI 정리값과 관리자 확정값을 따로 저장하고, 확정·공개한 대학만 판정에 씁니다. AI 응답은 정해진 JSON 형식과 서버 검사를 통과해야 저장됩니다.
- 🙈 **학생 정보 비노출**: 학생 메일과 입력 정보는 다른 학생이 보는 화면에 나오지 않습니다(관리자 목록도 메일을 가림).
- 🔁 **자동 재시도 없음**: 호출이 실패하면 이유를 보여 주고, 다시 시도는 사람이 버튼으로 합니다.
- 📨 **중복 발송 방지**: 보낸 시각을 기록해 같은 메일을 두 번 보내지 않습니다.
- 🧪 **가상 데이터로 테스트**: 실제 개인정보 대신 가상 학생·가상 대학과 가짜 API 서버로 시험했습니다.
- ✋ **지원은 학생이 직접**: 실제 지원은 스마트학생지원시스템에서 학생 본인이 합니다.

---

## 🧰 기술 구성

| 영역 | 사용 기술 |
| --- | --- |
| 화면 | Next.js 15 (App Router) · React 19 · Tailwind CSS 4 · shadcn/ui |
| 데이터 | Airtable (대학 · 학생 · 판정 결과 표 3개) |
| AI | Gemini API (정해진 JSON 응답) |
| 메일 | Gmail (SMTP 앱 비밀번호) |
| 배포·예약 실행 | GitHub → Vercel 자동 배포, Vercel Cron |

---

## 📅 운영 메모

- 대학 리스트·자격기준은 **2027-1 정규 1차 공식 자료**입니다.
- 마감일 **2027. 2. 1. 18:00**은 서비스 운영을 위해 임의로 정한 날짜입니다 (요강의 공식 마감: 2026. 7. 26.).
- 2027-2 선발 안내가 나오면 관리자가 새 엑셀을 올려 교체할 수 있습니다.
