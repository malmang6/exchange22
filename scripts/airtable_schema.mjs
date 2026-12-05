// Airtable 표·필드 정의 (docs/작업기획서.md §7, docs/환경세팅안내.md §2와 같은 내용).
// 필드 이름을 바꿀 때는 이 파일과 기획서를 함께 고친다. 서버 코드도 이 이름을 그대로 쓴다.

const text = (name) => ({ name, type: "singleLineText" });
const long = (name) => ({ name, type: "multilineText" });
const int = (name) => ({ name, type: "number", options: { precision: 0 } });
const dec2 = (name) => ({ name, type: "number", options: { precision: 2 } });
const check = (name) => ({ name, type: "checkbox", options: { icon: "check", color: "greenBright" } });
const select = (name, choices) => ({ name, type: "singleSelect", options: { choices: choices.map((c) => ({ name: c })) } });
const email = (name) => ({ name, type: "email" });
// 생성 시간(createdTime)은 API로 만들 수 없어서, 서버가 실제 시각을 써넣는 날짜+시간 칸으로 둔다.
const datetime = (name) => ({
  name,
  type: "dateTime",
  options: { dateFormat: { name: "iso" }, timeFormat: { name: "24hour" }, timeZone: "utc" },
});

const MAJOR = ["필수", "권장", "제한없음"];

export const TABLES = [
  {
    name: "Universities",
    description: "교환 대학. 원문 / AI 정리값(ai_*) / 관리자 확정값(final_*)을 나눠 저장. published인 행만 판정에 사용.",
    fields: [
      text("name"),
      text("name_en"),
      select("program_type", ["교환", "교비"]),
      text("country"),
      text("language"),
      int("quota"),
      long("criteria_raw"),
      text("major_match_raw"),
      long("details_raw"),
      text("upload_batch"),
      dec2("ai_min_gpa"),
      int("ai_min_semesters"),
      long("ai_language"),
      check("ai_section_condition"),
      select("ai_major_match", MAJOR),
      long("ai_review_memo"),
      long("ai_raw_response"),
      select("parse_status", ["대기", "완료", "실패"]),
      long("parse_error"),
      dec2("final_min_gpa"),
      int("final_min_semesters"),
      long("final_language"),
      check("final_section_condition"),
      select("final_major_match", MAJOR),
      long("final_memo"),
      datetime("reviewed_at"),
      check("published"),
    ],
  },
  {
    name: "Students",
    description: "학생 입력과 메일 발송 기록. 메일·입력 정보는 다른 학생이 보는 화면에 표시하지 않음.",
    fields: [
      text("submission_id"),
      datetime("submitted_at"),
      text("department"),
      int("semesters"),
      dec2("gpa"),
      check("academic_probation"),
      long("language_scores"),
      long("countries"),
      email("email"),
      check("notify_consent"),
      text("verdict_summary"),
      long("ai_summary"),
      long("ai_steps"),
      select("ai_status", ["완료", "실패"]),
      datetime("result_mail_sent_at"),
      datetime("d7_sent_at"),
      datetime("d1_sent_at"),
      long("mail_error"),
      check("is_test"),
    ],
  },
  {
    name: "Results",
    description: "대학별 판정 결과. 판정은 코드의 규칙 5개가 결정하며 AI는 바꾸지 않음.",
    fields: [
      // 자동 번호(autoNumber)는 API로 만들 수 없어서, 서버가 `${submission_id}-${대학 연번}` 형태로 채운다.
      text("result_id"),
      { name: "student", link: "Students" },
      { name: "university", link: "Universities" },
      select("verdict", ["가능", "조건부", "불가"]),
      select("rule1_probation", ["통과", "불가"]),
      select("rule2_gpa", ["통과", "불가", "해당없음"]),
      select("rule3_semesters", ["통과", "불가", "해당없음"]),
      select("rule4_language", ["통과", "조건부", "해당없음"]),
      select("rule5_major", ["조건부", "해당없음"]),
      check("section_condition"),
      long("reasons"),
      long("gaps"),
      long("alternatives"),
      long("criteria_raw"),
      datetime("judged_at"),
    ],
  },
];

// 링크를 만들면 상대 표에 자동으로 생기는 반대쪽 칸의 이름
export const BACKLINK_NAME = "results";
