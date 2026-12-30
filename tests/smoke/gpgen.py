#!/usr/bin/env python3
"""혼성 클럽 참석자 추가 성별 점검(1107-40): 고른 사람마다 남·여 → 게스트 성별 저장, 비어 있던 회원 성별은 명단에도 저장, 미정이면 물어봄.
저장소 루트에서: python3 tests/smoke/gpgen.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import serve, setup, idle
from playwright.sync_api import sync_playwright
srv, URL = serve(); errs, bad = [], []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    setup(pg); pg.goto(URL); idle(pg, 400)
    pg.locator("[data-a=club]").first.click(); idle(pg)
    pg.evaluate("""()=>{const S=__cm.S;S.cur.genderMode='mixed';S.mem.forEach(m=>{m.gender=m.uid==='u2'?'f':''});S.form={...S.form,pos:'either',st:'00:00',et:'23:59'};S.parts.length=0;S.gpk=null;S.screen='guest';__cm.render();
      const p=S.gpk;p.items.push({k:'g:공슬기',n:'공슬기',grp:'새 게스트',sub:'새 게스트'});p.sel=['u2','u3','o:oa1','g:공슬기'];__cm.render()}""")
    if pg.locator(".gpr").count() != 4: bad.append("고른 사람 줄이 4개가 아니에요")
    if "on" not in (pg.locator(".gpr", has_text="김민지").locator(".gsg span", has_text="여").get_attribute("class") or ""): bad.append("저장된 회원 성별이 미리 눌려 있지 않아요")
    pg.locator(".gpr", has_text="공슬기").locator("[data-v=m]").click(); idle(pg)
    pg.locator(".gpr", has_text="이수진").locator("[data-v=f]").click(); idle(pg)
    pg.locator("[data-a=addGuest]").click(); idle(pg)
    if "성별을 안 정한 사람이 1명" not in pg.locator("body").inner_text(): bad.append("미정 1명(최지현)을 물어보지 않았어요")
    pg.get_by_text("그냥 추가").click(); idle(pg, 400)
    o = pg.evaluate("""()=>{const P=Object.values(__DB.sessionParticipants),M=__DB.clubMembers;return {g:(P.find(x=>x.name==='공슬기')||{}).gender,u3:(Object.values(M).find(m=>m.uid==='u3')||{}).gender,oa1:(Object.values(M).find(m=>m.oid==='oa1')||{}).gender||'',n:P.filter(x=>x.status==='in').length}}""")
    if o["g"] != "m": bad.append(f"게스트 성별 저장 안 됨: {o}")
    if o["u3"] != "f": bad.append(f"비어 있던 회원 성별이 명단에 저장 안 됨: {o}")
    if o["oa1"]: bad.append(f"안 고른 회원 성별이 바뀌었어요: {o}")
    if o["n"] < 4: bad.append(f"4명 참석 저장 안 됨: {o}")
    # 참석 수정 창에서 성별 바꾸기(1107-41): 성별 없던 회원 → 명단 저장, 게스트 → 참석 기록
    pg.evaluate("()=>{__cm.S.cur.genderMode='mixed';__cm.render()}"); idle(pg)
    pg.get_by_text("참석 7명").click(); idle(pg)
    if pg.locator(".pill.gsqp").count() < 1: bad.append("참석 명단에 '성별?' 표시가 없어요")
    for nm, v in (("최지현", "m"), ("공슬기", "f")):
        pg.evaluate("(n)=>{const p=__cm.S.parts.find(x=>x.name===n);__cm.A().peopen({dataset:{id:p._id}})}", nm); idle(pg)
        pg.locator(f".sh [data-a=peG][data-v={v}]").click(); idle(pg)
        pg.locator(".sh [data-a=peSave]").click(); idle(pg, 400)
    o = pg.evaluate("""()=>({m:(Object.values(__DB.clubMembers).find(m=>m.oid==='oa1')||{}).gender,g:(Object.values(__DB.sessionParticipants).find(x=>x.name==='공슬기')||{}).gender})""")
    if o["m"] != "m": bad.append(f"참석 수정 창: 회원 성별이 명단에 저장 안 됨: {o}")
    if o["g"] != "f": bad.append(f"참석 수정 창: 게스트 성별 저장 안 됨: {o}")
    pg.screenshot(path="tests/out/gpgen.png")
    b.close()
srv.shutdown(); out = errs + bad
print("\n".join(out) if out else "✅ 참석자 추가 성별 점검 통과"); sys.exit(1 if out else 0)
