#!/usr/bin/env python3
"""성별 조건 대진 점검(1107-42, 0102-1): 남녀 비율·코트 수 여러 가지로 대진을 수백 번 만들어
코트가 비지 않는지(칠 사람 4명마다 1코트), 3:1은 꼭 필요할 때만 회차당 1개인지, 같은 성별 안 게임 수 차이 1 이하인지,
골고루는 사람마다 혼복·같은 성별 횟수가 쏠리지 않는지 봄. 저장소 루트에서: python3 tests/smoke/gender.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from h import serve, setup, idle
from playwright.sync_api import sync_playwright
JS = """(T)=>{const {S,buildDraw}=__cm,o={bad:[],n:0,sum:[]};
 const C=[[7,3,2],[5,5,2],[9,2,2],[4,6,2],[6,1,2],[8,4,3],[3,3,1],[10,6,3],[5,4,2],[2,9,2],[6,6,3],[7,0,2],[7,5,3],[5,3,2],[7,11,4],[7,12,4],[8,2,2],[8,6,3]];
 for(const mode of ["mixed","same","even"])for(const [M,F,ct] of C){const ag={r:{},mxd:0,gm:0,gf:0,odm:0};for(let t=0;t<T;t++){
  Object.assign(S.cur,{regularStartTime:"12:00",regularEndTime:"15:00",roundInterval:30,regularCourtCount:ct,genderMode:"mixed",mtgOverride:null});
  const mk=(n,g,l)=>[...Array(n)].map((_,i)=>({_id:g+i,status:"in",guest:true,name:l+i,gender:g,start:"12:00",end:"15:00",position:"either"}));
  S.parts=mk(M,"m","남").concat(mk(F,"f","여"));const nc=Math.min(ct,(M+F)/4|0),tag=`${mode} 남${M}여${F} ${ct}코트`;
  // 3:1 없이 nc코트를 채울 수 있나
  let can=false;for(let a=0;a<=nc;a++)for(let b=0;b<=nc-a;b++)if(2*a+4*b<=M&&2*a+4*(nc-a-b)<=F)can=true;let sameOk=false;for(let b=0;b<=nc;b++)if(4*b<=M&&4*(nc-b)<=F)sameOk=true;
  const pl=buildDraw(S.parts,S.cur,{mode:"random",excl:{},pairs:[],ps:{},prio:[mode],gmode:mode,tier:"none"}),c={};S.parts.forEach(p=>c["g:"+p.name]={g:0,x:0,s:0,o:0});
  pl.rounds.forEach(r=>{if(r.games.length!==nc)o.bad.push(`${tag} ${r.n}회차 ${r.games.length}코트(가능 ${nc})`);let od=0,mx=0;const k=[];r.games.forEach(g=>{o.n++;const P=[...g.t1,...g.t2],m=P.filter(p=>p.n[0]==="남").length,tm=q=>q.filter(p=>p.n[0]==="남").length;
    const ty=m===4||m===0?"s":m===2?"x":"o";k.push(m===4?"남":m===0?"여":m===2?"혼":"3:1");if(ty==="o")od++;if(ty==="x"){mx++;if(tm(g.t1)!==1)o.bad.push(`${tag} 남팀 대 여팀`)}P.forEach(p=>{c[p.k].g++;c[p.k][ty]++})});
   const ks=k.sort().join("");ag.r[ks]=(ag.r[ks]||0)+1;if(od>1||(od&&can&&Math.min(M,F)!==1))o.bad.push(`${tag} ${r.n}회차 3:1 ${od}개(없이 가능 ${can})`);if(mode==="same"&&mx&&od)o.bad.push(`${tag} 섞인 코트 2개 이상`)});
  const A=pre=>Object.keys(c).filter(k=>k[2]===pre).map(k=>c[k]);for(const pre of ["남","여"]){const v=A(pre).map(x=>x.g);if(v.length&&Math.max(...v)-Math.min(...v)>1)o.bad.push(`${tag} ${pre} 게임 수 ${v}`)}
  const all=Object.values(c);if(all.some(x=>!x.g)&&nc*4*pl.rounds.length>=M+F)o.bad.push(`${tag} 0게임`);
  const av=a=>a.length?a.reduce((n,x)=>n+x.g,0)/a.length:0;ag.gm+=av(A("남"))/T;ag.gf+=av(A("여"))/T;for(const pre of ["남","여"]){const d=A(pre).map(x=>x.x-x.s),q=A(pre).map(x=>x.o);if(d.length){ag.mxd=Math.max(ag.mxd,Math.max(...d)-Math.min(...d));ag.odm=Math.max(ag.odm,Math.max(...q)-Math.min(...q))}}}
  if(mode==="even"&&ag.mxd>4)o.bad.push(`골고루 남${M}여${F} ${ct}코트: 혼복 쏠림 ${ag.mxd}`);
  o.sum.push(`${mode} 남${M}여${F} ${ct}코트 평균게임 남${ag.gm.toFixed(1)} 여${ag.gf.toFixed(1)} 혼복-동성 개인차 ${ag.mxd} 3:1 개인차 ${ag.odm} `+JSON.stringify(ag.r))}
 o.bc=o.bad.length;o.bad=o.bad.slice(0,12);return o}"""
# 그날 회차 간격(mtgOverride.iv·sched.iv)이 eff()까지 전달되는지(0102-1)
IV = """()=>{const {S,eff}=__cm,c=S.cur,d=new Date(Date.now()+864e5*2),k=d.getFullYear()+String(d.getMonth()+1).padStart(2,"0")+String(d.getDate()).padStart(2,"0"),b={start:"14:00",end:"18:00",courts:4};
 Object.assign(c,{regularDays:[],roundInterval:34,sched:null,mtgOverride:{...b,date:k,from:null,off:false,iv:40}});const a=eff(c).iv;c.mtgOverride=null;c.sched={[k]:{...b,iv:45}};return [a,eff(c).iv]}"""
# 회원과 이름이 같은 게스트(참석 키 g:이름 ↔ 회원 키)가 경기 중인데 '쉼'에도 나오지 않는지(0102-1)
RS = """()=>{const {S,restOf}=__cm,mk=n=>({status:"in",guest:true,name:n,start:"00:00",end:"23:59",date:"x"}),P=n=>({k:"g:"+n,n});S.parts=["이수진","가","나","다","라"].map(mk);
 return restOf({n:1,time:"12:00",games:[{court:1,t1:[P("이수진"),P("가")],t2:[P("나"),P("다")]}]},true).map(p=>p.n).join()}"""
srv, URL = serve(); errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    setup(pg); pg.goto(URL); idle(pg, 400); pg.locator("[data-a=club]").first.click(); idle(pg)
    o = pg.evaluate(JS, int(os.environ.get("GEN_N", "12"))); iv = pg.evaluate(IV); rs = pg.evaluate(RS)
    b.close()
srv.shutdown()
if "-v" in sys.argv: print("\n".join(o["sum"]))
if o["bc"]: errs.append(f"성별 대진 문제 {o['bc']}건:\n " + "\n ".join(o["bad"]))
if iv != [40, 45]: errs.append(f"그날 회차 간격이 반영 안 됨: {iv} (기대 [40, 45])")
if rs != "라": errs.append(f"경기 중인 사람이 쉼에 나옴: {rs}")
print("\n".join(errs) if errs else f"✅ 성별 대진 점검 통과 · 경기 {o['n']}개"); sys.exit(1 if errs else 0)
