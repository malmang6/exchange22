"""2단계 검증: AI 응답 예시가 스키마와 서버 추가 검사를 지키는지 확인한다.
4단계 서버 검사 코드(zod)의 기준이 되는 로직이다."""
import json, re, sys
from pathlib import Path
from jsonschema import Draft202012Validator
ROOT = Path(__file__).resolve().parent.parent
load = lambda p: json.load(open(ROOT/p, encoding="utf-8"))
CEFR = ["A1","A2","B1","B2","C1","C2"]

def normalize(test, v):
    """docs/2단계_기준확정.md §4 정규화. 실패하면 None."""
    s = v.strip().upper().replace(" ", "")
    if test == "JLPT":
        m = re.fullmatch(r"(?:JLPT)?(N[1-5])", s); return m and m.group(1)
    if test == "HSK":
        m = re.fullmatch(r"(?:NEW)?(?:HSK)?(?:LEVEL)?([1-6])급?", s); return m and int(m.group(1))
    if test in ("DELF","ZD","DELE","CILS"):
        m = re.search(r"(A1|A2|B1|B2|C1|C2)", s); return m and m.group(1)
    if test == "TESTDAF":
        m = re.fullmatch(r"(?:TDN)?([3-5])", s.replace("DAF","")); return m and f"TDN{m.group(1)}"
    if test == "OTHER": return s or None
    try: x = float(s)
    except ValueError: return None
    rng = {"TOEFL_IBT":(0,120),"TOEFL_MBS":(0,120),"TOEFL_HOME":(0,120),"TOEFL_IBT_NEW":(1,6),"TOEFL_ITP":(310,677),
           "IELTS":(0,9),"IELTS_OSR":(0,9),"TOEIC":(10,990),"ONDAF":(0,200)}[test]
    return x if rng[0] <= x <= rng[1] else None

def check_parse(req, resp):
    errs = []
    errs += [f"schema: {e.message} @ {list(e.path)}" for e in Draft202012Validator(load("prompts/schema/명단정리.schema.json")).iter_errors(resp)]
    if errs: return errs
    src = {r["rowId"]: r["criteriaText"] for r in req["rows"]}
    if set(src) != {r["rowId"] for r in resp["rows"]}: return ["rowId 집합 불일치 → 묶음 전체 실패"]
    for r in resp["rows"]:
        t = src[r["rowId"]].lower(); tests = [l["test"] for l in r["language"]]
        if len(tests) != len(set(tests)): errs.append(f"{r['rowId']}: 시험 코드 중복")
        for l in r["language"]:
            if normalize(l["test"], l["min"]) is None: errs.append(f"{r['rowId']}: {l['test']} min '{l['min']}' 정규화 실패")
        for code, kw in [("TOEFL_MBS","my best"),("TOEFL_HOME","home edition"),("IELTS_OSR","one skill")]:
            if code in tests and kw not in t: errs.append(f"{r['rowId']}: {code}인데 원문에 '{kw}' 없음(지어낸 값)")
    return errs

BANNED = ["합격 가능","합격할","확률","가능성이 높","가능성이 낮","환산","경쟁률","대신 제출","대신 지원"]
def check_explain(req, resp):
    errs = [f"schema: {e.message}" for e in Draft202012Validator(load("prompts/schema/판정설명.schema.json")).iter_errors(resp)]
    if errs: return errs
    s = resp["summary"]; n = len(re.findall(r"[다요]\.(?=\s|$)", s))  # 날짜 "7. 26." 의 마침표는 세지 않음
    if not 3 <= n <= 4: errs.append(f"summary 문장 수 {n} (3–4 필요)")
    for w in BANNED:
        if w in s or any(w in x for x in resp["steps"]): errs.append(f"금지 표현 '{w}'")
    c = req["counts"]
    for k in ("가능","조건부","불가"):
        if not re.search(fr"{k}\s*{c[k]}\s*곳", s): errs.append(f"counts '{k} {c[k]}곳' 누락·변경")
    m = re.search(r"(\d+)\.\s*(\d+)\.", req["schedule"]["onlineDeadline"])
    if m and not (f"{m.group(1)}. {m.group(2)}." in s or f"{m.group(1)}월 {m.group(2)}일" in s): errs.append("마감일 누락")
    return errs

def main():
    ok = True
    g = load("test-data/명단정리_기대값.json")
    e = check_parse(g["request"], g["expected"]); print("① 명단 정리 정답 예시 (13행):", "통과" if not e else e); ok &= not e
    bad = json.loads(json.dumps(g["expected"])); bad["rows"][0]["minGpa"] = 0
    e = check_parse(g["request"], bad); print("   └ 일부러 틀린 예시(minGpa=0):", "걸러냄" if e else "못 거름!"); ok &= bool(e)
    bad = json.loads(json.dumps(g["expected"])); bad["rows"][1]["language"].append({"test":"TOEFL_MBS","min":"90","raw":"x"})
    e = check_parse(g["request"], bad); print("   └ 일부러 틀린 예시(원문에 없는 MBS):", "걸러냄" if e else "못 거름!"); ok &= bool(e)
    bad = json.loads(json.dumps(g["expected"])); bad["rows"][2]["majorMatch"] = "필수 아님"
    e = check_parse(g["request"], bad); print("   └ 일부러 틀린 예시(전공매칭 선택지 밖):", "걸러냄" if e else "못 거름!"); ok &= bool(e)
    x = load("test-data/판정설명_예시.json")
    e = check_explain(x["request"], x["expected_good"]); print("② 판정 설명 좋은 예시:", "통과" if not e else e); ok &= not e
    for b in x["expected_bad_examples"]:
        b = {k: v for k, v in b.items() if k != "이유"}; why = [y["이유"] for y in x["expected_bad_examples"] if y["summary"] == b["summary"]][0]
        e = check_explain(x["request"], b); print(f"   └ 나쁜 예시({why}):", f"걸러냄 {e}" if e else "못 거름!"); ok &= bool(e)
    print("\n결과:", "모두 통과" if ok else "실패"); sys.exit(0 if ok else 1)

if __name__ == "__main__":
    main()
