#!/usr/bin/env python3
"""카톡 캡처로 참석 추가 점검(1107-36): AI가 읽었다고 치고(kcBuild) 확인 화면 → 누구예요?(명단에 새로 추가) → 바꾸기 → 반영 → 저장·페어·기억 확인.
저장소 루트에서: python3 tests/smoke/kcap.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import serve, setup, idle
from playwright.sync_api import sync_playwright

J = {"date": "", "votes": [{"name": "김민지언니", "opt": "참석"}, {"name": "Lucia seungeun_J", "opt": "참석"}, {"name": "정하늘", "opt": "불참"},
     {"name": "이수진", "opt": "불참"}, {"name": "최지현", "opt": "놀참"}, {"name": "박서연", "opt": "참석"}],
     "times": [{"name": "박서연", "start": "13:00", "end": ""}],
     "guests": [{"name": "게스트 공슬기", "ok": True}, {"name": "송혜영", "ok": False}],
     "pairs": [["Lucia seungeun_J", "민지"]]}
srv, URL = serve()
errs, bad = [], []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    setup(pg); pg.goto(URL); idle(pg, 400)
    pg.locator("[data-a=club]").first.click(); idle(pg)
    r = pg.evaluate("""(j)=>{const {S,kcBuild,render}=__cm;S.screen="guest";render();const d=S.parts[0].date;S.kc=kcBuild(j,d,2);S.screen="kcap";render();
      return S.kc.rows.map(r=>[r.kn,r.k,r.s,r.st||"",!!r.g,!!r.on])}""", J)
    # AI 답 모양이 달라도(항목별 이름 목록·문자열 게스트·객체 페어) 읽히는지(1107-37)
    r2 = pg.evaluate("""()=>{const {S,kcBuild}=__cm;const K=kcBuild({votes:{"참석":["김민지언니","박서연"],"불참":["이수진"]},guests:["공슬기","송혜영(후보)"],pairs:[{a:"김민지",b:"박서연"}]},S.parts[0].date,1);
      return [K.rows.map(r=>[r.kn,r.s,!!r.g,!!r.on]),K.pairs.length]}""")
    if r2[0][:3] != [["김민지언니","in",False,True],["박서연","in",False,True],["이수진","out",False,True]] or r2[1] != 1 or not any(x[0]=="공슬기" and x[3] for x in r2[0]) or not any(x[2] and not x[3] for x in r2[0]):
        bad.append(f"다른 모양의 AI 답을 못 읽어요: {r2}")
    want = {"김민지언니": "u2", "Lucia seungeun_J": None, "정하늘": "o:oa2", "이수진": "u3", "최지현": "o:oa1", "박서연": "u4"}
    for kn, k in want.items():
        x = next((y for y in r if y[0] == kn), None)
        if not x or x[1] != k: bad.append(f"맞추기 틀림: {kn} → {x and x[1]} (기대 {k})")
    g = {y[0]: y for y in r if y[4]}
    if not (g.get("공슬기") and g["공슬기"][5]): bad.append("확정 게스트가 켜져 있지 않아요")
    if not (g.get("송혜영") and not g["송혜영"][5]): bad.append("후보 게스트가 꺼져 있지 않아요")
    if next(y for y in r if y[0] == "박서연")[3] != "13:00": bad.append("늦참 시간을 못 읽었어요")
    if pg.locator(".kcd").count() != 3: bad.append(f"앱 응답과 다른 줄이 3개여야 해요(이수진 불참·박서연 늦참·최지현 놀참): {pg.locator('.kcd').count()}")
    # 누구예요? → 명단에 새로 추가
    pg.locator(".kcm", has_text="Lucia").locator("[data-a=kcWho]").click(); idle(pg)
    pg.fill("#kcn", "루시아"); pg.locator("[data-a=kcAddM]").click(); idle(pg)
    # 이수진만 캡처대로 바꾸기(박서연은 앱 응답 유지)
    pg.locator(".kcx", has_text="이수진").locator("[data-a=kcCh]").click(); idle(pg)
    btn = pg.locator("[data-a=kcGo]").inner_text()
    pg.locator("[data-a=kcGo]").click(); idle(pg, 400)
    o = pg.evaluate("""()=>{const P=Object.values(__DB.sessionParticipants),f=n=>P.find(p=>p.name===n&&!p.deleted)||null,m=Object.values(__DB.clubMembers).find(x=>x.displayName==="루시아");
      const A=__cm.A();A.toDraw();return {btn:0,su:P.find(p=>p.uid==="u3"),ha:f("정하늘"),ji:f("최지현"),seo:P.find(p=>p.uid==="u4"),lu:f("루시아"),mj:P.find(p=>p.uid==="u2"),gs:f("공슬기"),sh:f("송혜영"),
      m:m&&m.oid,km:__DB.clubs.c1.kmap||{},pairs:__cm.S.dr.pairs}}""")
    lu = "o:" + str(o["m"])
    if btn != "4명 반영하기": bad.append(f"반영 버튼 숫자: {btn}")
    if not o["m"]: bad.append("명단에 새로 추가가 안 됐어요")
    if not (o["su"] and o["su"]["status"] == "out"): bad.append("이수진: 바꾸기를 눌렀는데 불참이 아니에요")
    if not (o["seo"] and o["seo"]["start"] == "00:00"): bad.append("박서연: 바꾸기를 안 눌렀는데 앱 응답이 바뀌었어요")
    if not (o["ha"] and o["ha"]["status"] == "out" and o["ha"].get("mk") == "o:oa2"): bad.append("정하늘(미가입) 불참 저장 안 됨")
    if not (o["ji"] and not o["ji"].get("noPlay")): bad.append("최지현: 바꾸기를 안 눌렀는데 놀참으로 바뀌었어요")
    if not (o["lu"] and o["lu"].get("mk") == lu and o["lu"].get("kp") == ["u2"]): bad.append(f"루시아 참석·페어 저장 안 됨: {o['lu']}")
    if not (o["mj"] and o["mj"].get("kp") == [lu]): bad.append(f"김민지 페어 저장 안 됨: {o['mj']}")
    if not (o["gs"] and o["gs"]["guest"]): bad.append("확정 게스트 저장 안 됨")
    if o["sh"]: bad.append("후보 게스트가 저장됐어요")
    if o["km"].get("김민지언니") != "u2" or o["km"].get("Lucia seungeun_J") != lu: bad.append(f"카톡 이름 기억 안 됨: {o['km']}")
    if not any(sorted(x[:2]) == sorted(["u2", lu]) for x in o["pairs"]): bad.append(f"대진 만들기에 페어가 안 들어갔어요: {o['pairs']}")
    b.close()
srv.shutdown()
out = errs + bad
print("\n".join(out) if out else "✅ 카톡 캡처 점검 통과"); sys.exit(1 if out else 0)
