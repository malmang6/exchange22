// 시험용 가상 교환지 엑셀 만들기. 실제 국제처 엑셀과 같은 구조(1번 시트 유의사항, 2번 시트 4행 열 제목·5행 합계)에
// 대학 이름만 '(가상) …'으로 바꾼 행을 넣는다. 실제 대학·개인정보는 없다.
// 실행: node scripts/make_test_excel.mjs  → test-data/가상_교환지리스트.xlsx
import ExcelJS from "exceljs";

const C = (major, grade, lang, extra = "") =>
  `1. 전공기준 : ${major}\n2. 성적기준 : ${grade}\n3. 어학기준 :\n${lang}${extra ? `\n4. 특이사항 : ${extra}` : ""}`;

// [구분, 지역, 언어, 파견국, 국문, 영문, TO, 자격기준, 세부사항]
const ROWS = [
  ["교환", "비아시아", "영어", "가상국A", "(가상) 가나대학", "(Virtual) Gana University", 2,
    C("전공매칭 권장 - 희망 전공 관련 학문적 배경 필요", "평점평균 4.5 만점 기준 3.0 이상", "(영어) TOEFL iBT 80 ('26.01.21. 이후 4.0) / IELTS 6.5(각 영역 최소 6.0) / TOEIC 865"), "수강제한 없음"],
  ["교환", "비아시아", "영어", "가상국A", "(가상) 다라대학", "(Virtual) Dara University", 3,
    C("전공매칭 필수 - 경영·경제 계열만 지원 가능", "평점평균 4.5 만점 기준 3.3 이상, 파견학기 기준 4학기 이수 완료자", "(영어) TOEFL iBT 90 / IELTS 7.0"), "경영대학 과목만 수강 가능"],
  ["교환", "비아시아", "영어", "가상국B", "(가상) 마바대학", "(Virtual) Maba University", 1,
    C("제한 없음", "평점평균 4.5 만점 기준 2.75 이상", "(영어) TOEFL iBT 72 / TOEFL ITP 543 / TOEIC 800\n※ TOEFL My Best Score 인정"), ""],
  ["교비", "비아시아", "영어", "가상국B", "(가상) 사아대학", "(Virtual) Saa University", 2,
    C("제한 없음", "교환학생 지원 시점 기준 직전학기 학사경고자 지원 불가", "(영어) IELTS 6.0 (IELTS One Skill Retake 인정) / TOEFL iBT Home Edition 79"), ""],
  ["교환", "아시아", "일본어", "가상국C", "(가상) 자차대학", "(Virtual) Jacha University", 4,
    C("제한 없음", "평점평균 4.5 만점 기준 3.0 이상", "(일본어) JLPT N2 이상\n(영어 프로그램) TOEFL iBT 70 / IELTS 5.5"), ""],
  ["교비", "아시아", "중국어", "가상국D", "(가상) 카타대학", "(Virtual) Kata University", 1,
    C("세부사항 참조", "성적 기준 없음, 파견학기 기준 2학기 이수 완료자", "(중국어) HSK 5급(180점 이상) 이상\n※ 영어 수업 수강 시 중국어 어학시험 성적 불필요"), "방문학생 자격으로 수학"],
  ["교환", "비아시아", "프랑스어", "가상국E", "(가상) 파하대학", "(Virtual) Paha University", 2,
    C("제한 없음", "평점평균 4.5 만점 기준 3.0 이상", "(프랑스어) DELF B2 이상\n(영어) TOEFL iBT 80 / IELTS 6.0"), ""],
  ["교환", "비아시아", "독일어", "가상국F", "(가상) 거너대학", "(Virtual) Geoneo University", 2,
    C("제한 없음", "평점평균 4.5 만점 기준 2.5 이상", "(독일어) Goethe-Zertifikat B1 / TestDaF TDN3 이상"), ""],
  ["교환", "비아시아", "스페인어", "가상국G", "(가상) 더러대학", "(Virtual) Deoreo University", 1,
    C("제한 없음", "평점평균 4.5 만점 기준 3.0 이상", "(스페인어) DELE B1 이상 권장"), ""],
  ["교환", "비아시아", "영어", "가상국H", "(가상) 머버대학", "(Virtual) Meobeo University", 1,
    "자격기준은 파견대학 홈페이지 참조 (본교 별도 기준 없음)", ""],
  ["교환", "비아시아", "영어", "가상국H", "(가상) 서어대학", "(Virtual) Seoeo University", 2,
    C("전공매칭 필수 - 공학 계열", "평점평균 4.5 만점 기준 3.5 이상", "(영어) TOEFL iBT 4.5 ('26.01.21. 이후 응시 성적만 인정) / IELTS 6.5(각 영역 6.0 이상)"), ""],
  // 아래는 업로드에서 걸러져야 하는 행: 선발인원이 숫자가 아님
  ["교환", "비아시아", "영어", "가상국H", "(가상) 저처대학", "(Virtual) Jeocheo University", "미정",
    C("제한 없음", "평점평균 4.5 만점 기준 3.0 이상", "(영어) TOEFL iBT 80"), ""],
];

const wb = new ExcelJS.Workbook();
const note = wb.addWorksheet("지원 전 유의사항");
note.getCell("C2").value = "▣ 지원 전 유의사항(필독) — 시험용 가상 자료";
note.getCell("C5").value = "구분";
note.getCell("F5").value = "상세";
note.getCell("F6").value = "이 파일은 시험용 가상 자료입니다. 실제 대학·학생 정보가 아닙니다.";

const ws = wb.addWorksheet("27-1학기(정규 1차)");
ws.getCell("C2").value = "▣ 2027학년도 1학기 파견 교환학생 선발 대학 목록 - 정규 1차 (시험용 가상 자료)";
const header = ["연번", "구분", "지역", "언어", "파견국", "대학명(국문)", "대학명(영문)", "QS Ranking", "THE 랭킹", "정규 1차\nTO",
  "자격기준\n*어학기준: 최소어학성적, 성적 중 1개 이상 충족", "선발 학위과정", "파견대학 학제", "파견대학 학사력(학기)", "세부사항", "홈페이지"];
ws.getRow(4).values = [null, null, ...header];
const valid = ROWS.filter((r) => typeof r[6] === "number");
ws.getRow(5).values = [null, null, null, null, null, null, "가상국", `${ROWS.length}개 대학`, null, null, null,
  `${valid.reduce((a, r) => a + r[6], 0)}명`];
ROWS.forEach((r, i) => {
  const [type, region, lang, country, name, nameEn, quota, criteria, details] = r;
  ws.getRow(6 + i).values = [null, null, i + 1, type, region, lang, country, name, nameEn, null, null, quota, criteria, "학부", "2학기제", "", details, ""];
  ws.getRow(6 + i).getCell(13).alignment = { wrapText: true, vertical: "top" };
});
ws.getRow(6 + ROWS.length + 1).getCell(3).value = "※ 시험용 가상 자료 끝";

await wb.xlsx.writeFile("test-data/가상_교환지리스트.xlsx");
console.log(`test-data/가상_교환지리스트.xlsx: ${ROWS.length}행 (정상 ${valid.length}행, TO 합계 ${valid.reduce((a, r) => a + r[6], 0)}명)`);
