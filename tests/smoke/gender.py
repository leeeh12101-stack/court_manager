#!/usr/bin/env python3
"""성별 조건 대진 점검(1107-42). 같은 성별인데 남·여 모두 4명 미만이면(만들 수 없음) 예전처럼 섞어서 채우는 것만 허용: 남녀 비율·코트 수 여러 가지로 대진을 수백 번 만들어
혼복=남2·여2(팀마다 남+여) 또는 남복·여복만, 같은 성별=남복·여복만 나오는지, 같은 성별 안에서 게임 수 차이가 1 이하인지 봄. 저장소 루트에서: python3 tests/smoke/gender.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import serve, setup, idle
from playwright.sync_api import sync_playwright
JS = """(T)=>{const {S,buildDraw}=__cm,o={bad:[],n:0,gap:[]};
 const C=[[7,3,2],[5,5,2],[9,2,2],[4,6,2],[6,1,2],[8,4,3],[3,3,1],[10,6,3],[5,4,2],[2,9,2],[6,6,3],[7,0,2]];
 for(const mode of ["mixed","same"])for(const [M,F,ct] of C)for(let t=0;t<T;t++){
  Object.assign(S.cur,{regularStartTime:"12:00",regularEndTime:"15:00",roundInterval:30,regularCourtCount:ct,genderMode:"mixed",mtgOverride:null});
  S.parts=[...Array(M)].map((_,i)=>({_id:"m"+i,status:"in",guest:true,name:"남"+i,gender:"m",start:"12:00",end:"15:00",position:"either"})).concat([...Array(F)].map((_,i)=>({_id:"f"+i,status:"in",guest:true,name:"여"+i,gender:"f",start:"12:00",end:"15:00",position:"either"})));
  const dr={mode:"random",excl:{},pairs:[],ps:{},prio:[mode],gmode:mode,tier:"none"},pl=buildDraw(S.parts,S.cur,dr),gc={};
  pl.rounds.forEach(r=>r.games.forEach(g=>{if(g.bonus)return;o.n++;const P=[...g.t1,...g.t2];P.forEach(p=>gc[p.k]=(gc[p.k]||0)+1);const m=P.filter(p=>p.n[0]==="남").length,f=4-m,tm=q=>q.filter(p=>p.n[0]==="남").length;
   const imp=mode==="same"&&M<4&&F<4,ok=imp||(mode==="same"?(m===4||f===4):(m===4||f===4||(m===2&&tm(g.t1)===1&&tm(g.t2)===1)));if(!ok)o.bad.push(`${mode} 남${M}여${F} ${ct}코트 ${r.n}회차: ${P.map(p=>p.n).join(",")}`)}));
  for(const pre of ["남","여"]){const v=S.parts.filter(p=>p.name[0]===pre).map(p=>gc["g:"+p.name]||0);if(v.length&&Math.max(...v)-Math.min(...v)>1)o.gap.push(`${mode} 남${M}여${F} ${ct}코트 ${pre}: ${v.join(",")}`)}}
 o.bad=o.bad.slice(0,5);o.gc=o.gap.length;o.gap=o.gap.slice(0,5);return o}"""
srv, URL = serve(); errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    setup(pg); pg.goto(URL); idle(pg, 400); pg.locator("[data-a=club]").first.click(); idle(pg)
    o = pg.evaluate(JS, 25)
    b.close()
srv.shutdown()
if o["bad"]: errs.append("성별이 섞인 경기: " + " / ".join(o["bad"]))
if o["gc"]: errs.append(f"같은 성별 안 게임 수 차이 2 이상 {o['gc']}건: " + " / ".join(o["gap"]))
print("\n".join(errs) if errs else f"✅ 성별 대진 점검 통과 · 경기 {o['n']}개"); sys.exit(1 if errs else 0)
