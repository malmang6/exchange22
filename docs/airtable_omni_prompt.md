# Airtable Omni 프롬프트 — 표 3개 만들기

> 쓰는 법: Airtable에서 빈 베이스 `exchange22`를 만들고 → 베이스 안에서 Omni를 열고 → 아래 코드 블록을 통째로 붙여 넣습니다.
> Omni가 계획을 보여 주면 칸 수(Universities 28 / Students 20 / Results 15, 링크 포함)와 이름을 확인하고 실행합니다.
> 만든 뒤에는 반드시 `node scripts/airtable_setup.mjs --check`로 점검합니다(토큰 권한 `schema.bases:read`만 필요).
> 명세의 기준: `scripts/airtable_schema.mjs`. 둘이 다르면 스크립트가 맞습니다.

```text
이 베이스에 표 3개(Universities, Students, Results)를 아래 명세 그대로 만들어 주세요.

[반드시 지킬 규칙]
- 표 이름과 필드 이름은 아래 영문을 글자 그대로 씁니다. 대소문자와 밑줄(_)을 바꾸지 말고, 한글로 번역하지 마세요.
- 아래에 없는 필드, 표, 샘플 레코드, 뷰, 인터페이스, 자동화는 만들지 마세요. 기본으로 생기는 Notes, Assignee, Status, Attachments 같은 예시 필드도 만들지 않습니다.
- 각 표의 첫 번째 필드(Primary field)는 목록의 1번 필드입니다.
- Single select의 선택지는 적힌 한글 그대로, 적힌 순서대로 넣고 다른 선택지는 추가하지 마세요.
- Number는 적힌 자릿수를 따릅니다. integer = 소수 0자리, decimal 2 = 소수 2자리.
- Date with time은 ISO 날짜 형식, 24시간제, GMT(모든 사용자에게 같은 시간대)로 설정합니다.
- Long text는 서식(rich text) 없이 일반 텍스트로 둡니다.
- Checkbox는 기본 모양(체크 표시)으로 둡니다.
- 처음부터 있던 "Table 1"은 다 만든 뒤 지워 주세요.

[표 1] Universities (교환 대학) — 27개 필드 + 링크 1개
1. name — Single line text (Primary)
2. name_en — Single line text
3. program_type — Single select: 교환, 교비
4. country — Single line text
5. language — Single line text
6. quota — Number, integer
7. criteria_raw — Long text
8. major_match_raw — Single line text
9. details_raw — Long text
10. upload_batch — Single line text
11. ai_min_gpa — Number, decimal 2
12. ai_min_semesters — Number, integer
13. ai_language — Long text
14. ai_section_condition — Checkbox
15. ai_major_match — Single select: 필수, 권장, 제한없음
16. ai_review_memo — Long text
17. ai_raw_response — Long text
18. parse_status — Single select: 대기, 완료, 실패
19. parse_error — Long text
20. final_min_gpa — Number, decimal 2
21. final_min_semesters — Number, integer
22. final_language — Long text
23. final_section_condition — Checkbox
24. final_major_match — Single select: 필수, 권장, 제한없음
25. final_memo — Long text
26. reviewed_at — Date with time
27. published — Checkbox
28. results — Results 표의 university 링크에 대한 반대쪽 링크 필드 (Results 표를 만들 때 자동으로 생기는 필드의 이름을 results로 바꿔 주세요)

[표 2] Students (학생) — 19개 필드 + 링크 1개
1. submission_id — Single line text (Primary)
2. submitted_at — Date with time (Created time 형식이 아니라 일반 Date with time)
3. department — Single line text
4. semesters — Number, integer
5. gpa — Number, decimal 2
6. academic_probation — Checkbox
7. language_scores — Long text
8. countries — Long text
9. email — Email
10. notify_consent — Checkbox
11. verdict_summary — Single line text
12. ai_summary — Long text
13. ai_steps — Long text
14. ai_status — Single select: 완료, 실패
15. result_mail_sent_at — Date with time
16. d7_sent_at — Date with time
17. d1_sent_at — Date with time
18. mail_error — Long text
19. is_test — Checkbox
20. results — Results 표의 student 링크에 대한 반대쪽 링크 필드 (자동으로 생기는 필드의 이름을 results로 바꿔 주세요)

[표 3] Results (판정 결과) — 15개 필드
1. result_id — Single line text (Primary, Autonumber가 아님)
2. student — Link to another record → Students, 레코드 1개만 연결 (Allow linking to multiple records 끔). Lookup 필드는 추가하지 마세요.
3. university — Link to another record → Universities, 레코드 1개만 연결. Lookup 필드는 추가하지 마세요.
4. verdict — Single select: 가능, 조건부, 불가
5. rule1_probation — Single select: 통과, 불가
6. rule2_gpa — Single select: 통과, 불가, 해당없음
7. rule3_semesters — Single select: 통과, 불가, 해당없음
8. rule4_language — Single select: 통과, 조건부, 해당없음
9. rule5_major — Single select: 조건부, 해당없음
10. section_condition — Checkbox
11. reasons — Long text
12. gaps — Long text
13. alternatives — Long text
14. criteria_raw — Long text
15. judged_at — Date with time (Created time 형식이 아니라 일반 Date with time)

다 만든 뒤에는 표마다 필드 이름과 형식을 순서대로 목록으로 보여 주세요.
```

## Omni가 자주 어긋나는 곳 (점검 때 볼 것)
- 필드 이름을 한글이나 띄어쓰기 있는 이름(`AI Min GPA`)으로 바꿈
- 링크를 만들 때 Lookup 칸을 덧붙이거나, 반대쪽 칸 이름이 `Results`로 남음
- Single select에 예시 선택지(`Todo`, `In progress`)를 덧붙임
- `submitted_at`·`judged_at`을 Created time으로, `result_id`를 Autonumber로 만듦 → 형식 불일치로 점검에서 걸림. 그 칸만 화면에서 형식을 바꾸면 됩니다.
