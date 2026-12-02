"""실제 엑셀 원문 + 사람이 작성한 정답으로 test-data/명단정리_기대값.json 을 만든다."""
import csv, json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
rows = {r["연번"]: r for r in csv.DictReader(open(ROOT/"docs/자료분석/교환지_표준열_129.csv", encoding="utf-8-sig"))}
L = lambda t, m, raw: {"test": t, "min": m, "raw": raw}
KW = "전공매칭 범위: 파견대학 소속 희망 전공 관련 학문적 배경(본/복수/부전공) 필요."
gold = {
 "1":  dict(minGpa=None, minSemesters=None, language=[L("TOEFL_IBT","80","TOEFL iBT 80"), L("TOEFL_IBT_NEW","4.0","TOEFL iBT ('26.01.21. 이후 4.0)"), L("IELTS","6.0","IELTS 6.0(각 영역 최소 6.0)"), L("TOEIC","865","TOEIC 865")], sectionCondition=True, majorMatch="권장", reviewMemo=KW),
 "2":  dict(minGpa=3.5, minSemesters=4, language=[L("TOEFL_IBT","90","TOEFL iBT 90"), L("IELTS","6.5","IELTS 6.5")], sectionCondition=False, majorMatch="권장", reviewMemo=KW),
 "3":  dict(minGpa=None, minSemesters=4, language=[L("TOEFL_IBT","80","TOEFL iBT 80"), L("TOEFL_ITP","550","TOEFL ITP 550"), L("IELTS","6.0","IELTS 6.0")], sectionCondition=False, majorMatch="필수", reviewMemo="전공매칭 범위: 상경계열 본/복수전공."),
 "5":  dict(minGpa=None, minSemesters=None, language=[L("TOEFL_IBT","80","TOEFL iBT 80(S 20, W 20)"), L("TOEFL_IBT_NEW","4","(TOEFL '26.01.21. 이후 성적 취득자) Overall score 4 이상 (S 4, W 4 이상)"), L("IELTS","6","IELTS 6(S 6, W 5.5)")], sectionCondition=True, majorMatch="필수", reviewMemo="전공매칭 범위: 상경계열 본/복수전공. 세부정보의 (지원자격) 충족 필수. 어학성적 유효기간: 파견시점 기준 2년 이내 성적만 인정."),
 "10": dict(minGpa=3.3, minSemesters=None, language=[L("TOEFL_IBT","72","TOEFL iBT 72"), L("TOEFL_IBT_NEW","4","('26.01.21. 이후 TOEFL iBT 4)"), L("IELTS","5.5","IELTS 5.5")], sectionCondition=False, majorMatch="제한없음", reviewMemo="중국어 기준(해당 학과만): History 학과 New HSK 6, Chinese as a Second Language 학과 중국어 수업 180시간 이수증명, East Asian Studies 학과 HSK Level 5."),
 "11": dict(minGpa=None, minSemesters=None, language=[], sectionCondition=False, majorMatch="필수", reviewMemo="성적기준: 지원 전공별 기준. 어학기준: 지원 전공별 기준, 세부사항의 지원기준 링크 확인 필요. 전공매칭 범위: 파견대학 특정 전공에만 지원·소속 가능하며 학과가 거절·재배정할 수 있음."),
 "28": dict(minGpa=None, minSemesters=None, language=[L("TOEFL_IBT","72","TOEFL iBT 72"), L("TOEFL_IBT_NEW","4","TOEFL iBT ('26.01.21. 이후 4)"), L("TOEFL_ITP","543","TOEFL ITP 543"), L("IELTS","5.5","IELTS 5.5"), L("TOEIC","785","TOEIC 785(LC 400, RC 385 )"), L("TESTDAF","TDN3","DaF TDN3"), L("ONDAF","110","onDaF 110-115"), L("ZD","B2","ZD B2 이상")], sectionCondition=True, majorMatch=None, reviewMemo="전공기준: 파견대학 일부 전공 지원 제한(세부사항의 제한사항 참고). 영어 지원자는 독일어 기초능력 증빙을 함께 제출해야 함. onDaF 원문 범위 110-115. 독일어 어학과정 기준(onDaF 75-80 / ZD B1 이상)은 별도이며 어학과정은 정규 강의 수강 불가."),
 "59": dict(minGpa=3.0, minSemesters=None, language=[L("TOEFL_IBT","72","TOEFL iBT 72"), L("TOEFL_ITP","543","TOEFL ITP 543"), L("IELTS","6.0","IELTS 6.0"), L("DELE","B2","DELE B2 이상")], sectionCondition=False, majorMatch="제한없음", reviewMemo=""),
 "72": dict(minGpa=None, minSemesters=None, language=[L("JLPT","N2","JLPT N2")], sectionCondition=False, majorMatch="제한없음", reviewMemo=""),
 "85": dict(minGpa=None, minSemesters=None, language=[], sectionCondition=False, majorMatch="제한없음", reviewMemo="어학기준: 영어·일본어 모두 별도 점수 기준 없음(수업을 들을 수 있는 유창한 수준 요구)."),
 "95": dict(minGpa=3.0, minSemesters=None, language=[L("TOEFL_IBT","65","TOEFL iBT 65"), L("TOEFL_ITP","543","TOEFL ITP 543"), L("IELTS","5.5","IELTS 5.5"), L("TOEIC","605","TOEIC 605"), L("TOEFL_MBS","65","TOEFL my best score 점수 제출 가능"), L("IELTS_OSR","5.5","IELTS one skill retake 점수 제출 가능")], sectionCondition=False, majorMatch="제한없음", reviewMemo=""),
 "128":dict(minGpa=None, minSemesters=None, language=[], sectionCondition=False, majorMatch=None, reviewMemo="전공기준 없음. 어학기준: 지원대학별 상이, SAF 홈페이지에서 확인 필요."),
 "129":dict(minGpa=None, minSemesters=2, language=[L("HSK","6","HSK 6급(180점 이상)")], sectionCondition=True, majorMatch=None, reviewMemo="전공기준: 세부사항 참조. 성적 기준 없음. 어학: 중국어 수업 수강 시 HSK 6급(180점 이상), 영어 수업 수강 시 중국어 성적 불필요, 중국어 연수 과정은 제한 없음. 방문학생(GVS3) 자격으로 수학. 중국 시민권자 지원 불가."),
}
out = {"설명": "실제 교환지 엑셀(정규 1차) 행에 대해 사람이 원문을 보고 작성한 명단 정리 정답 예시. 3단계 이후 Gemini 응답과 비교한다.",
       "request": {"rows": []}, "expected": {"rows": []}, "meta": []}
for k, g in gold.items():
    r = rows[k]; rid = f"row-{k}"
    out["request"]["rows"].append({"rowId": rid, "criteriaText": r["자격기준(원문)"]})
    out["expected"]["rows"].append({"rowId": rid, **g})
    out["meta"].append({"rowId": rid, "연번": int(k), "대학명": r["대학명"], "국가": r["국가"], "고른 이유": ""})
reasons = {"1":"학사경고만·신규 TOEFL·영역별","2":"학점·학기 기준","3":"필수·ITP·학기","5":"영역별·유효기간 메모","10":"학과별 HSK→메모","11":"전공별 기준(규칙 불가)","28":"일부 전공 제한·독일어 시험 다수","59":"어학기준 머리말 없음·DELE","72":"JLPT·머리말 없음","85":"서술형 어학","95":"MBS·OSR 명시","128":"SAF(규칙 불가)","129":"학기 조건이 성적기준 줄에"}
for m in out["meta"]: m["고른 이유"] = reasons[str(m["연번"])]
json.dump(out, open(ROOT/"test-data/명단정리_기대값.json","w",encoding="utf-8"), ensure_ascii=False, indent=2)
print("rows:", len(gold))
