"""2단계 검증용 판정 규칙 시험 구현 (docs/2단계_기준확정.md §3).
4단계에서 src/lib/judge.ts로 옮기기 전에 규칙 문장이 모순 없이 동작하는지 확인한다."""
import json, sys
from datetime import date
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from validate_examples import normalize  # noqa: E402  (같은 정규화 사용)
ROOT = Path(__file__).resolve().parent.parent
DATE_EXEMPT = {"DELF", "ZD", "TESTDAF", "ONDAF"}
EXPLICIT_ONLY = {"TOEFL_ITP", "TOEFL_MBS", "TOEFL_HOME", "IELTS_OSR", "TOEFL_IBT_NEW"}
ORDER = {"JLPT": ["N5","N4","N3","N2","N1"], "TESTDAF": ["TDN3","TDN4","TDN5"]}
CEFR = ["A1","A2","B1","B2","C1","C2"]

def rank(test, v):
    v = normalize(test, v)
    if v is None: return None
    if test in ORDER: return ORDER[test].index(v)
    if test in ("DELF","ZD","DELE","CILS"): return CEFR.index(v)
    return v

def judge(st, u, today):
    rules, reasons = {}, []
    rules["①"] = "불가" if st["probation"] else "통과"
    if st["probation"]: reasons.append("직전학기 학사경고")
    g = u["minGpa"]; rules["②"] = "해당없음" if g is None else ("통과" if st["gpa"] >= g else "불가")
    if rules["②"] == "불가": reasons.append(f"학점 {st['gpa']} < {g}")
    m = u["minSemesters"]; rules["③"] = "해당없음" if m is None else ("통과" if st["sem"] >= m else "불가")
    if rules["③"] == "불가": reasons.append(f"이수 {st['sem']} < {m}")
    crit = {l["test"]: l["min"] for l in u["language"]}
    if not crit: rules["④"] = "해당없음"
    else:
        ok = False
        for s in st["scores"]:
            d = date.fromisoformat(s["date"]); t = s["test"]
            if d > today: continue
            if t not in DATE_EXEMPT and d < date(2024, 11, 1): reasons.append(f"{t} 인정 기간 밖"); continue
            if t == "TOEFL_IBT_NEW" and d < date(2026, 1, 21): continue
            if t not in crit:
                if t in EXPLICIT_ONLY: reasons.append(f"{t} 미명시")
                continue
            a, b = rank(t, s["score"]), rank(t, crit[t])
            if a is not None and b is not None and a >= b: ok = True
        rules["④"] = "통과" if ok else "조건부"
        if not ok: reasons.append("어학 미충족")
    rules["⑤"] = "조건부" if u["majorMatch"] in ("필수", "권장") else "해당없음"
    if rules["⑤"] == "조건부": reasons.append(f"전공매칭 {u['majorMatch']}")
    if u["sectionCondition"]: reasons.append("영역별 조건")
    vals = list(rules.values())
    verdict = "불가" if "불가" in vals else ("조건부" if "조건부" in vals or u["sectionCondition"] else "가능")
    return verdict, rules, reasons

gold = json.load(open(ROOT/"test-data/명단정리_기대값.json", encoding="utf-8"))
U = {r["rowId"]: r for r in gold["expected"]["rows"]}
TODAY = date(2026, 7, 17)  # SIMULATED_NOW
S = lambda gpa, sem, prob, *scores: {"gpa": gpa, "sem": sem, "probation": prob, "scores": [dict(test=t, score=v, date=d) for t, v, d in scores]}
cases = [  # (이름, 학생, 대학, 기대 판정)
 ("예시학생→레이던(학점 3.5)",      S(3.4,6,False,("TOEFL_IBT","85","2026-03-14")), "row-2",  "불가"),
 ("예시학생→라드바우드(권장·영역별)", S(3.4,6,False,("TOEFL_IBT","85","2026-03-14")), "row-1",  "조건부"),
 ("예시학생→로테르담(필수)",         S(3.4,6,False,("TOEFL_IBT","85","2026-03-14")), "row-3",  "조건부"),
 ("예시학생→오스트라바",            S(3.4,6,False,("TOEFL_IBT","85","2026-03-14")), "row-95", "가능"),
 ("S1 가능",                       S(4.0,6,False,("TOEFL_IBT","100","2026-03-01")), "row-59", "가능"),
 ("S2 어학 미달(기준 72)",           S(3.8,6,False,("TOEFL_IBT","70","2026-03-01")),  "row-59", "조건부"),
 ("S2' 기준 65 대학은 통과",         S(3.8,6,False,("TOEFL_IBT","70","2026-03-01")),  "row-95", "가능"),
 ("S3 오래된 성적",                 S(3.8,6,False,("IELTS","7.0","2024-09-10")),     "row-95", "조건부"),
 ("S4 독일어 날짜 면제",            S(3.8,6,False,("ZD","B2","2023-05-01")),         "row-28", "조건부"),  # 28은 영역별 조건 → 조건부
 ("S4' 독일어 면제(어학만 확인)",    S(3.8,6,False,("ZD","B2","2023-05-01")),         "row-28", ("④", "통과")),
 ("S5 신규 TOEFL, 기준 미명시",      S(3.8,6,False,("TOEFL_IBT_NEW","4.5","2026-04-01")), "row-95", "조건부"),
 ("S5' 신규 TOEFL, 기준 명시",       S(3.8,6,False,("TOEFL_IBT_NEW","4.5","2026-04-01")), "row-10", "가능"),
 ("S8 학점 미달",                   S(2.8,6,False,("TOEFL_IBT","100","2026-03-01")), "row-95", "불가"),
 ("S9 학사경고",                    S(4.2,6,True, ("TOEFL_IBT","100","2026-03-01")), "row-72", "불가"),
 ("S10 학기 미달",                  S(4.0,2,False,("TOEFL_IBT","100","2026-03-01")), "row-3",  "불가"),
 ("S12 ITP 미명시(어학만 조건부)",     S(4.0,6,False,("TOEFL_ITP","600","2026-03-01")), "row-10", "조건부"),
 ("S12' ITP 명시 대학",             S(4.0,6,False,("TOEFL_ITP","600","2026-03-01")), "row-95", "가능"),
 ("JLPT N1 ≥ N2",                  S(3.0,4,False,("JLPT","N1","2025-12-01")),       "row-72", "가능"),
 ("MBS 명시 대학",                  S(3.5,4,False,("TOEFL_MBS","70","2026-02-01")),  "row-95", "가능"),
 ("SAF(규칙 불가→D3 한계)",          S(2.0,1,False),                                   "row-128","가능"),
]
fail = 0
for name, st, rid, exp in cases:
    v, rules, why = judge(st, U[rid], TODAY)
    got = rules[exp[0]] if isinstance(exp, tuple) else v
    want = exp[1] if isinstance(exp, tuple) else exp
    mark = "OK " if got == want else "XX "; fail += got != want
    print(f"{mark}{name:28s} 기대 {want:4s} 결과 {got:4s} {' '.join(f'{k}{x}' for k,x in rules.items())}  {'; '.join(why)}")
print(f"\n{len(cases)-fail}/{len(cases)} 통과"); sys.exit(1 if fail else 0)
